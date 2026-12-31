import uuid
from dataclasses import dataclass

from fastapi import Cookie, Depends, Header, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import get_settings
from app.core.errors import AppError
from app.core.security import verify_session_token
from app.db.session import get_db
from app.models.tenant import Membership, Organization, User


@dataclass(frozen=True)
class CurrentContext:
    user: User
    organization: Organization
    role: str


async def get_current_context(
    db: AsyncSession = Depends(get_db),
    cm_session: str | None = Cookie(default=None),
    authorization: str | None = Header(default=None),
) -> CurrentContext:
    settings = get_settings()
    token = cm_session
    if not token and authorization and authorization.lower().startswith("bearer "):
        token = authorization.split(" ", 1)[1].strip()

    if not token:
        raise AppError(
            code="UNAUTHORIZED",
            message="Authentication required.",
            status_code=status.HTTP_401_UNAUTHORIZED,
        )

    payload = verify_session_token(token)
    row = (
        await db.execute(
            select(User, Organization, Membership)
            .join(Membership, Membership.user_id == User.id)
            .join(Organization, Organization.id == Membership.organization_id)
            .where(
                User.id == payload.user_id,
                Organization.id == payload.organization_id,
            )
        )
    ).first()

    if row is None:
        raise AppError(
            code="UNAUTHORIZED",
            message="Session membership not found.",
            status_code=status.HTTP_401_UNAUTHORIZED,
        )

    user, org, membership = row
    _ = settings
    return CurrentContext(user=user, organization=org, role=membership.role)


def parse_uuid(value: str, field_name: str = "id") -> uuid.UUID:
    try:
        return uuid.UUID(value)
    except ValueError as exc:
        raise AppError(
            code="INVALID_UUID",
            message=f"Invalid UUID for {field_name}.",
            status_code=status.HTTP_400_BAD_REQUEST,
        ) from exc
