from contextlib import asynccontextmanager
import uuid

from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware

from app.api.routes import (
    audit,
    auth,
    incidents,
    overview,
    recovery,
    services,
    simulator,
    workflows,
)
from app.core.config import get_settings
from app.core.errors import AppError, app_error_handler, http_exception_handler
from app.db.base import Base
from app.db.session import AsyncSessionLocal, engine
from app.seed_demo import ensure_demo_seed

settings = get_settings()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    if settings.demo_mode:
        async with AsyncSessionLocal() as db:
            await ensure_demo_seed(db)
    yield


app = FastAPI(
    title=settings.app_name,
    version="0.1.0",
    openapi_url=f"{settings.api_v1_prefix}/openapi.json",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.middleware("http")
async def request_id_middleware(request: Request, call_next):
    request.state.request_id = request.headers.get("X-Request-ID") or str(uuid.uuid4())
    response = await call_next(request)
    response.headers["X-Request-ID"] = request.state.request_id
    return response


app.add_exception_handler(AppError, app_error_handler)
app.add_exception_handler(HTTPException, http_exception_handler)


@app.get(f"{settings.api_v1_prefix}/health")
async def health() -> dict:
    return {
        "status": "ok",
        "service": settings.app_name,
        "env": settings.app_env,
        "demo_mode": settings.demo_mode,
        "llm_mode": "gemini" if settings.is_gemini_configured else "demo_reasoning",
    }


app.include_router(auth.router, prefix=settings.api_v1_prefix)
app.include_router(overview.router, prefix=settings.api_v1_prefix)
app.include_router(simulator.router, prefix=settings.api_v1_prefix)
app.include_router(incidents.router, prefix=settings.api_v1_prefix)
app.include_router(workflows.router, prefix=settings.api_v1_prefix)
app.include_router(services.router, prefix=settings.api_v1_prefix)
app.include_router(recovery.router, prefix=settings.api_v1_prefix)
app.include_router(audit.router, prefix=settings.api_v1_prefix)
