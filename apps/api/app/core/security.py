import uuid
from dataclasses import dataclass
from typing import Literal

from fastapi import status
from itsdangerous import BadSignature, SignatureExpired, URLSafeTimedSerializer

from app.core.config import get_settings
from app.core.errors import AppError

RoleType = Literal["owner", "admin", "operator", "viewer"]

ROLE_PERMISSIONS: dict[str, set[str]] = {
    "owner": {
        "incidents:read",
        "incidents:write",
        "investigations:run",
        "approvals:decide",
        "executions:run",
        "simulator:replay",
        "simulator:reset",
        "settings:manage",
    },
    "admin": {
        "incidents:read",
        "incidents:write",
        "investigations:run",
        "approvals:decide",
        "executions:run",
        "simulator:replay",
        "simulator:reset",
        "settings:manage",
    },
    "operator": {
        "incidents:read",
        "incidents:write",
        "investigations:run",
        "approvals:decide",
        "executions:run",
        "simulator:replay",
    },
    "viewer": {
        "incidents:read",
    },
}


@dataclass(frozen=True)
class SessionPayload:
    user_id: uuid.UUID
    organization_id: uuid.UUID
    role: str


def _get_serializer() -> URLSafeTimedSerializer:
    settings = get_settings()
    return URLSafeTimedSerializer(settings.secret_key, salt="cm-session-v1")


def create_session_token(user_id: uuid.UUID, organization_id: uuid.UUID, role: str) -> str:
    serializer = _get_serializer()
    return serializer.dumps(
        {
            "user_id": str(user_id),
            "organization_id": str(organization_id),
            "role": role,
        }
    )


def verify_session_token(token: str, max_age: int = 86400 * 7) -> SessionPayload:
    serializer = _get_serializer()
    try:
        data = serializer.loads(token, max_age=max_age)
        return SessionPayload(
            user_id=uuid.UUID(data["user_id"]),
            organization_id=uuid.UUID(data["organization_id"]),
            role=str(data["role"]),
        )
    except (BadSignature, SignatureExpired, KeyError, ValueError) as exc:
        raise AppError(
            code="UNAUTHORIZED",
            message="Invalid or expired session.",
            status_code=status.HTTP_401_UNAUTHORIZED,
        ) from exc


def require_permission(role: str, permission: str) -> None:
    allowed = ROLE_PERMISSIONS.get(role, set())
    if permission not in allowed:
        raise AppError(
            code="FORBIDDEN",
            message=f"Role '{role}' does not have permission '{permission}'.",
            status_code=status.HTTP_403_FORBIDDEN,
            details={"role": role, "required_permission": permission},
        )
