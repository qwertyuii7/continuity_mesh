import uuid
from datetime import UTC, datetime

from fastapi import status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import AppError
from app.models.incident import Incident
from app.models.recovery import Approval, Execution, RecoveryPlan
from app.models.service import Service, TelemetryEvent
from app.models.tenant import Environment
from app.policies.engine import (
    ALLOWED_ACTIONS,
    RetryPolicyPayload,
    compute_plan_hash,
    validate_recovery_policy,
)
from app.services.audit_service import record_audit_event


async def execute_simulator_plan(
    db: AsyncSession,
    *,
    organization_id: uuid.UUID,
    plan: RecoveryPlan,
    user_id: uuid.UUID | None,
    idempotency_key: str,
    variant: str = "full_recovery",
) -> Execution:
    # 1. Idempotency check
    existing = (
        await db.execute(
            select(Execution).where(
                Execution.organization_id == organization_id,
                Execution.idempotency_key == idempotency_key,
            )
        )
    ).scalar_one_or_none()
    if existing is not None:
        return existing

    # 2. Allowlist check
    if plan.action_key not in ALLOWED_ACTIONS:
        raise AppError(
            code="ACTION_NOT_ALLOWLISTED",
            message=f"Action '{plan.action_key}' is not allowlisted for simulator execution.",
            status_code=status.HTTP_403_FORBIDDEN,
        )

    # 3. Load target service & environment
    service = (
        await db.execute(
            select(Service).where(
                Service.id == plan.target_service_id,
                Service.organization_id == organization_id,
            )
        )
    ).scalar_one_or_none()
    if service is None:
        raise AppError(
            code="SERVICE_NOT_FOUND",
            message="Target service not found in organization.",
            status_code=status.HTTP_404_NOT_FOUND,
        )

    env = (
        await db.execute(
            select(Environment).where(
                Environment.id == service.environment_id,
                Environment.organization_id == organization_id,
            )
        )
    ).scalar_one_or_none()
    if env is None or not env.is_simulated:
        raise AppError(
            code="NON_SIMULATED_ENVIRONMENT_BLOCKED",
            message="Execution blocked: only simulated environments (is_simulated=true) are allowed.",
            status_code=status.HTTP_403_FORBIDDEN,
        )

    # 4. Verify plan hash hasn't changed & latest approval matches
    current_hash = compute_plan_hash(
        action_key=plan.action_key,
        target_service_key=service.service_key,
        environment_id=str(env.id),
        before_config=plan.before_config,
        after_config=plan.after_config,
        rollback_config=plan.rollback_config,
    )
    if current_hash != plan.plan_hash:
        raise AppError(
            code="PLAN_HASH_MISMATCH",
            message="Recovery plan content changed after hash computation; fresh approval required.",
            status_code=status.HTTP_409_CONFLICT,
        )

    latest_approval = (
        await db.execute(
            select(Approval)
            .where(
                Approval.organization_id == organization_id,
                Approval.recovery_plan_id == plan.id,
            )
            .order_by(Approval.created_at.desc())
            .limit(1)
        )
    ).scalar_one_or_none()
    if (
        latest_approval is None
        or latest_approval.decision != "approved"
        or latest_approval.approved_plan_hash != plan.plan_hash
    ):
        raise AppError(
            code="APPROVAL_REQUIRED",
            message="Valid human approval matching the current plan hash is required before execution.",
            status_code=status.HTTP_403_FORBIDDEN,
        )

    # 5. Re-run deterministic policy validation immediately before execution
    policy_ok, policy_checks = validate_recovery_policy(
        action_key=plan.action_key,
        target_service_key=service.service_key,
        is_simulated_env=env.is_simulated,
        after_config=plan.after_config,
        rollback_config=plan.rollback_config,
        risk_level=plan.risk_level,
    )
    if not policy_ok:
        plan.status = "policy_blocked"
        plan.policy_results = policy_checks
        await db.commit()
        raise AppError(
            code="PLAN_POLICY_BLOCKED",
            message="Policy re-validation failed immediately before execution.",
            status_code=status.HTTP_403_FORBIDDEN,
            details={"checks": policy_checks},
        )

    # 6. Validate action payload schema
    validated_cfg = RetryPolicyPayload.model_validate(plan.after_config)

    now = datetime.now(UTC)
    services = (
        (
            await db.execute(
                select(Service).where(
                    Service.organization_id == organization_id,
                    Service.environment_id == env.id,
                )
            )
        )
        .scalars()
        .all()
    )
    svc_map = {s.service_key: s for s in services}

    orders_db = svc_map["orders-db"]
    payments = svc_map["payments-adapter"]

    before_state = {
        "checkout-api": dict(service.metadata_json),
        "orders-db": dict(orders_db.metadata_json),
        "payments-adapter": dict(payments.metadata_json),
    }

    # Deterministic simulator metric update
    if variant == "partial_recovery":
        new_db_conn = 165
        new_latency = 1450
        new_timeout = 7.5
        new_retry_rate = 2.4
        service.health_status = "degraded"
        orders_db.health_status = "degraded"
        payments.health_status = "degraded"
    else:
        new_db_conn = 72
        new_latency = 320
        new_timeout = 2.0
        new_retry_rate = 1.1
        service.health_status = "healthy"
        orders_db.health_status = "healthy"
        payments.health_status = "healthy"

    service.metadata_json = {
        **service.metadata_json,
        "retry_strategy": validated_cfg.strategy,
        "retry_max_attempts": validated_cfg.max_attempts,
        "retry_base_delay_ms": validated_cfg.base_delay_ms,
        "checkout_p95_latency_ms": new_latency,
        "retry_attempts_per_request": new_retry_rate,
    }
    orders_db.metadata_json = {
        **orders_db.metadata_json,
        "db_active_connections": new_db_conn,
        "query_p95_ms": 24 if variant == "full_recovery" else 140,
    }
    payments.metadata_json = {
        **payments.metadata_json,
        "payment_timeout_rate_pct": new_timeout,
        "upstream_p95_ms": 210 if variant == "full_recovery" else 950,
    }

    after_state = {
        "checkout-api": dict(service.metadata_json),
        "orders-db": dict(orders_db.metadata_json),
        "payments-adapter": dict(payments.metadata_json),
    }

    # Emit new telemetry events so deterministic verification queries real persisted telemetry
    new_telemetry = [
        (
            orders_db.id,
            "db_active_connections",
            float(new_db_conn),
            "connections",
            f"orders-db connections updated to {new_db_conn}/200",
        ),
        (
            service.id,
            "checkout_p95_latency_ms",
            float(new_latency),
            "ms",
            f"checkout-api p95 latency updated to {new_latency} ms",
        ),
        (
            payments.id,
            "payment_timeout_rate_pct",
            float(new_timeout),
            "%",
            f"payments-adapter timeout rate updated to {new_timeout}%",
        ),
        (
            service.id,
            "retry_attempts_per_request",
            float(new_retry_rate),
            "x_baseline",
            f"checkout-api retry rate updated to {new_retry_rate}x",
        ),
    ]
    for svc_id, key, val, unit, summary in new_telemetry:
        db.add(
            TelemetryEvent(
                organization_id=organization_id,
                environment_id=env.id,
                service_id=svc_id,
                event_type="metric",
                severity="info" if variant == "full_recovery" else "warning",
                event_key=key,
                observed_at=now,
                numeric_value=val,
                unit=unit,
                summary=summary,
                payload={"metric": key, "value": val, "unit": unit, "simulated": True},
            )
        )

    execution = Execution(
        organization_id=organization_id,
        recovery_plan_id=plan.id,
        action_key=plan.action_key,
        status="succeeded",
        simulated=True,
        before_state=before_state,
        after_state=after_state,
        result={
            "applied_policy": validated_cfg.model_dump(),
            "variant": variant,
            "simulated_only": True,
        },
        started_at=now,
        finished_at=datetime.now(UTC),
        idempotency_key=idempotency_key,
    )
    db.add(execution)
    plan.status = "executed"

    await record_audit_event(
        db,
        organization_id=organization_id,
        actor_type="user" if user_id else "system",
        actor_id=user_id,
        actor_label="Alex Rivera" if user_id else "simulator_executor",
        event_type="recovery.executed",
        entity_type="recovery_plan",
        entity_id=plan.id,
        incident_id=plan.incident_id,
        summary=f"Executed {plan.action_key} in simulator for {plan.plan_key}",
        metadata={"plan_key": plan.plan_key, "action_key": plan.action_key, "simulated": True},
    )
    await db.flush()
    return execution


def verify_telemetry_deterministically(after_state: dict) -> dict:
    db_conn = after_state.get("orders-db", {}).get("db_active_connections", 999)
    latency = after_state.get("checkout-api", {}).get("checkout_p95_latency_ms", 9999)
    timeout_pct = after_state.get("payments-adapter", {}).get("payment_timeout_rate_pct", 100.0)
    retry_rate = after_state.get("checkout-api", {}).get("retry_attempts_per_request", 99.0)

    checks = [
        {
            "metric": "db_active_connections",
            "observed": db_conn,
            "threshold": "<= 120",
            "passed": db_conn <= 120,
        },
        {
            "metric": "checkout_p95_latency_ms",
            "observed": latency,
            "threshold": "<= 500",
            "passed": latency <= 500,
        },
        {
            "metric": "payment_timeout_rate_pct",
            "observed": timeout_pct,
            "threshold": "<= 3.0",
            "passed": timeout_pct <= 3.0,
        },
        {
            "metric": "retry_attempts_per_request",
            "observed": retry_rate,
            "threshold": "<= 1.5",
            "passed": retry_rate <= 1.5,
        },
    ]
    passed = all(c["passed"] for c in checks)
    return {
        "status": "passed" if passed else "failed",
        "checks": checks,
        "verified_at": datetime.now(UTC).isoformat(),
    }


async def reset_demo_environment(
    db: AsyncSession,
    *,
    organization_id: uuid.UUID,
    user_id: uuid.UUID,
) -> None:
    env = (
        await db.execute(
            select(Environment).where(
                Environment.organization_id == organization_id,
                Environment.is_simulated.is_(True),
            )
        )
    ).scalar_one_or_none()
    if env is None:
        return

    services = (
        (
            await db.execute(
                select(Service).where(
                    Service.organization_id == organization_id,
                    Service.environment_id == env.id,
                )
            )
        )
        .scalars()
        .all()
    )
    for svc in services:
        svc.health_status = "healthy"
        if svc.service_key == "checkout-api":
            svc.metadata_json = {
                "deployment_version": "v2.4.0",
                "retry_strategy": "exponential",
                "retry_max_attempts": 3,
                "retry_base_delay_ms": 1000,
                "checkout_p95_latency_ms": 240,
                "retry_attempts_per_request": 1.0,
            }
        elif svc.service_key == "orders-db":
            svc.metadata_json = {
                "max_connections": 200,
                "db_active_connections": 58,
                "query_p95_ms": 18,
            }
        elif svc.service_key == "payments-adapter":
            svc.metadata_json = {
                "payment_timeout_rate_pct": 1.2,
                "upstream_p95_ms": 180,
            }
        elif svc.service_key == "notification-worker":
            svc.metadata_json = {
                "queue_depth": 4,
                "worker_error_rate_pct": 0.1,
            }

    open_incidents = (
        (
            await db.execute(
                select(Incident).where(
                    Incident.organization_id == organization_id,
                    Incident.status != "closed",
                )
            )
        )
        .scalars()
        .all()
    )
    for inc in open_incidents:
        inc.status = "closed"

    await record_audit_event(
        db,
        organization_id=organization_id,
        actor_type="user",
        actor_id=user_id,
        actor_label="Alex Rivera",
        event_type="simulator.reset",
        entity_type="environment",
        entity_id=env.id,
        summary="Reset simulated environment to healthy baseline",
        metadata={"environment": env.slug},
    )
    await db.commit()
