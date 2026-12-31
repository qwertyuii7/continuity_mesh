from fastapi import APIRouter, Depends
from sqlalchemy import desc, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import CurrentContext, get_current_context
from app.core.security import require_permission
from app.db.session import get_db
from app.models.incident import Incident
from app.models.recovery import AuditEvent, RecoveryPlan
from app.models.service import Service
from app.models.workflow import WorkflowRun

router = APIRouter(tags=["overview"])


@router.get("/overview")
async def get_overview(
    ctx: CurrentContext = Depends(get_current_context),
    db: AsyncSession = Depends(get_db),
) -> dict:
    require_permission(ctx.role, "incidents:read")
    org_id = ctx.organization.id

    services = (
        (await db.execute(select(Service).where(Service.organization_id == org_id))).scalars().all()
    )
    incidents = (
        (
            await db.execute(
                select(Incident)
                .where(Incident.organization_id == org_id)
                .order_by(desc(Incident.created_at))
            )
        )
        .scalars()
        .all()
    )
    workflows = (
        (
            await db.execute(
                select(WorkflowRun)
                .where(WorkflowRun.organization_id == org_id)
                .order_by(desc(WorkflowRun.created_at))
            )
        )
        .scalars()
        .all()
    )
    pending_plans = (
        (
            await db.execute(
                select(RecoveryPlan).where(
                    RecoveryPlan.organization_id == org_id,
                    RecoveryPlan.status == "awaiting_approval",
                )
            )
        )
        .scalars()
        .all()
    )
    recent_audit = (
        (
            await db.execute(
                select(AuditEvent)
                .where(AuditEvent.organization_id == org_id)
                .order_by(desc(AuditEvent.created_at))
                .limit(8)
            )
        )
        .scalars()
        .all()
    )

    open_statuses = {"open", "investigating", "awaiting_approval", "recovering", "monitoring"}
    open_incidents = [i for i in incidents if i.status in open_statuses]
    active_workflows = [w for w in workflows if w.status in {"queued", "running", "interrupted"}]

    health_counts = {"healthy": 0, "degraded": 0, "critical": 0, "unknown": 0}
    for s in services:
        health_counts[s.health_status] = health_counts.get(s.health_status, 0) + 1

    return {
        "counts": {
            "services_total": len(services),
            "services_by_health": health_counts,
            "open_incidents": len(open_incidents),
            "active_investigations": len(active_workflows),
            "pending_approvals": len(pending_plans),
        },
        "services": [
            {
                "id": str(s.id),
                "service_key": s.service_key,
                "display_name": s.display_name,
                "service_type": s.service_type,
                "health_status": s.health_status,
                "metadata": s.metadata_json,
                "updated_at": s.updated_at.isoformat(),
            }
            for s in services
        ],
        "recent_incidents": [
            {
                "id": str(i.id),
                "incident_key": i.incident_key,
                "title": i.title,
                "severity": i.severity,
                "status": i.status,
                "started_at": i.started_at.isoformat(),
                "updated_at": i.updated_at.isoformat(),
                "affected_services": i.metadata_json.get("affected_service_keys", []),
            }
            for i in incidents[:6]
        ],
        "recent_activity": [
            {
                "id": str(a.id),
                "actor_type": a.actor_type,
                "actor_label": a.actor_label,
                "event_type": a.event_type,
                "summary": a.summary,
                "incident_id": str(a.incident_id) if a.incident_id else None,
                "created_at": a.created_at.isoformat(),
            }
            for a in recent_audit
        ],
    }
