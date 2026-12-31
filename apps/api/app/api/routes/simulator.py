from fastapi import APIRouter, Depends
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import CurrentContext, get_current_context
from app.core.security import require_permission
from app.db.session import get_db
from app.simulator.executor import reset_demo_environment
from app.simulator.scenario import replay_canonical_scenario

router = APIRouter(prefix="/simulator", tags=["simulator"])


class ReplayRequest(BaseModel):
    variant: str = "full_recovery"
    idempotency_key: str | None = None


class ResetRequest(BaseModel):
    confirm: bool = False


@router.post("/replay")
async def replay_scenario(
    body: ReplayRequest,
    ctx: CurrentContext = Depends(get_current_context),
    db: AsyncSession = Depends(get_db),
) -> dict:
    require_permission(ctx.role, "simulator:replay")
    return await replay_canonical_scenario(
        db,
        organization_id=ctx.organization.id,
        user_id=ctx.user.id,
        variant=body.variant,
        idempotency_key=body.idempotency_key,
    )


@router.post("/reset")
async def reset_simulator(
    body: ResetRequest,
    ctx: CurrentContext = Depends(get_current_context),
    db: AsyncSession = Depends(get_db),
) -> dict:
    require_permission(ctx.role, "simulator:reset")
    if not body.confirm:
        return {
            "status": "cancelled",
            "message": "Confirmation required to reset demo environment.",
        }
    await reset_demo_environment(
        db,
        organization_id=ctx.organization.id,
        user_id=ctx.user.id,
    )
    return {"status": "reset_completed"}
