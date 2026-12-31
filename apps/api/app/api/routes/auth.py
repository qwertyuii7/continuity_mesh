from fastapi import APIRouter, Depends, Response, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import CurrentContext, get_current_context
from app.core.config import get_settings
from app.core.errors import AppError
from app.core.security import create_session_token
from app.db.session import get_db
from app.integrations.confidential import PlannedConfidentialProvider
from app.models.tenant import Environment, Membership, Organization, User
from app.seed_demo import DEMO_ORG_SLUG, DEMO_USER_EMAIL, ensure_demo_seed

router = APIRouter(tags=["auth"])


@router.post("/auth/demo-session")
async def create_demo_session(response: Response, db: AsyncSession = Depends(get_db)) -> dict:
    settings = get_settings()
    if not settings.demo_mode:
        raise AppError(
            code="DEMO_DISABLED",
            message="Demo mode is disabled.",
            status_code=status.HTTP_403_FORBIDDEN,
        )

    await ensure_demo_seed(db)

    row = (
        await db.execute(
            select(User, Organization, Membership)
            .join(Membership, Membership.user_id == User.id)
            .join(Organization, Organization.id == Membership.organization_id)
            .where(User.email == DEMO_USER_EMAIL, Organization.slug == DEMO_ORG_SLUG)
        )
    ).first()
    if row is None:
        raise AppError(
            code="DEMO_SEED_MISSING",
            message="Demo user or organization not seeded.",
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        )

    user, org, membership = row
    token = create_session_token(user.id, org.id, membership.role)
    response.set_cookie(
        key=settings.session_cookie_name,
        value=token,
        httponly=True,
        secure=settings.session_cookie_secure,
        samesite="none" if settings.session_cookie_secure else "lax",
        max_age=86400 * 7,
        path="/",
    )
    return {
        "user": {
            "id": str(user.id),
            "email": user.email,
            "display_name": user.display_name,
            "is_demo": user.is_demo,
            "role": membership.role,
        },
        "organization": {
            "id": str(org.id),
            "name": org.name,
            "slug": org.slug,
        },
        "token": token,
    }


@router.post("/auth/logout")
async def logout(response: Response) -> dict:
    settings = get_settings()
    response.delete_cookie(key=settings.session_cookie_name, path="/")
    return {"status": "logged_out"}


@router.get("/auth/me")
async def get_me(ctx: CurrentContext = Depends(get_current_context)) -> dict:
    return {
        "user": {
            "id": str(ctx.user.id),
            "email": ctx.user.email,
            "display_name": ctx.user.display_name,
            "is_demo": ctx.user.is_demo,
            "role": ctx.role,
        },
        "organization": {
            "id": str(ctx.organization.id),
            "name": ctx.organization.name,
            "slug": ctx.organization.slug,
        },
    }


@router.get("/workspace")
async def get_workspace(
    ctx: CurrentContext = Depends(get_current_context),
    db: AsyncSession = Depends(get_db),
) -> dict:
    envs = (
        (
            await db.execute(
                select(Environment).where(Environment.organization_id == ctx.organization.id)
            )
        )
        .scalars()
        .all()
    )
    return {
        "organization": {
            "id": str(ctx.organization.id),
            "name": ctx.organization.name,
            "slug": ctx.organization.slug,
        },
        "environments": [
            {
                "id": str(e.id),
                "name": e.name,
                "slug": e.slug,
                "kind": e.kind,
                "is_simulated": e.is_simulated,
            }
            for e in envs
        ],
    }


@router.get("/settings")
async def get_workspace_settings(
    ctx: CurrentContext = Depends(get_current_context),
    db: AsyncSession = Depends(get_db),
) -> dict:
    settings = get_settings()
    envs = (
        (
            await db.execute(
                select(Environment).where(Environment.organization_id == ctx.organization.id)
            )
        )
        .scalars()
        .all()
    )
    attestation = await PlannedConfidentialProvider().get_attestation()
    return {
        "workspace": {
            "name": ctx.organization.name,
            "slug": ctx.organization.slug,
            "demo_mode": settings.demo_mode,
        },
        "environments": [
            {
                "id": str(e.id),
                "name": e.name,
                "slug": e.slug,
                "kind": e.kind,
                "is_simulated": e.is_simulated,
            }
            for e in envs
        ],
        "llm": {
            "mode": "gemini" if settings.is_gemini_configured else "demo_reasoning",
            "label": "Gemini Connected" if settings.is_gemini_configured else "DEMO REASONING MODE",
            "model": settings.gemini_model
            if settings.is_gemini_configured
            else "demo-reasoning-v1",
            "api_key_configured": settings.is_gemini_configured,
        },
        "integrations": [
            {"name": "Prometheus / OpenTelemetry", "status": "Not connected", "mode": "Demo data"},
            {"name": "PagerDuty / Alertmanager", "status": "Not connected", "mode": "Demo data"},
            {"name": "GitHub Deployments", "status": "Not connected", "mode": "Demo data"},
            {
                "name": "Cloud Provider (AWS/GCP)",
                "status": "Not connected",
                "mode": "Simulator only",
            },
        ],
        "confidential_compute": {
            "status": attestation.status,
            "label": "CONFIDENTIAL COMPUTE — PLANNED",
            "verified": attestation.verified,
            "notes": attestation.notes,
        },
    }
