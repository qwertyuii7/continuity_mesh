import uuid
from datetime import UTC, datetime, timedelta

from fastapi import status
from sqlalchemy import desc, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import AppError
from app.models.incident import Incident, IncidentEvidence, IncidentTelemetryLink
from app.models.service import Service, TelemetryEvent
from app.models.tenant import Environment
from app.services.audit_service import record_audit_event


async def _next_incident_key(db: AsyncSession, organization_id: uuid.UUID) -> str:
    stmt = (
        select(Incident.incident_key)
        .where(Incident.organization_id == organization_id)
        .order_by(desc(Incident.created_at))
    )
    keys = (await db.execute(stmt)).scalars().all()
    max_num = 41
    for key in keys:
        if key.startswith("INC-"):
            try:
                num = int(key.split("-", 1)[1])
                if num > max_num:
                    max_num = num
            except ValueError:
                pass
    return f"INC-{max_num + 1:04d}"


async def replay_canonical_scenario(
    db: AsyncSession,
    *,
    organization_id: uuid.UUID,
    user_id: uuid.UUID | None,
    variant: str = "full_recovery",
    idempotency_key: str | None = None,
) -> dict:
    if variant not in {"full_recovery", "partial_recovery"}:
        raise AppError(
            code="INVALID_VARIANT",
            message="Scenario variant must be 'full_recovery' or 'partial_recovery'.",
            status_code=status.HTTP_400_BAD_REQUEST,
        )

    if idempotency_key:
        existing_stmt = select(Incident).where(
            Incident.organization_id == organization_id,
        )
        existing_incidents = (await db.execute(existing_stmt)).scalars().all()
        for inc in existing_incidents:
            if inc.metadata_json.get("replay_idempotency_key") == idempotency_key:
                return {
                    "scenario_run_id": inc.metadata_json.get("scenario_run_id"),
                    "incident_id": str(inc.id),
                    "incident_key": inc.incident_key,
                    "status": "existing",
                }

    env = (
        await db.execute(
            select(Environment).where(
                Environment.organization_id == organization_id,
                Environment.is_simulated.is_(True),
            )
        )
    ).scalar_one_or_none()
    if env is None:
        raise AppError(
            code="SIMULATED_ENV_NOT_FOUND",
            message="No simulated environment found for this workspace.",
            status_code=status.HTTP_404_NOT_FOUND,
        )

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
    svc_by_key = {s.service_key: s for s in services}

    required_keys = {"checkout-api", "orders-db", "payments-adapter", "notification-worker"}
    if not required_keys.issubset(svc_by_key.keys()):
        raise AppError(
            code="SERVICES_NOT_SEEDED",
            message="Demo services are missing. Run seed_demo first.",
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        )

    scenario_run_id = uuid.uuid4()
    base_time = datetime.now(UTC) - timedelta(minutes=8)

    # Update simulated service states & metadata to reflect the incident
    checkout = svc_by_key["checkout-api"]
    checkout.health_status = "degraded"
    checkout.metadata_json = {
        **checkout.metadata_json,
        "deployment_version": "v2.4.1",
        "prior_version": "v2.4.0",
        "retry_strategy": "fixed",
        "retry_max_attempts": 8,
        "retry_base_delay_ms": 100,
        "checkout_p95_latency_ms": 4800,
        "retry_attempts_per_request": 5.2,
    }

    orders_db = svc_by_key["orders-db"]
    orders_db.health_status = "critical"
    orders_db.metadata_json = {
        **orders_db.metadata_json,
        "max_connections": 200,
        "db_active_connections": 198,
        "query_p95_ms": 410,
    }

    payments = svc_by_key["payments-adapter"]
    payments.health_status = "degraded"
    payments.metadata_json = {
        **payments.metadata_json,
        "payment_timeout_rate_pct": 18.0,
        "upstream_p95_ms": 2900,
    }

    # 7 causal timestamped telemetry events per SRS Section 6.4
    events_spec = [
        {
            "service": checkout,
            "offset_sec": 0,
            "event_type": "deployment",
            "severity": "info",
            "event_key": "deployment_version",
            "numeric_value": None,
            "unit": None,
            "summary": "Deployment v2.4.1 applied to checkout-api (prior: v2.4.0)",
            "payload": {
                "service_key": "checkout-api",
                "deployment_version": "v2.4.1",
                "prior_version": "v2.4.0",
                "changed_by": "ci-deploy-bot",
            },
        },
        {
            "service": checkout,
            "offset_sec": 25,
            "event_type": "config_change",
            "severity": "warning",
            "event_key": "retry_policy_config",
            "numeric_value": 8.0,
            "unit": "attempts",
            "summary": "Retry policy changed from exponential (3, 1000ms) to fixed (8, 100ms)",
            "payload": {
                "service_key": "checkout-api",
                "before": {"strategy": "exponential", "max_attempts": 3, "base_delay_ms": 1000},
                "after": {"strategy": "fixed", "max_attempts": 8, "base_delay_ms": 100},
            },
        },
        {
            "service": checkout,
            "offset_sec": 110,
            "event_type": "metric",
            "severity": "warning",
            "event_key": "retry_attempts_per_request",
            "numeric_value": 5.2,
            "unit": "x_baseline",
            "summary": "checkout-api retry attempts per request reached 5.2x baseline (1.0)",
            "payload": {
                "service_key": "checkout-api",
                "metric": "retry_attempts_per_request",
                "value": 5.2,
                "baseline": 1.0,
                "unit": "attempts/req",
            },
        },
        {
            "service": orders_db,
            "offset_sec": 185,
            "event_type": "metric",
            "severity": "critical",
            "event_key": "db_active_connections",
            "numeric_value": 198.0,
            "unit": "connections",
            "summary": "orders-db active connections reached 198/200 (99% saturation)",
            "payload": {
                "service_key": "orders-db",
                "metric": "db_active_connections",
                "value": 198,
                "limit": 200,
                "unit": "connections",
            },
        },
        {
            "service": checkout,
            "offset_sec": 240,
            "event_type": "metric",
            "severity": "critical",
            "event_key": "checkout_p95_latency_ms",
            "numeric_value": 4800.0,
            "unit": "ms",
            "summary": "checkout-api p95 latency spiked to 4,800 ms (baseline 250 ms)",
            "payload": {
                "service_key": "checkout-api",
                "metric": "checkout_p95_latency_ms",
                "value": 4800,
                "baseline": 250,
                "unit": "ms",
            },
        },
        {
            "service": payments,
            "offset_sec": 300,
            "event_type": "metric",
            "severity": "error",
            "event_key": "payment_timeout_rate_pct",
            "numeric_value": 18.0,
            "unit": "%",
            "summary": "payments-adapter timeout rate rose to 18.0% (baseline 1.5%)",
            "payload": {
                "service_key": "payments-adapter",
                "metric": "payment_timeout_rate_pct",
                "value": 18.0,
                "baseline": 1.5,
                "unit": "%",
            },
        },
        {
            "service": checkout,
            "offset_sec": 360,
            "event_type": "alert",
            "severity": "critical",
            "event_key": "checkout_degradation_alert",
            "numeric_value": 4800.0,
            "unit": "ms",
            "summary": "Alert: Checkout API p95 latency > 2,000 ms & Orders DB connections >= 95%",
            "payload": {
                "alert_name": "CheckoutLatencyAndDBSaturation",
                "affected_services": ["checkout-api", "orders-db", "payments-adapter"],
                "severity": "P1",
            },
        },
    ]

    created_events: list[TelemetryEvent] = []
    for spec in events_spec:
        ev = TelemetryEvent(
            organization_id=organization_id,
            environment_id=env.id,
            service_id=spec["service"].id,
            scenario_run_id=scenario_run_id,
            event_type=spec["event_type"],
            severity=spec["severity"],
            event_key=spec["event_key"],
            observed_at=base_time + timedelta(seconds=spec["offset_sec"]),
            numeric_value=spec["numeric_value"],
            unit=spec["unit"],
            summary=spec["summary"],
            payload=spec["payload"],
        )
        db.add(ev)
        created_events.append(ev)
    await db.flush()

    incident_key = await _next_incident_key(db, organization_id)
    incident = Incident(
        organization_id=organization_id,
        environment_id=env.id,
        incident_key=incident_key,
        title="Checkout API latency rising after retry-policy deployment",
        description=(
            "Checkout latency and payment timeouts increased shortly after retry-policy "
            "configuration changed in checkout-api (v2.4.1). Database connection usage on "
            "orders-db is near its configured limit (198/200)."
        ),
        severity="P1",
        status="open",
        source="simulator",
        started_at=base_time + timedelta(seconds=185),
        created_by_user_id=user_id,
        metadata_json={
            "scenario_run_id": str(scenario_run_id),
            "variant": variant,
            "replay_idempotency_key": idempotency_key,
            "related_deployment": "v2.4.1",
            "affected_service_keys": ["checkout-api", "orders-db", "payments-adapter"],
        },
    )
    db.add(incident)
    await db.flush()

    for idx, ev in enumerate(created_events, start=1):
        db.add(IncidentTelemetryLink(incident_id=incident.id, telemetry_event_id=ev.id))
        db.add(
            IncidentEvidence(
                organization_id=organization_id,
                incident_id=incident.id,
                telemetry_event_id=ev.id,
                evidence_key=f"EV-{idx:03d}",
                source_type=ev.event_type,
                service_id=ev.service_id,
                observed_at=ev.observed_at,
                title=ev.event_key.replace("_", " ").title(),
                summary=ev.summary,
                value=ev.payload,
                relevance="primary" if ev.severity in {"critical", "error"} else "supporting",
            )
        )

    await record_audit_event(
        db,
        organization_id=organization_id,
        actor_type="user" if user_id else "system",
        actor_id=user_id,
        actor_label="Alex Rivera" if user_id else "simulator",
        event_type="incident.replayed",
        entity_type="incident",
        entity_id=incident.id,
        incident_id=incident.id,
        summary=f"Replayed canonical scenario ({variant}) creating {incident_key}",
        metadata={
            "incident_key": incident_key,
            "scenario_run_id": str(scenario_run_id),
            "variant": variant,
            "telemetry_count": len(created_events),
        },
    )

    await db.commit()
    return {
        "scenario_run_id": str(scenario_run_id),
        "incident_id": str(incident.id),
        "incident_key": incident.incident_key,
        "status": "created",
    }
