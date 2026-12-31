import asyncio
import uuid
from datetime import UTC, datetime

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.session import AsyncSessionLocal
from app.models.service import Service, ServiceDependency, TelemetryEvent
from app.models.tenant import Environment, Membership, Organization, User
from app.services.audit_service import record_audit_event

DEMO_ORG_SLUG = "acme-ops"
DEMO_ENV_SLUG = "storefront-platform"
DEMO_USER_EMAIL = "alex.rivera@acme-ops.demo"


async def ensure_demo_seed(db: AsyncSession) -> dict[str, uuid.UUID]:
    org = (
        await db.execute(select(Organization).where(Organization.slug == DEMO_ORG_SLUG))
    ).scalar_one_or_none()

    if org is None:
        org = Organization(name="Acme Cloud Services", slug=DEMO_ORG_SLUG)
        db.add(org)
        await db.flush()

    user = (
        await db.execute(select(User).where(User.email == DEMO_USER_EMAIL))
    ).scalar_one_or_none()

    if user is None:
        user = User(
            email=DEMO_USER_EMAIL,
            display_name="Alex Rivera",
            is_demo=True,
        )
        db.add(user)
        await db.flush()

    membership = (
        await db.execute(
            select(Membership).where(
                Membership.organization_id == org.id,
                Membership.user_id == user.id,
            )
        )
    ).scalar_one_or_none()

    if membership is None:
        membership = Membership(
            organization_id=org.id,
            user_id=user.id,
            role="owner",
        )
        db.add(membership)
        await db.flush()

    env = (
        await db.execute(
            select(Environment).where(
                Environment.organization_id == org.id,
                Environment.slug == DEMO_ENV_SLUG,
            )
        )
    ).scalar_one_or_none()

    if env is None:
        env = Environment(
            organization_id=org.id,
            name="Storefront Platform",
            slug=DEMO_ENV_SLUG,
            kind="simulated",
            is_simulated=True,
        )
        db.add(env)
        await db.flush()

    services_spec = [
        {
            "service_key": "checkout-api",
            "display_name": "Checkout API",
            "service_type": "api",
            "health_status": "healthy",
            "owner_name": "checkout-team",
            "metadata": {
                "deployment_version": "v2.4.0",
                "retry_strategy": "exponential",
                "retry_max_attempts": 3,
                "retry_base_delay_ms": 1000,
                "checkout_p95_latency_ms": 240,
                "retry_attempts_per_request": 1.0,
            },
        },
        {
            "service_key": "orders-db",
            "display_name": "Orders Database",
            "service_type": "database",
            "health_status": "healthy",
            "owner_name": "data-platform",
            "metadata": {
                "max_connections": 200,
                "db_active_connections": 58,
                "query_p95_ms": 18,
            },
        },
        {
            "service_key": "payments-adapter",
            "display_name": "Payment Adapter",
            "service_type": "external_api",
            "health_status": "healthy",
            "owner_name": "payments-team",
            "metadata": {
                "payment_timeout_rate_pct": 1.2,
                "upstream_p95_ms": 180,
            },
        },
        {
            "service_key": "notification-worker",
            "display_name": "Notification Worker",
            "service_type": "worker",
            "health_status": "healthy",
            "owner_name": "platform-team",
            "metadata": {
                "queue_depth": 4,
                "worker_error_rate_pct": 0.1,
            },
        },
    ]

    service_map: dict[str, Service] = {}
    created_services = False
    for spec in services_spec:
        svc = (
            await db.execute(
                select(Service).where(
                    Service.organization_id == org.id,
                    Service.environment_id == env.id,
                    Service.service_key == spec["service_key"],
                )
            )
        ).scalar_one_or_none()
        if svc is None:
            svc = Service(
                organization_id=org.id,
                environment_id=env.id,
                service_key=spec["service_key"],
                display_name=spec["display_name"],
                service_type=spec["service_type"],
                health_status=spec["health_status"],
                owner_name=spec["owner_name"],
                metadata_json=spec["metadata"],
            )
            db.add(svc)
            await db.flush()
            created_services = True
        service_map[spec["service_key"]] = svc

    deps_spec = [
        ("checkout-api", "orders-db", "reads_writes"),
        ("checkout-api", "payments-adapter", "calls"),
        ("notification-worker", "orders-db", "reads"),
    ]
    for src_key, dst_key, rel in deps_spec:
        src = service_map[src_key]
        dst = service_map[dst_key]
        existing_dep = (
            await db.execute(
                select(ServiceDependency).where(
                    ServiceDependency.source_service_id == src.id,
                    ServiceDependency.target_service_id == dst.id,
                    ServiceDependency.relationship == rel,
                )
            )
        ).scalar_one_or_none()
        if existing_dep is None:
            db.add(
                ServiceDependency(
                    organization_id=org.id,
                    environment_id=env.id,
                    source_service_id=src.id,
                    target_service_id=dst.id,
                    relationship=rel,
                )
            )

    if created_services:
        now = datetime.now(UTC)
        baseline_metrics = [
            (
                "checkout-api",
                "checkout_p95_latency_ms",
                240.0,
                "ms",
                "Baseline checkout p95 latency",
            ),
            ("orders-db", "db_active_connections", 58.0, "connections", "Baseline DB connections"),
            (
                "payments-adapter",
                "payment_timeout_rate_pct",
                1.2,
                "%",
                "Baseline payment timeout rate",
            ),
            (
                "notification-worker",
                "queue_depth",
                4.0,
                "jobs",
                "Baseline notification queue depth",
            ),
        ]
        for svc_key, key, val, unit, summary in baseline_metrics:
            db.add(
                TelemetryEvent(
                    organization_id=org.id,
                    environment_id=env.id,
                    service_id=service_map[svc_key].id,
                    event_type="metric",
                    severity="info",
                    event_key=key,
                    observed_at=now,
                    numeric_value=val,
                    unit=unit,
                    summary=summary,
                    payload={"service_key": svc_key, "metric": key, "value": val, "unit": unit},
                )
            )
        await record_audit_event(
            db,
            organization_id=org.id,
            actor_type="system",
            actor_label="seed_demo",
            event_type="workspace.seeded",
            entity_type="organization",
            entity_id=org.id,
            summary="Seeded Acme Cloud Services demo workspace (simulated environment)",
            metadata={"environment": DEMO_ENV_SLUG, "services": list(service_map.keys())},
        )

    await db.commit()
    return {
        "organization_id": org.id,
        "user_id": user.id,
        "environment_id": env.id,
    }


async def main() -> None:
    async with AsyncSessionLocal() as db:
        ids = await ensure_demo_seed(db)
        print(f"Seeded demo workspace: {ids}")


if __name__ == "__main__":
    asyncio.run(main())
