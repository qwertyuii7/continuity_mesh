import uuid
from contextlib import asynccontextmanager

import pytest
from httpx import ASGITransport, AsyncClient
from sqlalchemy import select

from app.core.security import create_session_token
from app.db.base import Base
from app.db.session import AsyncSessionLocal, engine
from app.main import app
from app.models.recovery import AuditEvent, Execution, RecoveryPlan
from app.models.tenant import Environment, Membership, Organization, User
from app.models.workflow import AgentRun
from app.seed_demo import ensure_demo_seed


@pytest.fixture(autouse=True)
async def setup_db():
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.drop_all)
        await conn.run_sync(Base.metadata.create_all)
    async with AsyncSessionLocal() as db:
        await ensure_demo_seed(db)
    yield


@asynccontextmanager
async def _demo_client():
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        res = await client.post("/api/v1/auth/demo-session")
        assert res.status_code == 200
        yield client


@pytest.mark.asyncio
async def test_full_primary_demo_lifecycle():
    async with _demo_client() as client:
        # 1. Replay canonical incident
        replay = await client.post(
            "/api/v1/simulator/replay",
            json={"variant": "full_recovery", "idempotency_key": "test-replay-1"},
        )
        assert replay.status_code == 200
        inc_id = replay.json()["incident_id"]

        # Idempotent replay returns existing incident
        replay_dup = await client.post(
            "/api/v1/simulator/replay",
            json={"variant": "full_recovery", "idempotency_key": "test-replay-1"},
        )
        assert replay_dup.json()["incident_id"] == inc_id
        assert replay_dup.json()["status"] == "existing"

        # 2. Start investigation (runs LangGraph synchronously via BackgroundTasks in ASGITransport)
        inv = await client.post(f"/api/v1/incidents/{inc_id}/investigations")
        assert inv.status_code == 200

        detail = await client.get(f"/api/v1/incidents/{inc_id}")
        assert detail.status_code == 200
        body = detail.json()
        assert body["incident"]["status"] == "awaiting_approval"
        assert len(body["agents"]) >= 5
        assert len(body["hypotheses"]) >= 1
        assert len(body["recovery_plans"]) == 1
        plan = body["recovery_plans"][0]
        assert plan["status"] == "awaiting_approval"

        # 3. Approve plan with matching hash
        approve = await client.post(
            f"/api/v1/recovery-plans/{plan['id']}/approve",
            json={"comment": "Looks safe", "plan_hash": plan["plan_hash"]},
        )
        assert approve.status_code == 200

        # 4. Execute in simulator -> verifies & resolves incident
        execute = await client.post(
            f"/api/v1/recovery-plans/{plan['id']}/execute",
            json={"idempotency_key": "exec-test-1"},
        )
        assert execute.status_code == 200
        assert execute.json()["status"] == "verified"

        detail_after = await client.get(f"/api/v1/incidents/{inc_id}")
        assert detail_after.json()["incident"]["status"] == "resolved"
        # Verify LangGraph resumed from checkpoint rather than re-running triage/planning
        assert len(detail_after.json()["agents"]) == 7
        assert len(detail_after.json()["recovery_plans"]) == 1

        # Duplicate execution with same idempotency_key must not create a second Execution
        exec_dup = await client.post(
            f"/api/v1/recovery-plans/{plan['id']}/execute",
            json={"idempotency_key": "exec-test-1"},
        )
        assert exec_dup.status_code == 200
        async with AsyncSessionLocal() as db:
            execs = (
                await db.execute(
                    select(Execution).where(Execution.recovery_plan_id == uuid.UUID(plan["id"]))
                )
            ).scalars().all()
            assert len(execs) == 1

        # 5. Audit hash chain is valid
        chain = await client.get("/api/v1/audit/verify-chain")
        assert chain.status_code == 200
        assert chain.json()["valid"] is True
        assert chain.json()["checked_count"] >= 4


@pytest.mark.asyncio
async def test_negative_rejected_plan_never_executes():
    async with _demo_client() as client:
        replay = await client.post(
            "/api/v1/simulator/replay",
            json={"variant": "full_recovery", "idempotency_key": "test-reject-1"},
        )
        inc_id = replay.json()["incident_id"]
        await client.post(f"/api/v1/incidents/{inc_id}/investigations")

        detail = await client.get(f"/api/v1/incidents/{inc_id}")
        plan = detail.json()["recovery_plans"][0]

        rej = await client.post(
            f"/api/v1/recovery-plans/{plan['id']}/reject",
            json={"comment": "Too risky", "plan_hash": plan["plan_hash"]},
        )
        assert rej.status_code == 200

        exec_res = await client.post(
            f"/api/v1/recovery-plans/{plan['id']}/execute",
            json={"idempotency_key": "exec-rejected-1"},
        )
        assert exec_res.status_code == 403
        assert exec_res.json()["error"]["code"] == "APPROVAL_REQUIRED"

        async with AsyncSessionLocal() as db:
            execs = (
                (
                    await db.execute(
                        select(Execution).where(Execution.recovery_plan_id == uuid.UUID(plan["id"]))
                    )
                )
                .scalars()
                .all()
            )
            assert len(execs) == 0


@pytest.mark.asyncio
async def test_negative_changed_plan_hash_invalidates_approval():
    async with _demo_client() as client:
        replay = await client.post(
            "/api/v1/simulator/replay",
            json={"variant": "full_recovery", "idempotency_key": "test-hash-1"},
        )
        inc_id = replay.json()["incident_id"]
        await client.post(f"/api/v1/incidents/{inc_id}/investigations")
        detail = await client.get(f"/api/v1/incidents/{inc_id}")
        plan = detail.json()["recovery_plans"][0]

        # Approve with valid hash
        approve = await client.post(
            f"/api/v1/recovery-plans/{plan['id']}/approve",
            json={"comment": "Approved", "plan_hash": plan["plan_hash"]},
        )
        assert approve.status_code == 200

        # Mutate plan after_config in DB without updating approval
        async with AsyncSessionLocal() as db:
            db_plan = (
                await db.execute(
                    select(RecoveryPlan).where(RecoveryPlan.id == uuid.UUID(plan["id"]))
                )
            ).scalar_one()
            db_plan.after_config = {
                "strategy": "exponential",
                "max_attempts": 5,
                "base_delay_ms": 500,
            }
            await db.commit()

        exec_res = await client.post(
            f"/api/v1/recovery-plans/{plan['id']}/execute",
            json={"idempotency_key": "exec-tampered-1"},
        )
        assert exec_res.status_code == 409
        assert exec_res.json()["error"]["code"] == "PLAN_HASH_MISMATCH"


@pytest.mark.asyncio
async def test_negative_non_simulated_environment_is_blocked():
    async with _demo_client() as client:
        replay = await client.post(
            "/api/v1/simulator/replay",
            json={"variant": "full_recovery", "idempotency_key": "test-nonsim-1"},
        )
        inc_id = replay.json()["incident_id"]
        await client.post(f"/api/v1/incidents/{inc_id}/investigations")
        detail = await client.get(f"/api/v1/incidents/{inc_id}")
        plan = detail.json()["recovery_plans"][0]

        await client.post(
            f"/api/v1/recovery-plans/{plan['id']}/approve",
            json={"comment": "Approved", "plan_hash": plan["plan_hash"]},
        )

        # Flip environment is_simulated to False
        async with AsyncSessionLocal() as db:
            env = (await db.execute(select(Environment))).scalar_one()
            env.is_simulated = False
            await db.commit()

        exec_res = await client.post(
            f"/api/v1/recovery-plans/{plan['id']}/execute",
            json={"idempotency_key": "exec-nonsim-1"},
        )
        assert exec_res.status_code == 403
        assert exec_res.json()["error"]["code"] == "NON_SIMULATED_ENVIRONMENT_BLOCKED"


@pytest.mark.asyncio
async def test_negative_cross_organization_access_fails():
    async with _demo_client() as client:
        replay = await client.post(
            "/api/v1/simulator/replay",
            json={"variant": "full_recovery", "idempotency_key": "test-tenant-1"},
        )
        inc_id = replay.json()["incident_id"]

    # Create a second organization & user
    async with AsyncSessionLocal() as db:
        org2 = Organization(name="Other Corp", slug="other-corp")
        user2 = User(email="other@other.demo", display_name="Other User", is_demo=True)
        db.add_all([org2, user2])
        await db.flush()
        db.add(Membership(organization_id=org2.id, user_id=user2.id, role="owner"))
        await db.commit()
        token2 = create_session_token(user2.id, org2.id, "owner")

    async with AsyncClient(
        transport=ASGITransport(app=app),
        base_url="http://test",
        headers={"Authorization": f"Bearer {token2}"},
    ) as client2:
        res = await client2.get(f"/api/v1/incidents/{inc_id}")
        assert res.status_code == 404


@pytest.mark.asyncio
async def test_audit_chain_detects_tampering():
    async with _demo_client() as client:
        await client.post(
            "/api/v1/simulator/replay",
            json={"variant": "full_recovery", "idempotency_key": "test-tamper-1"},
        )
        ok_chain = await client.get("/api/v1/audit/verify-chain")
        assert ok_chain.status_code == 200
        assert ok_chain.json()["valid"] is True

        # Tamper with an audit event summary in DB
        async with AsyncSessionLocal() as db:
            ev = (
                await db.execute(select(AuditEvent).order_by(AuditEvent.created_at.asc()).limit(1))
            ).scalar_one()
            tampered_id = str(ev.id)
            ev.summary = "TAMPERED SUMMARY"
            await db.commit()

        bad_chain = await client.get("/api/v1/audit/verify-chain")
        assert bad_chain.status_code == 200
        assert bad_chain.json()["valid"] is False
        assert bad_chain.json()["broken_event_id"] == tampered_id


@pytest.mark.asyncio
async def test_partial_recovery_triggers_bounded_reinvestigation():
    async with _demo_client() as client:
        replay = await client.post(
            "/api/v1/simulator/replay",
            json={"variant": "partial_recovery", "idempotency_key": "test-partial-1"},
        )
        inc_id = replay.json()["incident_id"]
        await client.post(f"/api/v1/incidents/{inc_id}/investigations")

        detail = await client.get(f"/api/v1/incidents/{inc_id}")
        plan = detail.json()["recovery_plans"][0]

        await client.post(
            f"/api/v1/recovery-plans/{plan['id']}/approve",
            json={"comment": "Approve partial test", "plan_hash": plan["plan_hash"]},
        )
        await client.post(
            f"/api/v1/recovery-plans/{plan['id']}/execute",
            json={"idempotency_key": "exec-partial-1"},
        )

        # Should not be marked resolved since partial_recovery metrics fail thresholds
        detail_after = await client.get(f"/api/v1/incidents/{inc_id}")
        assert detail_after.json()["incident"]["status"] != "resolved"
        async with AsyncSessionLocal() as db:
            runs = (
                await db.execute(
                    select(AgentRun).where(AgentRun.incident_id == uuid.UUID(inc_id))
                )
            ).scalars().all()
            # Re-investigation ran a second cycle
            assert len(runs) > 7
