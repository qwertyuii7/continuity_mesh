import uuid

from fastapi import APIRouter, BackgroundTasks, Depends, Query, status
from sqlalchemy import desc, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.agents.workflow import start_incident_workflow
from app.api.deps import CurrentContext, get_current_context, parse_uuid
from app.core.errors import AppError
from app.core.security import require_permission
from app.db.session import get_db
from app.models.incident import Incident, IncidentEvidence, IncidentTelemetryLink
from app.models.recovery import AuditEvent, RecoveryPlan
from app.models.service import Service, TelemetryEvent
from app.models.tenant import Environment
from app.models.workflow import AgentFinding, AgentRun, RootCauseHypothesis, WorkflowRun
from app.services.audit_service import record_audit_event

router = APIRouter(prefix="/incidents", tags=["incidents"])

OPEN_STATUSES = {"open", "investigating", "awaiting_approval", "recovering", "monitoring"}
CLOSED_STATUSES = {"resolved", "rejected", "closed"}


@router.get("")
async def list_incidents(
    status_filter: str | None = Query(default=None, alias="status"),
    severity: str | None = Query(default=None),
    service_id: str | None = Query(default=None),
    q: str | None = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=25, ge=1, le=100),
    ctx: CurrentContext = Depends(get_current_context),
    db: AsyncSession = Depends(get_db),
) -> dict:
    require_permission(ctx.role, "incidents:read")
    rows = (
        (
            await db.execute(
                select(Incident)
                .where(Incident.organization_id == ctx.organization.id)
                .order_by(desc(Incident.created_at))
            )
        )
        .scalars()
        .all()
    )

    services = (
        (await db.execute(select(Service).where(Service.organization_id == ctx.organization.id)))
        .scalars()
        .all()
    )
    svc_key_by_id = {str(s.id): s.service_key for s in services}

    open_count = sum(1 for r in rows if r.status in OPEN_STATUSES)
    closed_count = sum(1 for r in rows if r.status in CLOSED_STATUSES)

    filtered = rows
    if status_filter == "open_group":
        filtered = [r for r in filtered if r.status in OPEN_STATUSES]
    elif status_filter == "closed_group":
        filtered = [r for r in filtered if r.status in CLOSED_STATUSES]
    elif status_filter and status_filter != "all":
        filtered = [r for r in filtered if r.status == status_filter]

    if severity and severity != "all":
        filtered = [r for r in filtered if r.severity == severity]

    if service_id and service_id != "all":
        target_key = svc_key_by_id.get(service_id, service_id)
        filtered = [
            r for r in filtered if target_key in r.metadata_json.get("affected_service_keys", [])
        ]

    if q:
        q_low = q.strip().lower()
        filtered = [
            r
            for r in filtered
            if q_low in r.incident_key.lower()
            or q_low in r.title.lower()
            or q_low in r.description.lower()
        ]

    total = len(filtered)
    start = (page - 1) * page_size
    page_items = filtered[start : start + page_size]

    return {
        "items": [
            {
                "id": str(i.id),
                "incident_key": i.incident_key,
                "title": i.title,
                "description": i.description,
                "severity": i.severity,
                "status": i.status,
                "source": i.source,
                "started_at": i.started_at.isoformat(),
                "resolved_at": i.resolved_at.isoformat() if i.resolved_at else None,
                "updated_at": i.updated_at.isoformat(),
                "affected_services": i.metadata_json.get("affected_service_keys", []),
                "related_deployment": i.metadata_json.get("related_deployment"),
            }
            for i in page_items
        ],
        "counts": {
            "open": open_count,
            "closed": closed_count,
            "all": len(rows),
        },
        "page": page,
        "page_size": page_size,
        "total": total,
    }


@router.get("/{incident_id}")
async def get_incident_detail(
    incident_id: str,
    ctx: CurrentContext = Depends(get_current_context),
    db: AsyncSession = Depends(get_db),
) -> dict:
    require_permission(ctx.role, "incidents:read")
    inc_uuid = parse_uuid(incident_id, "incident_id")
    inc = (
        await db.execute(
            select(Incident).where(
                Incident.id == inc_uuid,
                Incident.organization_id == ctx.organization.id,
            )
        )
    ).scalar_one_or_none()
    if inc is None:
        raise AppError(
            code="INCIDENT_NOT_FOUND",
            message="Incident not found.",
            status_code=status.HTTP_404_NOT_FOUND,
        )

    env = (
        await db.execute(select(Environment).where(Environment.id == inc.environment_id))
    ).scalar_one_or_none()

    latest_wf = (
        await db.execute(
            select(WorkflowRun)
            .where(
                WorkflowRun.incident_id == inc.id,
                WorkflowRun.organization_id == ctx.organization.id,
            )
            .order_by(desc(WorkflowRun.created_at))
            .limit(1)
        )
    ).scalar_one_or_none()

    hyps = (
        (
            await db.execute(
                select(RootCauseHypothesis)
                .where(
                    RootCauseHypothesis.incident_id == inc.id,
                    RootCauseHypothesis.organization_id == ctx.organization.id,
                )
                .order_by(RootCauseHypothesis.rank.asc())
            )
        )
        .scalars()
        .all()
    )

    plans = (
        (
            await db.execute(
                select(RecoveryPlan)
                .where(
                    RecoveryPlan.incident_id == inc.id,
                    RecoveryPlan.organization_id == ctx.organization.id,
                )
                .order_by(desc(RecoveryPlan.created_at))
            )
        )
        .scalars()
        .all()
    )

    agents = []
    if latest_wf:
        agent_rows = (
            (
                await db.execute(
                    select(AgentRun)
                    .where(AgentRun.workflow_run_id == latest_wf.id)
                    .order_by(AgentRun.created_at.asc())
                )
            )
            .scalars()
            .all()
        )
        findings = (
            (await db.execute(select(AgentFinding).where(AgentFinding.incident_id == inc.id)))
            .scalars()
            .all()
        )
        findings_by_run: dict[uuid.UUID, list[AgentFinding]] = {}
        for f in findings:
            findings_by_run.setdefault(f.agent_run_id, []).append(f)

        for a in agent_rows:
            agents.append(
                {
                    "id": str(a.id),
                    "agent_key": a.agent_key,
                    "status": a.status,
                    "task_summary": a.task_summary,
                    "output": a.output,
                    "started_at": a.started_at.isoformat() if a.started_at else None,
                    "finished_at": a.finished_at.isoformat() if a.finished_at else None,
                    "findings": [
                        {
                            "id": str(f.id),
                            "title": f.title,
                            "summary": f.summary,
                            "severity": f.severity,
                            "evidence_ids": f.evidence_ids,
                        }
                        for f in findings_by_run.get(a.id, [])
                    ],
                }
            )

    return {
        "incident": {
            "id": str(inc.id),
            "incident_key": inc.incident_key,
            "title": inc.title,
            "description": inc.description,
            "severity": inc.severity,
            "status": inc.status,
            "source": inc.source,
            "environment": {
                "id": str(env.id) if env else None,
                "name": env.name if env else "Storefront Platform",
                "slug": env.slug if env else "storefront-platform",
                "is_simulated": env.is_simulated if env else True,
            },
            "workspace": ctx.organization.slug,
            "started_at": inc.started_at.isoformat(),
            "resolved_at": inc.resolved_at.isoformat() if inc.resolved_at else None,
            "created_at": inc.created_at.isoformat(),
            "updated_at": inc.updated_at.isoformat(),
            "affected_services": inc.metadata_json.get("affected_service_keys", []),
            "related_deployment": inc.metadata_json.get("related_deployment"),
            "variant": inc.metadata_json.get("variant", "full_recovery"),
        },
        "latest_workflow": {
            "id": str(latest_wf.id),
            "thread_id": latest_wf.thread_id,
            "status": latest_wf.status,
            "current_node": latest_wf.current_node,
            "started_at": latest_wf.started_at.isoformat() if latest_wf.started_at else None,
            "finished_at": latest_wf.finished_at.isoformat() if latest_wf.finished_at else None,
        }
        if latest_wf
        else None,
        "agents": agents,
        "hypotheses": [
            {
                "id": str(h.id),
                "rank": h.rank,
                "title": h.title,
                "explanation": h.explanation,
                "support_level": h.support_level,
                "evidence_ids": h.evidence_ids,
                "missing_evidence": h.missing_evidence,
                "alternatives": h.alternatives,
            }
            for h in hyps
        ],
        "recovery_plans": [
            {
                "id": str(p.id),
                "plan_key": p.plan_key,
                "title": p.title,
                "summary": p.summary,
                "status": p.status,
                "risk_level": p.risk_level,
                "action_key": p.action_key,
                "before_config": p.before_config,
                "after_config": p.after_config,
                "plan_hash": p.plan_hash,
                "policy_results": p.policy_results,
                "created_at": p.created_at.isoformat(),
            }
            for p in plans
        ],
    }


@router.post("/{incident_id}/investigations")
async def start_investigation(
    incident_id: str,
    background_tasks: BackgroundTasks,
    ctx: CurrentContext = Depends(get_current_context),
    db: AsyncSession = Depends(get_db),
) -> dict:
    require_permission(ctx.role, "investigations:run")
    inc_uuid = parse_uuid(incident_id, "incident_id")
    inc = (
        await db.execute(
            select(Incident).where(
                Incident.id == inc_uuid,
                Incident.organization_id == ctx.organization.id,
            )
        )
    ).scalar_one_or_none()
    if inc is None:
        raise AppError(
            code="INCIDENT_NOT_FOUND",
            message="Incident not found.",
            status_code=status.HTTP_404_NOT_FOUND,
        )

    active = (
        await db.execute(
            select(WorkflowRun).where(
                WorkflowRun.incident_id == inc.id,
                WorkflowRun.organization_id == ctx.organization.id,
                WorkflowRun.status.in_(["queued", "running", "interrupted"]),
            )
        )
    ).scalar_one_or_none()
    if active is not None:
        return {
            "workflow_run_id": str(active.id),
            "thread_id": active.thread_id,
            "status": active.status,
        }

    wf_id = uuid.uuid4()
    thread_id = f"inc-{inc.id}-{wf_id.hex[:8]}"
    wf = WorkflowRun(
        id=wf_id,
        organization_id=ctx.organization.id,
        incident_id=inc.id,
        thread_id=thread_id,
        status="queued",
        current_node="queued",
    )
    db.add(wf)
    inc.status = "investigating"
    await record_audit_event(
        db,
        organization_id=ctx.organization.id,
        actor_type="user",
        actor_id=ctx.user.id,
        actor_label=ctx.user.display_name,
        event_type="investigation.started",
        entity_type="workflow_run",
        entity_id=wf_id,
        incident_id=inc.id,
        summary=f"Started multi-agent LangGraph investigation for {inc.incident_key}",
        metadata={"thread_id": thread_id},
    )
    await db.commit()

    variant = inc.metadata_json.get("variant", "full_recovery")
    background_tasks.add_task(
        start_incident_workflow,
        organization_id=ctx.organization.id,
        incident_id=inc.id,
        workflow_run_id=wf_id,
        thread_id=thread_id,
        variant=variant,
    )
    return {
        "workflow_run_id": str(wf_id),
        "thread_id": thread_id,
        "status": "queued",
    }


@router.get("/{incident_id}/evidence")
async def get_incident_evidence(
    incident_id: str,
    ctx: CurrentContext = Depends(get_current_context),
    db: AsyncSession = Depends(get_db),
) -> dict:
    require_permission(ctx.role, "incidents:read")
    inc_uuid = parse_uuid(incident_id, "incident_id")
    rows = (
        (
            await db.execute(
                select(IncidentEvidence)
                .where(
                    IncidentEvidence.incident_id == inc_uuid,
                    IncidentEvidence.organization_id == ctx.organization.id,
                )
                .order_by(IncidentEvidence.observed_at.asc())
            )
        )
        .scalars()
        .all()
    )
    return {
        "items": [
            {
                "id": str(e.id),
                "evidence_key": e.evidence_key,
                "telemetry_event_id": str(e.telemetry_event_id) if e.telemetry_event_id else None,
                "source_type": e.source_type,
                "service_id": str(e.service_id) if e.service_id else None,
                "observed_at": e.observed_at.isoformat(),
                "title": e.title,
                "summary": e.summary,
                "value": e.value,
                "relevance": e.relevance,
            }
            for e in rows
        ]
    }


@router.get("/{incident_id}/timeline")
async def get_incident_timeline(
    incident_id: str,
    ctx: CurrentContext = Depends(get_current_context),
    db: AsyncSession = Depends(get_db),
) -> dict:
    require_permission(ctx.role, "incidents:read")
    inc_uuid = parse_uuid(incident_id, "incident_id")

    telemetry_rows = (
        (
            await db.execute(
                select(TelemetryEvent)
                .join(
                    IncidentTelemetryLink,
                    IncidentTelemetryLink.telemetry_event_id == TelemetryEvent.id,
                )
                .where(
                    IncidentTelemetryLink.incident_id == inc_uuid,
                    TelemetryEvent.organization_id == ctx.organization.id,
                )
                .order_by(TelemetryEvent.observed_at.asc())
            )
        )
        .scalars()
        .all()
    )

    audit_rows = (
        (
            await db.execute(
                select(AuditEvent)
                .where(
                    AuditEvent.incident_id == inc_uuid,
                    AuditEvent.organization_id == ctx.organization.id,
                )
                .order_by(AuditEvent.created_at.asc())
            )
        )
        .scalars()
        .all()
    )

    timeline = []
    for t in telemetry_rows:
        timeline.append(
            {
                "id": str(t.id),
                "kind": "telemetry",
                "actor": t.event_type,
                "severity": t.severity,
                "summary": t.summary,
                "timestamp": t.observed_at.isoformat(),
                "metadata": t.payload,
            }
        )
    for a in audit_rows:
        timeline.append(
            {
                "id": str(a.id),
                "kind": "audit",
                "actor": a.actor_label,
                "severity": "info",
                "summary": a.summary,
                "timestamp": a.created_at.isoformat(),
                "metadata": a.metadata_json,
            }
        )
    timeline.sort(key=lambda x: x["timestamp"])
    return {"items": timeline}


@router.get("/{incident_id}/hypotheses")
async def get_incident_hypotheses(
    incident_id: str,
    ctx: CurrentContext = Depends(get_current_context),
    db: AsyncSession = Depends(get_db),
) -> dict:
    require_permission(ctx.role, "incidents:read")
    inc_uuid = parse_uuid(incident_id, "incident_id")
    hyps = (
        (
            await db.execute(
                select(RootCauseHypothesis)
                .where(
                    RootCauseHypothesis.incident_id == inc_uuid,
                    RootCauseHypothesis.organization_id == ctx.organization.id,
                )
                .order_by(RootCauseHypothesis.rank.asc())
            )
        )
        .scalars()
        .all()
    )
    return {
        "items": [
            {
                "id": str(h.id),
                "rank": h.rank,
                "title": h.title,
                "explanation": h.explanation,
                "support_level": h.support_level,
                "evidence_ids": h.evidence_ids,
                "missing_evidence": h.missing_evidence,
                "alternatives": h.alternatives,
            }
            for h in hyps
        ]
    }
