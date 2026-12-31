from fastapi import APIRouter, Depends, Query
from sqlalchemy import desc, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import CurrentContext, get_current_context, parse_uuid
from app.core.security import require_permission
from app.db.session import get_db
from app.models.recovery import AuditEvent
from app.services.audit_service import verify_audit_chain

router = APIRouter(prefix="/audit", tags=["audit"])


@router.get("")
async def list_audit_events(
    incident_id: str | None = Query(default=None),
    event_type: str | None = Query(default=None),
    actor_type: str | None = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=50, ge=1, le=200),
    ctx: CurrentContext = Depends(get_current_context),
    db: AsyncSession = Depends(get_db),
) -> dict:
    require_permission(ctx.role, "incidents:read")
    stmt = (
        select(AuditEvent)
        .where(AuditEvent.organization_id == ctx.organization.id)
        .order_by(desc(AuditEvent.created_at))
    )
    if incident_id:
        stmt = stmt.where(AuditEvent.incident_id == parse_uuid(incident_id, "incident_id"))
    if event_type and event_type != "all":
        stmt = stmt.where(AuditEvent.event_type == event_type)
    if actor_type and actor_type != "all":
        stmt = stmt.where(AuditEvent.actor_type == actor_type)

    rows = (await db.execute(stmt)).scalars().all()
    total = len(rows)
    start = (page - 1) * page_size
    items = rows[start : start + page_size]

    return {
        "items": [
            {
                "id": str(a.id),
                "actor_type": a.actor_type,
                "actor_label": a.actor_label,
                "event_type": a.event_type,
                "entity_type": a.entity_type,
                "entity_id": str(a.entity_id) if a.entity_id else None,
                "incident_id": str(a.incident_id) if a.incident_id else None,
                "summary": a.summary,
                "metadata": a.metadata_json,
                "previous_hash": a.previous_hash,
                "event_hash": a.event_hash,
                "created_at": a.created_at.isoformat(),
            }
            for a in items
        ],
        "page": page,
        "page_size": page_size,
        "total": total,
    }


@router.get("/verify-chain")
async def verify_chain(
    ctx: CurrentContext = Depends(get_current_context),
    db: AsyncSession = Depends(get_db),
) -> dict:
    require_permission(ctx.role, "incidents:read")
    return await verify_audit_chain(db, ctx.organization.id)
