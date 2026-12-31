import operator
import uuid
from contextlib import asynccontextmanager
from datetime import UTC, datetime
from typing import Annotated, Any, TypedDict

import aiosqlite
from langgraph.checkpoint.sqlite.aio import AsyncSqliteSaver
from langgraph.graph import END, START, StateGraph
from langgraph.types import Command, interrupt
from sqlalchemy import desc, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.agents.prompts import load_prompt
from app.agents.schemas import (
    FindingItem,
    HypothesisItem,
    InvestigatorOutput,
    RCAOutput,
    RecoveryPlanOutput,
    TriageOutput,
    VerificationRuleSpec,
    validate_evidence_ids_belong_to_incident,
)
from app.agents.tools import (
    get_incident_context,
    get_service_dependencies,
    list_related_telemetry,
)
from app.db.session import AsyncSessionLocal
from app.events.stream import event_bus
from app.integrations.llm import LLMProvider
from app.models.incident import Incident, IncidentEvidence
from app.models.recovery import RecoveryPlan
from app.models.service import Service
from app.models.tenant import Environment
from app.models.workflow import AgentFinding, AgentRun, RootCauseHypothesis, WorkflowRun
from app.policies.engine import compute_plan_hash, validate_recovery_policy
from app.services.audit_service import record_audit_event
from app.simulator.executor import execute_simulator_plan, verify_telemetry_deterministically


class IncidentWorkflowState(TypedDict):
    organization_id: str
    incident_id: str
    workflow_run_id: str
    thread_id: str
    environment_id: str
    variant: str
    valid_evidence_ids: list[str]
    evidence_items: list[dict[str, Any]]
    services: list[dict[str, Any]]
    dependencies: list[dict[str, Any]]
    triage: dict[str, Any] | None
    investigation_findings: Annotated[list[dict[str, Any]], operator.add]
    hypotheses: list[dict[str, Any]]
    recovery_plan_id: str | None
    policy_passed: bool
    approval_decision: dict[str, Any] | None
    execution_result: dict[str, Any] | None
    verification_result: dict[str, Any] | None
    cycle_count: int
    status: str
    errors: Annotated[list[dict[str, Any]], operator.add]


_llm = LLMProvider()
CHECKPOINT_DB_PATH = "continuitymesh_checkpoints.db"


@asynccontextmanager
async def _open_checkpointer():
    async with aiosqlite.connect(CHECKPOINT_DB_PATH) as conn:
        # Compatibility shim for aiosqlite >= 0.21 with langgraph-checkpoint-sqlite 2.0.x
        if not hasattr(conn, "is_alive"):
            conn.is_alive = lambda: True  # type: ignore[attr-defined]
        saver = AsyncSqliteSaver(conn)
        await saver.setup()
        yield saver


async def _next_plan_key(db: AsyncSession, organization_id: uuid.UUID) -> str:
    stmt = (
        select(RecoveryPlan.plan_key)
        .where(RecoveryPlan.organization_id == organization_id)
        .order_by(desc(RecoveryPlan.created_at))
    )
    keys = (await db.execute(stmt)).scalars().all()
    max_num = 17
    for key in keys:
        if key.startswith("REC-"):
            try:
                num = int(key.split("-", 1)[1])
                if num > max_num:
                    max_num = num
            except ValueError:
                pass
    return f"REC-{max_num + 1:04d}"


async def load_incident_context_node(state: IncidentWorkflowState) -> dict[str, Any]:
    org_id = uuid.UUID(state["organization_id"])
    inc_id = uuid.UUID(state["incident_id"])
    wf_id = uuid.UUID(state["workflow_run_id"])

    async with AsyncSessionLocal() as db:
        ctx = await get_incident_context(db, org_id, inc_id)
        telemetry = await list_related_telemetry(db, org_id, inc_id)
        deps = await get_service_dependencies(db, org_id, uuid.UUID(ctx["environment_id"]))

        ev_rows = (
            (
                await db.execute(
                    select(IncidentEvidence).where(
                        IncidentEvidence.organization_id == org_id,
                        IncidentEvidence.incident_id == inc_id,
                    )
                )
            )
            .scalars()
            .all()
        )
        valid_ids = [str(e.id) for e in ev_rows]
        evidence_items = [
            {
                "id": str(e.id),
                "evidence_key": e.evidence_key,
                "source_type": e.source_type,
                "service_id": str(e.service_id) if e.service_id else None,
                "observed_at": e.observed_at.isoformat(),
                "title": e.title,
                "summary": e.summary,
                "value": e.value,
            }
            for e in ev_rows
        ]

        wf = (await db.execute(select(WorkflowRun).where(WorkflowRun.id == wf_id))).scalar_one()
        wf.status = "running"
        wf.current_node = "load_incident_context"
        wf.started_at = wf.started_at or datetime.now(UTC)

        inc = (await db.execute(select(Incident).where(Incident.id == inc_id))).scalar_one()
        inc.status = "investigating"
        await db.commit()

    await event_bus.publish(
        state["workflow_run_id"],
        "workflow.started",
        {
            "workflow_run_id": state["workflow_run_id"],
            "incident_id": state["incident_id"],
            "status": "running",
            "current_node": "load_incident_context",
            "telemetry_count": len(telemetry),
        },
    )
    return {
        "environment_id": ctx["environment_id"],
        "services": ctx["services"],
        "dependencies": deps,
        "valid_evidence_ids": valid_ids,
        "evidence_items": evidence_items,
        "status": "running",
    }


async def triage_incident_node(state: IncidentWorkflowState) -> dict[str, Any]:
    org_id = uuid.UUID(state["organization_id"])
    inc_id = uuid.UUID(state["incident_id"])
    wf_id = uuid.UUID(state["workflow_run_id"])
    started = datetime.now(UTC)

    async with AsyncSessionLocal() as db:
        agent_run = AgentRun(
            organization_id=org_id,
            workflow_run_id=wf_id,
            incident_id=inc_id,
            agent_key="triage_agent",
            status="running",
            task_summary="Classify incident severity, symptoms, and select parallel specialist investigators",
            input_refs={"evidence_count": len(state["evidence_items"])},
            started_at=started,
        )
        db.add(agent_run)
        wf = (await db.execute(select(WorkflowRun).where(WorkflowRun.id == wf_id))).scalar_one()
        wf.current_node = "triage_incident"
        await db.commit()
        agent_run_id = str(agent_run.id)

    await event_bus.publish(
        state["workflow_run_id"],
        "agent.started",
        {
            "agent_run_id": agent_run_id,
            "agent_key": "triage_agent",
            "task": "Classify symptoms and dispatch specialist investigators",
        },
    )

    def _fallback() -> TriageOutput:
        svc_ids = [s["id"] for s in state["services"] if s["health_status"] != "healthy"]
        return TriageOutput(
            incident_summary=(
                "Checkout API p95 latency (4,800 ms) and payment timeouts (18%) spiked "
                "alongside near-saturation of orders-db connections (198/200)."
            ),
            observed_symptoms=[
                "orders-db active connections at 198/200",
                "checkout-api p95 latency at 4,800 ms",
                "payments-adapter timeout rate at 18%",
                "retry attempts per request at 5.2x baseline",
            ],
            affected_service_ids=svc_ids,
            investigation_tasks=["database", "application", "dependencies"],
            missing_context=[],
            urgency_reason="P1 customer-facing checkout degradation with database pool near exhaustion.",
        )

    res = await _llm.generate_structured(
        system_prompt=load_prompt("triage"),
        user_payload={
            "services": state["services"],
            "evidence": state["evidence_items"],
        },
        output_schema=TriageOutput,
        fallback_factory=_fallback,
    )
    triage_out: TriageOutput = res.parsed  # type: ignore[assignment]

    async with AsyncSessionLocal() as db:
        ar = (
            await db.execute(select(AgentRun).where(AgentRun.id == uuid.UUID(agent_run_id)))
        ).scalar_one()
        ar.status = "completed"
        ar.finished_at = datetime.now(UTC)
        ar.output = {
            **triage_out.model_dump(),
            "reasoning_mode": res.mode,
            "model_id": res.model_id,
        }
        await db.commit()

    await event_bus.publish(
        state["workflow_run_id"],
        "agent.completed",
        {
            "agent_run_id": agent_run_id,
            "agent_key": "triage_agent",
            "status": "completed",
            "reasoning_mode": res.mode,
        },
    )
    return {"triage": triage_out.model_dump()}


async def _run_investigator(
    state: IncidentWorkflowState,
    *,
    agent_key: str,
    prompt_name: str,
    task_summary: str,
    finding_type: str,
    fallback_factory: Any,
) -> dict[str, Any]:
    org_id = uuid.UUID(state["organization_id"])
    inc_id = uuid.UUID(state["incident_id"])
    wf_id = uuid.UUID(state["workflow_run_id"])
    valid_ids = set(state["valid_evidence_ids"])
    started = datetime.now(UTC)

    async with AsyncSessionLocal() as db:
        agent_run = AgentRun(
            organization_id=org_id,
            workflow_run_id=wf_id,
            incident_id=inc_id,
            agent_key=agent_key,
            status="running",
            task_summary=task_summary,
            input_refs={"evidence_ids": state["valid_evidence_ids"]},
            started_at=started,
        )
        db.add(agent_run)
        await db.commit()
        agent_run_id = str(agent_run.id)

    await event_bus.publish(
        state["workflow_run_id"],
        "agent.started",
        {
            "agent_run_id": agent_run_id,
            "agent_key": agent_key,
            "task": task_summary,
        },
    )

    res = await _llm.generate_structured(
        system_prompt=load_prompt(prompt_name),
        user_payload={
            "services": state["services"],
            "evidence": state["evidence_items"],
            "dependencies": state["dependencies"],
            "cycle_count": state.get("cycle_count", 0),
        },
        output_schema=InvestigatorOutput,
        fallback_factory=fallback_factory,
    )
    out: InvestigatorOutput = res.parsed  # type: ignore[assignment]

    persisted_findings: list[dict[str, Any]] = []
    async with AsyncSessionLocal() as db:
        for item in out.findings:
            checked_ids = validate_evidence_ids_belong_to_incident(item.evidence_ids, valid_ids)
            finding = AgentFinding(
                organization_id=org_id,
                incident_id=inc_id,
                agent_run_id=uuid.UUID(agent_run_id),
                finding_type=finding_type,
                title=item.title,
                summary=item.summary,
                evidence_ids=checked_ids,
                severity=item.severity,
            )
            db.add(finding)
            persisted_findings.append(
                {
                    "agent_key": agent_key,
                    "finding_type": finding_type,
                    "title": item.title,
                    "summary": item.summary,
                    "severity": item.severity,
                    "evidence_ids": checked_ids,
                    "observed_values": item.observed_values,
                }
            )

        ar = (
            await db.execute(select(AgentRun).where(AgentRun.id == uuid.UUID(agent_run_id)))
        ).scalar_one()
        ar.status = "completed"
        ar.finished_at = datetime.now(UTC)
        ar.output = {
            **out.model_dump(),
            "reasoning_mode": res.mode,
            "model_id": res.model_id,
        }
        await db.commit()

    await event_bus.publish(
        state["workflow_run_id"],
        "agent.completed",
        {
            "agent_run_id": agent_run_id,
            "agent_key": agent_key,
            "status": "completed",
            "finding_count": len(persisted_findings),
            "reasoning_mode": res.mode,
        },
    )
    return {"investigation_findings": persisted_findings}


def _find_evidence_id(evidence_items: list[dict[str, Any]], key_substr: str) -> str:
    for e in evidence_items:
        if key_substr.lower() in e["title"].lower() or key_substr.lower() in e["summary"].lower():
            return e["id"]
    return evidence_items[0]["id"]


async def investigate_database_node(state: IncidentWorkflowState) -> dict[str, Any]:
    def _fallback() -> InvestigatorOutput:
        ev_db = _find_evidence_id(state["evidence_items"], "198/200")
        return InvestigatorOutput(
            status="completed",
            summary="orders-db active connections reached 198/200 (99% pool capacity).",
            findings=[
                FindingItem(
                    title="orders-db connection pool near exhaustion (198/200)",
                    summary=(
                        "Active connections on orders-db reached 198 out of 200 max connections, "
                        "leaving only 2 connections available."
                    ),
                    severity="critical",
                    evidence_ids=[ev_db],
                    observed_values={"db_active_connections": 198, "max_connections": 200},
                    interpretation=(
                        "Connection saturation is consistent with elevated upstream request volume "
                        "or retry amplification; query-level slow logs were not supplied."
                    ),
                )
            ],
            missing_evidence=["Individual slow-query execution plans"],
            follow_up_questions=["Did upstream retry volume increase concurrently?"],
        )

    return await _run_investigator(
        state,
        agent_key="database_investigator",
        prompt_name="database_investigator",
        task_summary="Inspect orders-db connection pressure, limits, and timing",
        finding_type="database",
        fallback_factory=_fallback,
    )


async def investigate_application_node(state: IncidentWorkflowState) -> dict[str, Any]:
    def _fallback() -> InvestigatorOutput:
        ev_deploy = _find_evidence_id(state["evidence_items"], "v2.4.1")
        ev_cfg = _find_evidence_id(state["evidence_items"], "fixed")
        ev_retry = _find_evidence_id(state["evidence_items"], "5.2x")
        ev_lat = _find_evidence_id(state["evidence_items"], "4,800")
        return InvestigatorOutput(
            status="completed",
            summary=(
                "checkout-api deployment v2.4.1 changed retry policy to fixed (8 attempts, 100ms), "
                "coinciding with 5.2x retry amplification and 4,800 ms p95 latency."
            ),
            findings=[
                FindingItem(
                    title="Aggressive fixed retry policy deployed in v2.4.1",
                    summary=(
                        "Deployment v2.4.1 changed checkout-api retry strategy from exponential "
                        "(max 3, 1000ms) to fixed (max 8, 100ms)."
                    ),
                    severity="warning",
                    evidence_ids=[ev_deploy, ev_cfg],
                    observed_values={
                        "deployment_version": "v2.4.1",
                        "retry_strategy": "fixed",
                        "retry_max_attempts": 8,
                        "retry_base_delay_ms": 100,
                    },
                    interpretation="Configuration change precedes retry rate spike.",
                ),
                FindingItem(
                    title="Retry amplification (5.2x) and p95 latency spike (4,800 ms)",
                    summary=(
                        "Retry attempts per request climbed to 5.2x baseline and checkout p95 latency "
                        "reached 4,800 ms (baseline 250 ms)."
                    ),
                    severity="critical",
                    evidence_ids=[ev_retry, ev_lat],
                    observed_values={
                        "retry_attempts_per_request": 5.2,
                        "checkout_p95_latency_ms": 4800,
                    },
                    interpretation="Aggressive retries amplify load on downstream orders-db.",
                ),
            ],
            missing_evidence=[],
            follow_up_questions=["Are downstream payment timeouts secondary to checkout latency?"],
        )

    return await _run_investigator(
        state,
        agent_key="application_investigator",
        prompt_name="application_investigator",
        task_summary="Inspect checkout-api latency, retry policy, and recent deployments",
        finding_type="application",
        fallback_factory=_fallback,
    )


async def investigate_dependencies_node(state: IncidentWorkflowState) -> dict[str, Any]:
    def _fallback() -> InvestigatorOutput:
        ev_pay = _find_evidence_id(state["evidence_items"], "18.0%")
        return InvestigatorOutput(
            status="completed",
            summary="payments-adapter timeout rate rose to 18.0% after checkout latency spiked; notification-worker remains healthy.",
            findings=[
                FindingItem(
                    title="payments-adapter timeouts elevated at 18.0% (downstream effect)",
                    summary=(
                        "Payment timeout rate rose to 18.0% (baseline 1.5%) after checkout-api "
                        "latency and orders-db saturation began."
                    ),
                    severity="warning",
                    evidence_ids=[ev_pay],
                    observed_values={"payment_timeout_rate_pct": 18.0, "baseline_pct": 1.5},
                    interpretation=(
                        "Timestamp ordering indicates payments-adapter timeouts are a downstream "
                        "symptom rather than the initial trigger."
                    ),
                )
            ],
            missing_evidence=["External payment gateway status page telemetry"],
            follow_up_questions=[],
        )

    return await _run_investigator(
        state,
        agent_key="dependency_investigator",
        prompt_name="dependency_investigator",
        task_summary="Inspect payments-adapter and notification-worker dependency signals",
        finding_type="dependencies",
        fallback_factory=_fallback,
    )


async def synthesize_root_causes_node(state: IncidentWorkflowState) -> dict[str, Any]:
    org_id = uuid.UUID(state["organization_id"])
    inc_id = uuid.UUID(state["incident_id"])
    wf_id = uuid.UUID(state["workflow_run_id"])
    valid_ids = set(state["valid_evidence_ids"])
    started = datetime.now(UTC)

    async with AsyncSessionLocal() as db:
        agent_run = AgentRun(
            organization_id=org_id,
            workflow_run_id=wf_id,
            incident_id=inc_id,
            agent_key="root_cause_analyst",
            status="running",
            task_summary="Synthesize investigator findings into ranked, evidence-backed RCA hypotheses",
            input_refs={"finding_count": len(state["investigation_findings"])},
            started_at=started,
        )
        db.add(agent_run)
        wf = (await db.execute(select(WorkflowRun).where(WorkflowRun.id == wf_id))).scalar_one()
        wf.current_node = "synthesize_root_causes"
        await db.commit()
        agent_run_id = str(agent_run.id)

    await event_bus.publish(
        state["workflow_run_id"],
        "agent.started",
        {
            "agent_run_id": agent_run_id,
            "agent_key": "root_cause_analyst",
            "task": "Rank root-cause hypotheses with evidence links",
        },
    )

    def _fallback() -> RCAOutput:
        ev_deploy = _find_evidence_id(state["evidence_items"], "v2.4.1")
        ev_cfg = _find_evidence_id(state["evidence_items"], "fixed")
        ev_retry = _find_evidence_id(state["evidence_items"], "5.2x")
        ev_db = _find_evidence_id(state["evidence_items"], "198/200")
        ev_lat = _find_evidence_id(state["evidence_items"], "4,800")
        ev_pay = _find_evidence_id(state["evidence_items"], "18.0%")
        return RCAOutput(
            status="completed",
            incident_summary=(
                "Retry amplification from checkout-api v2.4.1 fixed retry policy is the leading "
                "explanation for orders-db connection saturation and downstream checkout/payment timeouts."
            ),
            event_sequence=[
                "Deployment v2.4.1 applied to checkout-api",
                "Retry policy changed from exponential (3, 1000ms) to fixed (8, 100ms)",
                "Retry attempts per request climbed to 5.2x baseline",
                "orders-db active connections reached 198/200",
                "checkout-api p95 latency spiked to 4,800 ms",
                "payments-adapter timeout rate rose to 18.0%",
            ],
            hypotheses=[
                HypothesisItem(
                    rank=1,
                    title="Retry amplification in checkout-api v2.4.1 saturating orders-db connections",
                    explanation=(
                        "The retry-policy change in checkout-api (fixed, 8 attempts, 100ms delay) "
                        "amplified request retries to 5.2x baseline, contributing to orders-db "
                        "connection saturation (198/200) and downstream checkout/payment latency."
                    ),
                    support_level="high",
                    evidence_ids=[ev_deploy, ev_cfg, ev_retry, ev_db, ev_lat, ev_pay],
                    contradictory_evidence_ids=[],
                    missing_evidence=["Query-level lock wait histogram on orders-db"],
                    alternatives=[
                        "External payment gateway degradation causing upstream thread pile-up"
                    ],
                ),
                HypothesisItem(
                    rank=2,
                    title="Transient external payment gateway slowdown",
                    explanation=(
                        "Elevated payment timeouts (18%) could hold checkout connections open, "
                        "though timestamps show retry config change and DB pressure began earlier."
                    ),
                    support_level="low",
                    evidence_ids=[ev_pay, ev_lat],
                    contradictory_evidence_ids=[ev_cfg],
                    missing_evidence=["External payment provider status telemetry"],
                    alternatives=[],
                ),
            ],
            recommended_next_investigation=[
                "Restore exponential retry policy (max_attempts=3, base_delay_ms=1000) in simulator"
            ],
        )

    res = await _llm.generate_structured(
        system_prompt=load_prompt("rca"),
        user_payload={
            "findings": state["investigation_findings"],
            "evidence": state["evidence_items"],
        },
        output_schema=RCAOutput,
        fallback_factory=_fallback,
    )
    rca_out: RCAOutput = res.parsed  # type: ignore[assignment]

    persisted_hyps: list[dict[str, Any]] = []
    async with AsyncSessionLocal() as db:
        for h in rca_out.hypotheses:
            checked_ids = validate_evidence_ids_belong_to_incident(h.evidence_ids, valid_ids)
            row = RootCauseHypothesis(
                organization_id=org_id,
                incident_id=inc_id,
                workflow_run_id=wf_id,
                rank=h.rank,
                title=h.title,
                explanation=h.explanation,
                support_level=h.support_level,
                evidence_ids=checked_ids,
                missing_evidence=h.missing_evidence,
                alternatives=h.alternatives,
            )
            db.add(row)
            persisted_hyps.append(h.model_dump())

        ar = (
            await db.execute(select(AgentRun).where(AgentRun.id == uuid.UUID(agent_run_id)))
        ).scalar_one()
        ar.status = "completed"
        ar.finished_at = datetime.now(UTC)
        ar.output = {
            **rca_out.model_dump(),
            "reasoning_mode": res.mode,
            "model_id": res.model_id,
        }
        await db.commit()

    await event_bus.publish(
        state["workflow_run_id"],
        "agent.completed",
        {
            "agent_run_id": agent_run_id,
            "agent_key": "root_cause_analyst",
            "status": "completed",
            "hypothesis_count": len(persisted_hyps),
            "reasoning_mode": res.mode,
        },
    )
    return {"hypotheses": persisted_hyps}


async def plan_recovery_and_validate_node(state: IncidentWorkflowState) -> dict[str, Any]:
    org_id = uuid.UUID(state["organization_id"])
    inc_id = uuid.UUID(state["incident_id"])
    wf_id = uuid.UUID(state["workflow_run_id"])
    valid_ids = set(state["valid_evidence_ids"])
    started = datetime.now(UTC)

    async with AsyncSessionLocal() as db:
        agent_run = AgentRun(
            organization_id=org_id,
            workflow_run_id=wf_id,
            incident_id=inc_id,
            agent_key="recovery_planner",
            status="running",
            task_summary="Propose allowlisted recovery diff and run deterministic policy checks",
            input_refs={"hypothesis_count": len(state["hypotheses"])},
            started_at=started,
        )
        db.add(agent_run)
        wf = (await db.execute(select(WorkflowRun).where(WorkflowRun.id == wf_id))).scalar_one()
        wf.current_node = "plan_recovery"
        await db.commit()
        agent_run_id = str(agent_run.id)

    await event_bus.publish(
        state["workflow_run_id"],
        "agent.started",
        {
            "agent_run_id": agent_run_id,
            "agent_key": "recovery_planner",
            "task": "Draft recovery proposal and validate deterministic policy",
        },
    )

    def _fallback() -> RecoveryPlanOutput:
        ev_cfg = _find_evidence_id(state["evidence_items"], "fixed")
        ev_db = _find_evidence_id(state["evidence_items"], "198/200")
        return RecoveryPlanOutput(
            status="proposed",
            title="Restore exponential retry policy for checkout-api",
            summary=(
                "Roll back checkout-api retry configuration from aggressive fixed retries "
                "(8 attempts, 100ms) to exponential backoff (3 attempts, 1000ms) to relieve "
                "orders-db connection saturation."
            ),
            action_key="SIMULATOR_SET_RETRY_POLICY",
            target_service_key="checkout-api",
            before_config={"strategy": "fixed", "max_attempts": 8, "base_delay_ms": 100},
            after_config={"strategy": "exponential", "max_attempts": 3, "base_delay_ms": 1000},
            expected_outcome=[
                "orders-db active connections expected to drop below 120/200",
                "checkout-api p95 latency expected to return below 500 ms",
                "payments-adapter timeout rate expected to drop below 3.0%",
            ],
            risks=[
                "Slightly longer delay between transient retries (1000ms vs 100ms)",
                "Requests failing >3 times will surface errors sooner instead of queuing",
            ],
            rollback_config={"strategy": "fixed", "max_attempts": 8, "base_delay_ms": 100},
            verification_rules=[
                {
                    "metric": "db_active_connections",
                    "operator": "<=",
                    "threshold": 120.0,
                    "unit": "connections",
                },
                {
                    "metric": "checkout_p95_latency_ms",
                    "operator": "<=",
                    "threshold": 500.0,
                    "unit": "ms",
                },
                {
                    "metric": "payment_timeout_rate_pct",
                    "operator": "<=",
                    "threshold": 3.0,
                    "unit": "%",
                },
                {
                    "metric": "retry_attempts_per_request",
                    "operator": "<=",
                    "threshold": 1.5,
                    "unit": "x_baseline",
                },
            ]
            if False
            else [
                VerificationRuleSpec(
                    metric="db_active_connections",
                    operator="<=",
                    threshold=120.0,
                    unit="connections",
                ),
                VerificationRuleSpec(
                    metric="checkout_p95_latency_ms", operator="<=", threshold=500.0, unit="ms"
                ),
                VerificationRuleSpec(
                    metric="payment_timeout_rate_pct", operator="<=", threshold=3.0, unit="%"
                ),
                VerificationRuleSpec(
                    metric="retry_attempts_per_request",
                    operator="<=",
                    threshold=1.5,
                    unit="x_baseline",
                ),
            ],
            evidence_ids=[ev_cfg, ev_db],
            assumptions=["Simulated checkout-api traffic remains steady during policy update"],
        )

    res = await _llm.generate_structured(
        system_prompt=load_prompt("recovery_planner"),
        user_payload={
            "hypotheses": state["hypotheses"],
            "services": state["services"],
            "evidence": state["evidence_items"],
        },
        output_schema=RecoveryPlanOutput,
        fallback_factory=_fallback,
    )
    plan_out: RecoveryPlanOutput = res.parsed  # type: ignore[assignment]
    validate_evidence_ids_belong_to_incident(plan_out.evidence_ids, valid_ids)

    async with AsyncSessionLocal() as db:
        target_svc = (
            await db.execute(
                select(Service).where(
                    Service.organization_id == org_id,
                    Service.environment_id == uuid.UUID(state["environment_id"]),
                    Service.service_key == plan_out.target_service_key,
                )
            )
        ).scalar_one()
        env = (
            await db.execute(
                select(Environment).where(
                    Environment.id == target_svc.environment_id,
                    Environment.organization_id == org_id,
                )
            )
        ).scalar_one()

        policy_ok, policy_checks = validate_recovery_policy(
            action_key=plan_out.action_key,
            target_service_key=target_svc.service_key,
            is_simulated_env=env.is_simulated,
            after_config=plan_out.after_config,
            rollback_config=plan_out.rollback_config,
            risk_level="low",
        )
        plan_hash = compute_plan_hash(
            action_key=plan_out.action_key,
            target_service_key=target_svc.service_key,
            environment_id=str(env.id),
            before_config=plan_out.before_config,
            after_config=plan_out.after_config,
            rollback_config=plan_out.rollback_config,
        )
        plan_key = await _next_plan_key(db, org_id)

        plan = RecoveryPlan(
            organization_id=org_id,
            incident_id=inc_id,
            workflow_run_id=wf_id,
            plan_key=plan_key,
            title=plan_out.title,
            summary=plan_out.summary,
            status="awaiting_approval" if policy_ok else "policy_blocked",
            risk_level="low",
            action_key=plan_out.action_key,
            target_service_id=target_svc.id,
            before_config=plan_out.before_config,
            after_config=plan_out.after_config,
            expected_outcome=plan_out.expected_outcome,
            risk_assessment={
                "risks": plan_out.risks,
                "assumptions": plan_out.assumptions,
                "blast_radius": "checkout-api simulated retry behavior only",
            },
            rollback_config=plan_out.rollback_config,
            verification_rules=[r.model_dump() for r in plan_out.verification_rules],
            policy_results=policy_checks,
            plan_hash=plan_hash,
        )
        db.add(plan)
        await db.flush()

        ar = (
            await db.execute(select(AgentRun).where(AgentRun.id == uuid.UUID(agent_run_id)))
        ).scalar_one()
        ar.status = "completed"
        ar.finished_at = datetime.now(UTC)
        ar.output = {
            **plan_out.model_dump(),
            "plan_id": str(plan.id),
            "plan_key": plan_key,
            "plan_hash": plan_hash,
            "policy_passed": policy_ok,
            "reasoning_mode": res.mode,
            "model_id": res.model_id,
        }

        await record_audit_event(
            db,
            organization_id=org_id,
            actor_type="agent",
            actor_label="recovery_planner",
            event_type="recovery.plan_proposed",
            entity_type="recovery_plan",
            entity_id=plan.id,
            incident_id=inc_id,
            summary=f"Proposed {plan_key}: {plan.title} (policy_passed={policy_ok})",
            metadata={"plan_key": plan_key, "plan_hash": plan_hash, "policy_passed": policy_ok},
        )
        await db.commit()
        plan_id_str = str(plan.id)

    await event_bus.publish(
        state["workflow_run_id"],
        "agent.completed",
        {
            "agent_run_id": agent_run_id,
            "agent_key": "recovery_planner",
            "status": "completed",
            "recovery_plan_id": plan_id_str,
            "policy_passed": policy_ok,
        },
    )
    return {"recovery_plan_id": plan_id_str, "policy_passed": policy_ok}


async def wait_for_human_approval_node(state: IncidentWorkflowState) -> dict[str, Any]:
    if not state["policy_passed"]:
        async with AsyncSessionLocal() as db:
            wf = (
                await db.execute(
                    select(WorkflowRun).where(WorkflowRun.id == uuid.UUID(state["workflow_run_id"]))
                )
            ).scalar_one()
            wf.status = "failed"
            wf.current_node = "policy_blocked"
            wf.finished_at = datetime.now(UTC)
            wf.error_code = "PLAN_POLICY_BLOCKED"
            wf.error_message = "Recovery plan blocked by deterministic policy engine."
            await db.commit()
        return {"approval_decision": {"decision": "blocked"}, "status": "failed"}

    async with AsyncSessionLocal() as db:
        wf = (
            await db.execute(
                select(WorkflowRun).where(WorkflowRun.id == uuid.UUID(state["workflow_run_id"]))
            )
        ).scalar_one()
        wf.status = "interrupted"
        wf.current_node = "wait_for_human_approval"
        inc = (
            await db.execute(select(Incident).where(Incident.id == uuid.UUID(state["incident_id"])))
        ).scalar_one()
        inc.status = "awaiting_approval"
        await db.commit()

    await event_bus.publish(
        state["workflow_run_id"],
        "workflow.interrupted",
        {
            "workflow_run_id": state["workflow_run_id"],
            "incident_id": state["incident_id"],
            "reason": "human_approval_required",
            "recovery_plan_id": state["recovery_plan_id"],
        },
    )

    decision = interrupt(
        {
            "reason": "human_approval_required",
            "recovery_plan_id": state["recovery_plan_id"],
        }
    )
    return {"approval_decision": decision}


async def execute_simulator_action_node(state: IncidentWorkflowState) -> dict[str, Any]:
    decision = state.get("approval_decision") or {}
    if decision.get("decision") != "approved":
        async with AsyncSessionLocal() as db:
            wf = (
                await db.execute(
                    select(WorkflowRun).where(WorkflowRun.id == uuid.UUID(state["workflow_run_id"]))
                )
            ).scalar_one()
            wf.status = "completed"
            wf.current_node = "rejected_end"
            wf.finished_at = datetime.now(UTC)
            inc = (
                await db.execute(
                    select(Incident).where(Incident.id == uuid.UUID(state["incident_id"]))
                )
            ).scalar_one()
            inc.status = "rejected"
            await db.commit()

        await event_bus.publish(
            state["workflow_run_id"],
            "workflow.completed",
            {
                "workflow_run_id": state["workflow_run_id"],
                "incident_id": state["incident_id"],
                "status": "rejected",
            },
        )
        return {"status": "rejected", "execution_result": {"executed": False, "reason": "rejected"}}

    org_id = uuid.UUID(state["organization_id"])
    plan_id = uuid.UUID(state["recovery_plan_id"])
    user_id = uuid.UUID(decision["user_id"]) if decision.get("user_id") else None
    idem_key = decision.get("idempotency_key") or f"exec-{plan_id}-{state.get('cycle_count', 0)}"

    async with AsyncSessionLocal() as db:
        plan = (
            await db.execute(select(RecoveryPlan).where(RecoveryPlan.id == plan_id))
        ).scalar_one()
        execution = await execute_simulator_plan(
            db,
            organization_id=org_id,
            plan=plan,
            user_id=user_id,
            idempotency_key=idem_key,
            variant=state.get("variant", "full_recovery"),
        )
        wf = (
            await db.execute(
                select(WorkflowRun).where(WorkflowRun.id == uuid.UUID(state["workflow_run_id"]))
            )
        ).scalar_one()
        wf.status = "running"
        wf.current_node = "execute_simulator_action"
        inc = (
            await db.execute(select(Incident).where(Incident.id == uuid.UUID(state["incident_id"])))
        ).scalar_one()
        inc.status = "recovering"
        await db.commit()
        exec_data = {
            "execution_id": str(execution.id),
            "after_state": execution.after_state,
            "simulated": execution.simulated,
        }

    return {"execution_result": exec_data}


async def verify_recovery_node(state: IncidentWorkflowState) -> dict[str, Any]:
    exec_res = state.get("execution_result") or {}
    if not exec_res.get("after_state"):
        return {"verification_result": {"status": "skipped"}}

    org_id = uuid.UUID(state["organization_id"])
    inc_id = uuid.UUID(state["incident_id"])
    wf_id = uuid.UUID(state["workflow_run_id"])
    plan_id = uuid.UUID(state["recovery_plan_id"])
    started = datetime.now(UTC)

    verification = verify_telemetry_deterministically(exec_res["after_state"])
    passed = verification["status"] == "passed"
    next_cycle = state.get("cycle_count", 0) + (0 if passed else 1)

    async with AsyncSessionLocal() as db:
        agent_run = AgentRun(
            organization_id=org_id,
            workflow_run_id=wf_id,
            incident_id=inc_id,
            agent_key="verification_agent",
            status="completed",
            task_summary="Evaluate post-execution simulator telemetry against deterministic thresholds",
            input_refs={"execution_id": exec_res.get("execution_id")},
            output=verification,
            started_at=started,
            finished_at=datetime.now(UTC),
        )
        db.add(agent_run)

        plan = (
            await db.execute(select(RecoveryPlan).where(RecoveryPlan.id == plan_id))
        ).scalar_one()
        inc = (await db.execute(select(Incident).where(Incident.id == inc_id))).scalar_one()
        wf = (await db.execute(select(WorkflowRun).where(WorkflowRun.id == wf_id))).scalar_one()

        if passed:
            plan.status = "verified"
            inc.status = "resolved"
            inc.resolved_at = datetime.now(UTC)
            wf.status = "completed"
            wf.current_node = "resolved"
            wf.finished_at = datetime.now(UTC)
        elif next_cycle < 2:
            plan.status = "failed"
            inc.status = "investigating"
            wf.current_node = "reinvestigating"
        else:
            plan.status = "failed"
            inc.status = "monitoring"
            wf.status = "completed"
            wf.current_node = "needs_human"
            wf.finished_at = datetime.now(UTC)

        await record_audit_event(
            db,
            organization_id=org_id,
            actor_type="system",
            actor_label="verification_service",
            event_type="recovery.verified" if passed else "recovery.verification_failed",
            entity_type="incident",
            entity_id=inc.id,
            incident_id=inc.id,
            summary=(
                f"Deterministic verification passed for {inc.incident_key}; incident resolved"
                if passed
                else f"Verification thresholds not met (cycle {next_cycle}/2)"
            ),
            metadata=verification,
        )
        await db.commit()

    await event_bus.publish(
        state["workflow_run_id"],
        "workflow.completed" if (passed or next_cycle >= 2) else "workflow.reinvestigating",
        {
            "workflow_run_id": state["workflow_run_id"],
            "incident_id": state["incident_id"],
            "status": "resolved"
            if passed
            else ("needs_human" if next_cycle >= 2 else "reinvestigating"),
            "verification": verification,
        },
    )
    return {
        "verification_result": verification,
        "cycle_count": next_cycle,
        "status": "completed" if (passed or next_cycle >= 2) else "reinvestigating",
    }


def _route_after_approval(state: IncidentWorkflowState) -> str:
    decision = state.get("approval_decision") or {}
    if decision.get("decision") == "approved":
        return "execute_simulator_action"
    return "execute_simulator_action"  # handles rejection cleanly and finishes


def _route_after_verification(state: IncidentWorkflowState) -> str:
    vr = state.get("verification_result") or {}
    if vr.get("status") == "passed" or vr.get("status") == "skipped":
        return END
    if state.get("cycle_count", 0) < 2:
        return "triage_incident"
    return END


def build_incident_graph(checkpointer=None):
    builder = StateGraph(IncidentWorkflowState)

    builder.add_node("load_incident_context", load_incident_context_node)
    builder.add_node("triage_incident", triage_incident_node)
    builder.add_node("investigate_database", investigate_database_node)
    builder.add_node("investigate_application", investigate_application_node)
    builder.add_node("investigate_dependencies", investigate_dependencies_node)
    builder.add_node("synthesize_root_causes", synthesize_root_causes_node)
    builder.add_node("plan_recovery", plan_recovery_and_validate_node)
    builder.add_node("wait_for_human_approval", wait_for_human_approval_node)
    builder.add_node("execute_simulator_action", execute_simulator_action_node)
    builder.add_node("verify_recovery", verify_recovery_node)

    builder.add_edge(START, "load_incident_context")
    builder.add_edge("load_incident_context", "triage_incident")

    # Parallel investigation fan-out
    builder.add_edge("triage_incident", "investigate_database")
    builder.add_edge("triage_incident", "investigate_application")
    builder.add_edge("triage_incident", "investigate_dependencies")

    # Fan-in to RCA
    builder.add_edge(
        ["investigate_database", "investigate_application", "investigate_dependencies"],
        "synthesize_root_causes",
    )
    builder.add_edge("synthesize_root_causes", "plan_recovery")
    builder.add_edge("plan_recovery", "wait_for_human_approval")
    builder.add_conditional_edges("wait_for_human_approval", _route_after_approval)
    builder.add_edge("execute_simulator_action", "verify_recovery")
    builder.add_conditional_edges("verify_recovery", _route_after_verification)

    return builder.compile(checkpointer=checkpointer)


async def start_incident_workflow(
    *,
    organization_id: uuid.UUID,
    incident_id: uuid.UUID,
    workflow_run_id: uuid.UUID,
    thread_id: str,
    variant: str = "full_recovery",
) -> None:
    initial_state: IncidentWorkflowState = {
        "organization_id": str(organization_id),
        "incident_id": str(incident_id),
        "workflow_run_id": str(workflow_run_id),
        "thread_id": thread_id,
        "environment_id": "",
        "variant": variant,
        "valid_evidence_ids": [],
        "evidence_items": [],
        "services": [],
        "dependencies": [],
        "triage": None,
        "investigation_findings": [],
        "hypotheses": [],
        "recovery_plan_id": None,
        "policy_passed": False,
        "approval_decision": None,
        "execution_result": None,
        "verification_result": None,
        "cycle_count": 0,
        "status": "queued",
        "errors": [],
    }
    config = {"configurable": {"thread_id": thread_id}}
    async with _open_checkpointer() as checkpointer:
        graph = build_incident_graph(checkpointer=checkpointer)
        await graph.ainvoke(initial_state, config=config)


async def resume_incident_workflow(
    *,
    thread_id: str,
    decision: str,
    user_id: uuid.UUID | None,
    idempotency_key: str | None = None,
) -> None:
    config = {"configurable": {"thread_id": thread_id}}
    async with _open_checkpointer() as checkpointer:
        graph = build_incident_graph(checkpointer=checkpointer)
        await graph.ainvoke(
            Command(
                resume={
                    "decision": decision,
                    "user_id": str(user_id) if user_id else None,
                    "idempotency_key": idempotency_key,
                }
            ),
            config=config,
        )
