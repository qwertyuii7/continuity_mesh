import uuid
from typing import Any

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.incident import Incident, IncidentEvidence, IncidentTelemetryLink
from app.models.service import Service, ServiceDependency, TelemetryEvent


async def get_incident_context(
    db: AsyncSession, organization_id: uuid.UUID, incident_id: uuid.UUID
) -> dict[str, Any]:
    incident = (
        await db.execute(
            select(Incident).where(
                Incident.id == incident_id,
                Incident.organization_id == organization_id,
            )
        )
    ).scalar_one_or_none()
    if incident is None:
        raise ValueError("Incident not found in organization scope")

    services = (
        (
            await db.execute(
                select(Service).where(
                    Service.organization_id == organization_id,
                    Service.environment_id == incident.environment_id,
                )
            )
        )
        .scalars()
        .all()
    )

    return {
        "incident_id": str(incident.id),
        "incident_key": incident.incident_key,
        "title": incident.title,
        "description": incident.description,
        "severity": incident.severity,
        "status": incident.status,
        "environment_id": str(incident.environment_id),
        "services": [
            {
                "id": str(s.id),
                "service_key": s.service_key,
                "display_name": s.display_name,
                "service_type": s.service_type,
                "health_status": s.health_status,
                "metadata": s.metadata_json,
            }
            for s in services
        ],
    }


async def list_related_telemetry(
    db: AsyncSession,
    organization_id: uuid.UUID,
    incident_id: uuid.UUID,
    event_types: list[str] | None = None,
) -> list[dict[str, Any]]:
    stmt = (
        select(TelemetryEvent, IncidentEvidence.id, IncidentEvidence.evidence_key)
        .join(
            IncidentTelemetryLink,
            IncidentTelemetryLink.telemetry_event_id == TelemetryEvent.id,
        )
        .outerjoin(
            IncidentEvidence,
            (IncidentEvidence.telemetry_event_id == TelemetryEvent.id)
            & (IncidentEvidence.incident_id == incident_id),
        )
        .where(
            IncidentTelemetryLink.incident_id == incident_id,
            TelemetryEvent.organization_id == organization_id,
        )
        .order_by(TelemetryEvent.observed_at.asc())
    )
    if event_types:
        stmt = stmt.where(TelemetryEvent.event_type.in_(event_types))

    rows = (await db.execute(stmt)).all()
    results = []
    for ev, evidence_id, evidence_key in rows:
        results.append(
            {
                "telemetry_event_id": str(ev.id),
                "evidence_id": str(evidence_id) if evidence_id else None,
                "evidence_key": evidence_key,
                "service_id": str(ev.service_id) if ev.service_id else None,
                "event_type": ev.event_type,
                "severity": ev.severity,
                "event_key": ev.event_key,
                "observed_at": ev.observed_at.isoformat(),
                "numeric_value": ev.numeric_value,
                "unit": ev.unit,
                "summary": ev.summary,
                "payload": ev.payload,
            }
        )
    return results


async def get_service_dependencies(
    db: AsyncSession, organization_id: uuid.UUID, environment_id: uuid.UUID
) -> list[dict[str, Any]]:
    deps = (
        (
            await db.execute(
                select(ServiceDependency).where(
                    ServiceDependency.organization_id == organization_id,
                    ServiceDependency.environment_id == environment_id,
                )
            )
        )
        .scalars()
        .all()
    )
    return [
        {
            "source_service_id": str(d.source_service_id),
            "target_service_id": str(d.target_service_id),
            "relationship": d.relationship,
        }
        for d in deps
    ]
