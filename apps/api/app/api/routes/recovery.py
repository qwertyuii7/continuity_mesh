import uuid

from fastapi import APIRouter, Depends, Query, status
from pydantic import BaseModel
from sqlalchemy import desc, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.agents.workflow import resume_incident_workflow
from app.api.deps import CurrentContext, get_current_context, parse_uuid
from app.core.errors import AppError
from app.core.security import require_permission
from app.db.session import get_db
from app.models.incident import Incident
from app.models.recovery import Approval, Execution, RecoveryPlan
from app.models.service import Service
from app.models.tenant import Environment
from app.models.workflow import WorkflowRun
from app.policies.engine import compute_plan_hash, validate_recovery_policy
from app.services.audit_service import record_audit_event

router = APIRouter(prefix="/recovery-plans", tags=["recovery"])


class ApprovalDecisionRequest(BaseModel):
    comment: str | None = None
    plan_hash: str


class ExecuteRequest(BaseModel):
    idempotency_key: str | None = None


@router.get("")
async def list_recovery_plans(
    status_filter: str | None = Query(default=None, alias="status"),
    incident_id: str | None = Query(default=None),
    ctx: CurrentContext = Depends(get_current_context),
    db: AsyncSession = Depends(get_db),
) -> dict:
    require_permission(ctx.role, "incidents:read")
    stmt = (
        select(RecoveryPlan)
        .where(RecoveryPlan.organization_id == ctx.organization.id)
        .order_by(desc(RecoveryPlan.created_at))
    )
    if status_filter and status_filter != "all":
        stmt = stmt.where(RecoveryPlan.status == status_filter)
    if incident_id:
        stmt = stmt.where(RecoveryPlan.incident_id == parse_uuid(incident_id, "incident_id"))

    plans = (await db.execute(stmt)).scalars().all()
    services = (
        (await db.execute(select(Service).where(Service.organization_id == ctx.organization.id)))
        .scalars()
        .all()
    )
    incidents = (
        (await db.execute(select(Incident).where(Incident.organization_id == ctx.organization.id)))
        .scalars()
        .all()
    )

    svc_by_id = {s.id: s for s in services}
    inc_by_id = {i.id: i for i in incidents}

    return {
        "items": [
            {
                "id": str(p.id),
                "plan_key": p.plan_key,
                "title": p.title,
                "summary": p.summary,
                "status": p.status,
                "risk_level": p.risk_level,
                "action_key": p.action_key,
                "target_service_key": svc_by_id[p.target_service_id].service_key
                if p.target_service_id in svc_by_id
                else "unknown",
                "incident_id": str(p.incident_id),
                "incident_key": inc_by_id[p.incident_id].incident_key
                if p.incident_id in inc_by_id
                else "INC",
                "policy_passed": all(c.get("passed", False) for c in p.policy_results),
                "plan_hash": p.plan_hash,
                "updated_at": p.updated_at.isoformat(),
            }
            for p in plans
        ]
    }


@router.get("/{plan_id}")
async def get_recovery_plan_detail(
    plan_id: str,
    ctx: CurrentContext = Depends(get_current_context),
    db: AsyncSession = Depends(get_db),
) -> dict:
    require_permission(ctx.role, "incidents:read")
    plan_uuid = parse_uuid(plan_id, "plan_id")
    plan = (
        await db.execute(
            select(RecoveryPlan).where(
                RecoveryPlan.id == plan_uuid,
                RecoveryPlan.organization_id == ctx.organization.id,
            )
        )
    ).scalar_one_or_none()
    if plan is None:
        raise AppError(
            code="PLAN_NOT_FOUND",
            message="Recovery plan not found.",
            status_code=status.HTTP_404_NOT_FOUND,
        )

    service = (
        await db.execute(select(Service).where(Service.id == plan.target_service_id))
    ).scalar_one_or_none()
    env = (
        await db.execute(select(Environment).where(Environment.id == service.environment_id))
        if service
        else None
    )
    env_obj = env.scalar_one_or_none() if env else None
    inc = (
        await db.execute(select(Incident).where(Incident.id == plan.incident_id))
    ).scalar_one_or_none()

    approvals = (
        (
            await db.execute(
                select(Approval)
                .where(
                    Approval.recovery_plan_id == plan.id,
                    Approval.organization_id == ctx.organization.id,
                )
                .order_by(desc(Approval.created_at))
            )
        )
        .scalars()
        .all()
    )

    executions = (
        (
            await db.execute(
                select(Execution)
                .where(
                    Execution.recovery_plan_id == plan.id,
                    Execution.organization_id == ctx.organization.id,
                )
                .order_by(desc(Execution.created_at))
            )
        )
        .scalars()
        .all()
    )

    return {
        "plan": {
            "id": str(plan.id),
            "plan_key": plan.plan_key,
            "title": plan.title,
            "summary": plan.summary,
            "status": plan.status,
            "risk_level": plan.risk_level,
            "action_key": plan.action_key,
            "target_service": {
                "id": str(service.id) if service else None,
                "service_key": service.service_key if service else "unknown",
                "display_name": service.display_name if service else "Unknown",
            },
            "environment": {
                "id": str(env_obj.id) if env_obj else None,
                "name": env_obj.name if env_obj else "Storefront Platform",
                "is_simulated": env_obj.is_simulated if env_obj else True,
            },
            "incident": {
                "id": str(inc.id) if inc else None,
                "incident_key": inc.incident_key if inc else "INC",
                "title": inc.title if inc else "",
                "status": inc.status if inc else "open",
            },
            "workflow_run_id": str(plan.workflow_run_id),
            "before_config": plan.before_config,
            "after_config": plan.after_config,
            "expected_outcome": plan.expected_outcome,
            "risk_assessment": plan.risk_assessment,
            "rollback_config": plan.rollback_config,
            "verification_rules": plan.verification_rules,
            "policy_results": plan.policy_results,
            "plan_hash": plan.plan_hash,
            "created_at": plan.created_at.isoformat(),
            "updated_at": plan.updated_at.isoformat(),
        },
        "approvals": [
            {
                "id": str(a.id),
                "decision": a.decision,
                "comment": a.comment,
                "approved_plan_hash": a.approved_plan_hash,
                "created_at": a.created_at.isoformat(),
            }
            for a in approvals
        ],
        "executions": [
            {
                "id": str(e.id),
                "action_key": e.action_key,
                "status": e.status,
                "simulated": e.simulated,
                "before_state": e.before_state,
                "after_state": e.after_state,
                "result": e.result,
                "started_at": e.started_at.isoformat(),
                "finished_at": e.finished_at.isoformat() if e.finished_at else None,
            }
            for e in executions
        ],
    }


@router.post("/{plan_id}/validate")
async def revalidate_plan_policy(
    plan_id: str,
    ctx: CurrentContext = Depends(get_current_context),
    db: AsyncSession = Depends(get_db),
) -> dict:
    require_permission(ctx.role, "incidents:read")
    plan_uuid = parse_uuid(plan_id, "plan_id")
    plan = (
        await db.execute(
            select(RecoveryPlan).where(
                RecoveryPlan.id == plan_uuid,
                RecoveryPlan.organization_id == ctx.organization.id,
            )
        )
    ).scalar_one_or_none()
    if plan is None:
        raise AppError(
            code="PLAN_NOT_FOUND",
            message="Recovery plan not found.",
            status_code=status.HTTP_404_NOT_FOUND,
        )
    service = (
        await db.execute(select(Service).where(Service.id == plan.target_service_id))
    ).scalar_one()
    env = (
        await db.execute(select(Environment).where(Environment.id == service.environment_id))
    ).scalar_one()

    ok, checks = validate_recovery_policy(
        action_key=plan.action_key,
        target_service_key=service.service_key,
        is_simulated_env=env.is_simulated,
        after_config=plan.after_config,
        rollback_config=plan.rollback_config,
        risk_level=plan.risk_level,
    )
    plan.policy_results = checks
    if not ok:
        plan.status = "policy_blocked"
    await db.commit()
    return {"passed": ok, "checks": checks}


@router.post("/{plan_id}/approve")
async def approve_recovery_plan(
    plan_id: str,
    body: ApprovalDecisionRequest,
    ctx: CurrentContext = Depends(get_current_context),
    db: AsyncSession = Depends(get_db),
) -> dict:
    require_permission(ctx.role, "approvals:decide")
    plan_uuid = parse_uuid(plan_id, "plan_id")
    plan = (
        await db.execute(
            select(RecoveryPlan).where(
                RecoveryPlan.id == plan_uuid,
                RecoveryPlan.organization_id == ctx.organization.id,
            )
        )
    ).scalar_one_or_none()
    if plan is None:
        raise AppError(
            code="PLAN_NOT_FOUND",
            message="Recovery plan not found.",
            status_code=status.HTTP_404_NOT_FOUND,
        )
    if plan.status not in {"awaiting_approval"}:
        raise AppError(
            code="INVALID_PLAN_STATE",
            message=f"Plan in status '{plan.status}' cannot be approved.",
            status_code=status.HTTP_409_CONFLICT,
        )

    service = (
        await db.execute(select(Service).where(Service.id == plan.target_service_id))
    ).scalar_one()
    canonical_hash = compute_plan_hash(
        action_key=plan.action_key,
        target_service_key=service.service_key,
        environment_id=str(service.environment_id),
        before_config=plan.before_config,
        after_config=plan.after_config,
        rollback_config=plan.rollback_config,
    )
    if body.plan_hash != plan.plan_hash or canonical_hash != plan.plan_hash:
        raise AppError(
            code="PLAN_HASH_MISMATCH",
            message="Plan hash mismatch: the recovery plan changed and requires fresh review.",
            status_code=status.HTTP_409_CONFLICT,
        )

    approval = Approval(
        organization_id=ctx.organization.id,
        recovery_plan_id=plan.id,
        user_id=ctx.user.id,
        decision="approved",
        comment=body.comment,
        approved_plan_hash=plan.plan_hash,
    )
    db.add(approval)
    plan.status = "approved"
    await record_audit_event(
        db,
        organization_id=ctx.organization.id,
        actor_type="user",
        actor_id=ctx.user.id,
        actor_label=ctx.user.display_name,
        event_type="recovery.approved",
        entity_type="recovery_plan",
        entity_id=plan.id,
        incident_id=plan.incident_id,
        summary=f"Approved {plan.plan_key} (hash {plan.plan_hash[:12]})",
        metadata={"plan_key": plan.plan_key, "plan_hash": plan.plan_hash, "comment": body.comment},
    )
    await db.commit()
    return {"status": "approved", "plan_id": str(plan.id), "plan_hash": plan.plan_hash}


@router.post("/{plan_id}/reject")
async def reject_recovery_plan(
    plan_id: str,
    body: ApprovalDecisionRequest,
    ctx: CurrentContext = Depends(get_current_context),
    db: AsyncSession = Depends(get_db),
) -> dict:
    require_permission(ctx.role, "approvals:decide")
    plan_uuid = parse_uuid(plan_id, "plan_id")
    plan = (
        await db.execute(
            select(RecoveryPlan).where(
                RecoveryPlan.id == plan_uuid,
                RecoveryPlan.organization_id == ctx.organization.id,
            )
        )
    ).scalar_one_or_none()
    if plan is None:
        raise AppError(
            code="PLAN_NOT_FOUND",
            message="Recovery plan not found.",
            status_code=status.HTTP_404_NOT_FOUND,
        )

    approval = Approval(
        organization_id=ctx.organization.id,
        recovery_plan_id=plan.id,
        user_id=ctx.user.id,
        decision="rejected",
        comment=body.comment,
        approved_plan_hash=plan.plan_hash,
    )
    db.add(approval)
    plan.status = "rejected"

    wf = (
        await db.execute(select(WorkflowRun).where(WorkflowRun.id == plan.workflow_run_id))
    ).scalar_one_or_none()

    await record_audit_event(
        db,
        organization_id=ctx.organization.id,
        actor_type="user",
        actor_id=ctx.user.id,
        actor_label=ctx.user.display_name,
        event_type="recovery.rejected",
        entity_type="recovery_plan",
        entity_id=plan.id,
        incident_id=plan.incident_id,
        summary=f"Rejected {plan.plan_key}; simulator execution cancelled",
        metadata={"plan_key": plan.plan_key, "comment": body.comment},
    )
    await db.commit()

    if wf and wf.status == "interrupted":
        await resume_incident_workflow(
            thread_id=wf.thread_id,
            decision="rejected",
            user_id=ctx.user.id,
        )

    return {"status": "rejected", "plan_id": str(plan.id)}


@router.post("/{plan_id}/execute")
async def execute_recovery_plan(
    plan_id: str,
    body: ExecuteRequest,
    ctx: CurrentContext = Depends(get_current_context),
    db: AsyncSession = Depends(get_db),
) -> dict:
    require_permission(ctx.role, "executions:run")
    plan_uuid = parse_uuid(plan_id, "plan_id")
    plan = (
        await db.execute(
            select(RecoveryPlan).where(
                RecoveryPlan.id == plan_uuid,
                RecoveryPlan.organization_id == ctx.organization.id,
            )
        )
    ).scalar_one_or_none()
    if plan is None:
        raise AppError(
            code="PLAN_NOT_FOUND",
            message="Recovery plan not found.",
            status_code=status.HTTP_404_NOT_FOUND,
        )
    if plan.status not in {"approved", "executed", "verified"}:
        raise AppError(
            code="APPROVAL_REQUIRED",
            message=f"Plan must be approved before execution (current status: {plan.status}).",
            status_code=status.HTTP_403_FORBIDDEN,
        )

    wf = (
        await db.execute(select(WorkflowRun).where(WorkflowRun.id == plan.workflow_run_id))
    ).scalar_one_or_none()
    idem_key = body.idempotency_key or f"exec-{plan.id}-{uuid.uuid4().hex[:8]}"

    if wf and wf.status == "interrupted":
        await resume_incident_workflow(
            thread_id=wf.thread_id,
            decision="approved",
            user_id=ctx.user.id,
            idempotency_key=idem_key,
        )
    else:
        # Direct execution fallback if workflow was already resumed or in tests
        from app.simulator.executor import execute_simulator_plan

        await execute_simulator_plan(
            db,
            organization_id=ctx.organization.id,
            plan=plan,
            user_id=ctx.user.id,
            idempotency_key=idem_key,
        )
        await db.commit()

    await db.refresh(plan)
    return {"status": plan.status, "plan_id": str(plan.id)}
