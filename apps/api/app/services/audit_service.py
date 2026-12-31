import hashlib
import json
import uuid
from typing import Any

from sqlalchemy import desc, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.recovery import AuditEvent


def compute_audit_hash(
    *,
    organization_id: uuid.UUID,
    actor_type: str,
    actor_label: str,
    event_type: str,
    entity_type: str,
    entity_id: uuid.UUID | None,
    summary: str,
    previous_hash: str | None,
) -> str:
    payload = {
        "organization_id": str(organization_id),
        "actor_type": actor_type,
        "actor_label": actor_label,
        "event_type": event_type,
        "entity_type": entity_type,
        "entity_id": str(entity_id) if entity_id else None,
        "summary": summary,
        "previous_hash": previous_hash or "GENESIS",
    }
    encoded = json.dumps(payload, sort_keys=True, separators=(",", ":")).encode("utf-8")
    return hashlib.sha256(encoded).hexdigest()


async def record_audit_event(
    db: AsyncSession,
    *,
    organization_id: uuid.UUID,
    actor_type: str,
    actor_label: str,
    event_type: str,
    entity_type: str,
    summary: str,
    actor_id: uuid.UUID | None = None,
    entity_id: uuid.UUID | None = None,
    incident_id: uuid.UUID | None = None,
    metadata: dict[str, Any] | None = None,
) -> AuditEvent:
    last_stmt = (
        select(AuditEvent)
        .where(AuditEvent.organization_id == organization_id)
        .order_by(desc(AuditEvent.created_at), desc(AuditEvent.id))
        .limit(1)
    )
    last_event = (await db.execute(last_stmt)).scalar_one_or_none()
    previous_hash = last_event.event_hash if last_event else None

    event_hash = compute_audit_hash(
        organization_id=organization_id,
        actor_type=actor_type,
        actor_label=actor_label,
        event_type=event_type,
        entity_type=entity_type,
        entity_id=entity_id,
        summary=summary,
        previous_hash=previous_hash,
    )

    event = AuditEvent(
        organization_id=organization_id,
        actor_type=actor_type,
        actor_id=actor_id,
        actor_label=actor_label,
        event_type=event_type,
        entity_type=entity_type,
        entity_id=entity_id,
        incident_id=incident_id,
        summary=summary,
        metadata_json=metadata or {},
        previous_hash=previous_hash,
        event_hash=event_hash,
    )
    db.add(event)
    await db.flush()
    return event


async def verify_audit_chain(db: AsyncSession, organization_id: uuid.UUID) -> dict[str, Any]:
    stmt = (
        select(AuditEvent)
        .where(AuditEvent.organization_id == organization_id)
        .order_by(AuditEvent.created_at.asc(), AuditEvent.id.asc())
    )
    events = (await db.execute(stmt)).scalars().all()
    prev_hash: str | None = None
    for idx, ev in enumerate(events):
        if ev.previous_hash != prev_hash:
            return {
                "valid": False,
                "checked_count": idx + 1,
                "broken_event_id": str(ev.id),
                "reason": "previous_hash mismatch",
            }
        expected = compute_audit_hash(
            organization_id=ev.organization_id,
            actor_type=ev.actor_type,
            actor_label=ev.actor_label,
            event_type=ev.event_type,
            entity_type=ev.entity_type,
            entity_id=ev.entity_id,
            summary=ev.summary,
            previous_hash=ev.previous_hash,
        )
        if ev.event_hash != expected:
            return {
                "valid": False,
                "checked_count": idx + 1,
                "broken_event_id": str(ev.id),
                "reason": "event_hash mismatch",
            }
        prev_hash = ev.event_hash

    return {
        "valid": True,
        "checked_count": len(events),
        "broken_event_id": None,
        "reason": None,
    }
