import asyncio

from fastapi import APIRouter, Depends, status
from fastapi.responses import StreamingResponse
from sqlalchemy import desc, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import CurrentContext, get_current_context, parse_uuid
from app.core.errors import AppError
from app.core.security import require_permission
from app.db.session import get_db
from app.events.stream import event_bus
from app.models.workflow import AgentRun, WorkflowRun

router = APIRouter(tags=["workflows"])

AGENT_CATALOGUE = [
    {
        "agent_key": "triage_agent",
        "name": "Triage Agent",
        "role": "Classify severity, summarize symptoms, and assign specialist tasks",
    },
    {
        "agent_key": "database_investigator",
        "name": "Database Investigator",
        "role": "Inspect database connection pools, limits, and query latency signals",
    },
    {
        "agent_key": "application_investigator",
        "name": "Application Investigator",
        "role": "Inspect API latency, retry amplification, and deployment/config changes",
    },
    {
        "agent_key": "dependency_investigator",
        "name": "Dependency Investigator",
        "role": "Inspect upstream/downstream service timeouts and queue backlogs",
    },
    {
        "agent_key": "root_cause_analyst",
        "name": "Root Cause Analyst",
        "role": "Correlate structured findings into evidence-backed ranked hypotheses",
    },
    {
        "agent_key": "recovery_planner",
        "name": "Recovery Planner",
        "role": "Propose allowlisted, reversible configuration diffs for policy & human review",
    },
    {
        "agent_key": "verification_agent",
        "name": "Verification Agent",
        "role": "Evaluate post-execution telemetry against deterministic recovery thresholds",
    },
]


@router.get("/workflows/{workflow_run_id}")
async def get_workflow_run(
    workflow_run_id: str,
    ctx: CurrentContext = Depends(get_current_context),
    db: AsyncSession = Depends(get_db),
) -> dict:
    require_permission(ctx.role, "incidents:read")
    wf_uuid = parse_uuid(workflow_run_id, "workflow_run_id")
    wf = (
        await db.execute(
            select(WorkflowRun).where(
                WorkflowRun.id == wf_uuid,
                WorkflowRun.organization_id == ctx.organization.id,
            )
        )
    ).scalar_one_or_none()
    if wf is None:
        raise AppError(
            code="WORKFLOW_NOT_FOUND",
            message="Workflow run not found.",
            status_code=status.HTTP_404_NOT_FOUND,
        )
    return {
        "id": str(wf.id),
        "incident_id": str(wf.incident_id),
        "thread_id": wf.thread_id,
        "status": wf.status,
        "current_node": wf.current_node,
        "attempt_number": wf.attempt_number,
        "started_at": wf.started_at.isoformat() if wf.started_at else None,
        "finished_at": wf.finished_at.isoformat() if wf.finished_at else None,
        "error_code": wf.error_code,
        "error_message": wf.error_message,
    }


@router.get("/workflows/{workflow_run_id}/agents")
async def get_workflow_agents(
    workflow_run_id: str,
    ctx: CurrentContext = Depends(get_current_context),
    db: AsyncSession = Depends(get_db),
) -> dict:
    require_permission(ctx.role, "incidents:read")
    wf_uuid = parse_uuid(workflow_run_id, "workflow_run_id")
    runs = (
        (
            await db.execute(
                select(AgentRun)
                .where(
                    AgentRun.workflow_run_id == wf_uuid,
                    AgentRun.organization_id == ctx.organization.id,
                )
                .order_by(AgentRun.created_at.asc())
            )
        )
        .scalars()
        .all()
    )
    return {
        "items": [
            {
                "id": str(r.id),
                "agent_key": r.agent_key,
                "status": r.status,
                "task_summary": r.task_summary,
                "output": r.output,
                "started_at": r.started_at.isoformat() if r.started_at else None,
                "finished_at": r.finished_at.isoformat() if r.finished_at else None,
                "error_message": r.error_message,
            }
            for r in runs
        ]
    }


@router.get("/workflows/{workflow_run_id}/events")
async def stream_workflow_events(
    workflow_run_id: str,
    ctx: CurrentContext = Depends(get_current_context),
    db: AsyncSession = Depends(get_db),
) -> StreamingResponse:
    require_permission(ctx.role, "incidents:read")
    wf_uuid = parse_uuid(workflow_run_id, "workflow_run_id")
    wf = (
        await db.execute(
            select(WorkflowRun).where(
                WorkflowRun.id == wf_uuid,
                WorkflowRun.organization_id == ctx.organization.id,
            )
        )
    ).scalar_one_or_none()
    if wf is None:
        raise AppError(
            code="WORKFLOW_NOT_FOUND",
            message="Workflow run not found.",
            status_code=status.HTTP_404_NOT_FOUND,
        )

    async def event_generator():
        q, history = event_bus.subscribe(workflow_run_id)
        try:
            for msg in history:
                yield msg.format()
            while True:
                try:
                    msg = await asyncio.wait_for(q.get(), timeout=15.0)
                    yield msg.format()
                except TimeoutError:
                    yield ": keep-alive\n\n"
        finally:
            event_bus.unsubscribe(workflow_run_id, q)

    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )


@router.get("/agents")
async def list_agents(
    ctx: CurrentContext = Depends(get_current_context),
    db: AsyncSession = Depends(get_db),
) -> dict:
    require_permission(ctx.role, "incidents:read")
    runs = (
        (
            await db.execute(
                select(AgentRun)
                .where(AgentRun.organization_id == ctx.organization.id)
                .order_by(desc(AgentRun.created_at))
                .limit(50)
            )
        )
        .scalars()
        .all()
    )

    latest_by_key: dict[str, AgentRun] = {}
    for r in runs:
        if r.agent_key not in latest_by_key:
            latest_by_key[r.agent_key] = r

    catalogue = []
    for item in AGENT_CATALOGUE:
        last = latest_by_key.get(item["agent_key"])
        catalogue.append(
            {
                **item,
                "status": last.status if last else "idle",
                "last_task": last.task_summary if last else None,
                "last_run_id": str(last.id) if last else None,
                "last_run_at": last.created_at.isoformat() if last else None,
            }
        )

    return {
        "catalogue": catalogue,
        "recent_runs": [
            {
                "id": str(r.id),
                "workflow_run_id": str(r.workflow_run_id),
                "incident_id": str(r.incident_id),
                "agent_key": r.agent_key,
                "status": r.status,
                "task_summary": r.task_summary,
                "output": r.output,
                "started_at": r.started_at.isoformat() if r.started_at else None,
                "finished_at": r.finished_at.isoformat() if r.finished_at else None,
                "error_message": r.error_message,
            }
            for r in runs[:20]
        ],
    }


@router.get("/agent-runs/{agent_run_id}")
async def get_agent_run_detail(
    agent_run_id: str,
    ctx: CurrentContext = Depends(get_current_context),
    db: AsyncSession = Depends(get_db),
) -> dict:
    require_permission(ctx.role, "incidents:read")
    run_uuid = parse_uuid(agent_run_id, "agent_run_id")
    run = (
        await db.execute(
            select(AgentRun).where(
                AgentRun.id == run_uuid,
                AgentRun.organization_id == ctx.organization.id,
            )
        )
    ).scalar_one_or_none()
    if run is None:
        raise AppError(
            code="AGENT_RUN_NOT_FOUND",
            message="Agent run not found.",
            status_code=status.HTTP_404_NOT_FOUND,
        )
    return {
        "id": str(run.id),
        "workflow_run_id": str(run.workflow_run_id),
        "incident_id": str(run.incident_id),
        "agent_key": run.agent_key,
        "status": run.status,
        "task_summary": run.task_summary,
        "input_refs": run.input_refs,
        "output": run.output,
        "started_at": run.started_at.isoformat() if run.started_at else None,
        "finished_at": run.finished_at.isoformat() if run.finished_at else None,
        "error_message": run.error_message,
    }
