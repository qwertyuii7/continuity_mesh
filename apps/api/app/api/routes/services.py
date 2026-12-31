from fastapi import APIRouter, Depends, status
from sqlalchemy import desc, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import CurrentContext, get_current_context, parse_uuid
from app.core.errors import AppError
from app.core.security import require_permission
from app.db.session import get_db
from app.models.service import Service, ServiceDependency, TelemetryEvent

router = APIRouter(prefix="/services", tags=["services"])


@router.get("")
async def list_services(
    ctx: CurrentContext = Depends(get_current_context),
    db: AsyncSession = Depends(get_db),
) -> dict:
    require_permission(ctx.role, "incidents:read")
    org_id = ctx.organization.id

    services = (
        (await db.execute(select(Service).where(Service.organization_id == org_id))).scalars().all()
    )
    deps = (
        (
            await db.execute(
                select(ServiceDependency).where(ServiceDependency.organization_id == org_id)
            )
        )
        .scalars()
        .all()
    )

    key_by_id = {s.id: s.service_key for s in services}
    deps_by_src: dict[str, list[str]] = {}
    for d in deps:
        src_key = key_by_id.get(d.source_service_id, "")
        dst_key = key_by_id.get(d.target_service_id, "")
        if src_key and dst_key:
            deps_by_src.setdefault(src_key, []).append(dst_key)

    return {
        "items": [
            {
                "id": str(s.id),
                "service_key": s.service_key,
                "display_name": s.display_name,
                "service_type": s.service_type,
                "health_status": s.health_status,
                "owner_name": s.owner_name,
                "metadata": s.metadata_json,
                "dependencies": deps_by_src.get(s.service_key, []),
                "updated_at": s.updated_at.isoformat(),
            }
            for s in services
        ]
    }


@router.get("/{service_id}")
async def get_service_detail(
    service_id: str,
    ctx: CurrentContext = Depends(get_current_context),
    db: AsyncSession = Depends(get_db),
) -> dict:
    require_permission(ctx.role, "incidents:read")
    svc_uuid = parse_uuid(service_id, "service_id")
    svc = (
        await db.execute(
            select(Service).where(
                Service.id == svc_uuid,
                Service.organization_id == ctx.organization.id,
            )
        )
    ).scalar_one_or_none()
    if svc is None:
        raise AppError(
            code="SERVICE_NOT_FOUND",
            message="Service not found.",
            status_code=status.HTTP_404_NOT_FOUND,
        )

    events = (
        (
            await db.execute(
                select(TelemetryEvent)
                .where(
                    TelemetryEvent.service_id == svc.id,
                    TelemetryEvent.organization_id == ctx.organization.id,
                )
                .order_by(desc(TelemetryEvent.observed_at))
                .limit(20)
            )
        )
        .scalars()
        .all()
    )

    return {
        "service": {
            "id": str(svc.id),
            "service_key": svc.service_key,
            "display_name": svc.display_name,
            "service_type": svc.service_type,
            "health_status": svc.health_status,
            "owner_name": svc.owner_name,
            "metadata": svc.metadata_json,
            "updated_at": svc.updated_at.isoformat(),
        },
        "events": [
            {
                "id": str(e.id),
                "event_type": e.event_type,
                "severity": e.severity,
                "event_key": e.event_key,
                "numeric_value": e.numeric_value,
                "unit": e.unit,
                "summary": e.summary,
                "observed_at": e.observed_at.isoformat(),
            }
            for e in events
        ],
    }
