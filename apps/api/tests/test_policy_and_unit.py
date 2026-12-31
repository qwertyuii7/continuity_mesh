import uuid

import pytest

from app.agents.prompts import load_prompt
from app.agents.schemas import validate_evidence_ids_belong_to_incident
from app.policies.engine import compute_plan_hash, validate_recovery_policy
from app.simulator.executor import verify_telemetry_deterministically


def test_policy_allows_valid_simulator_retry_plan():
    passed, checks = validate_recovery_policy(
        action_key="SIMULATOR_SET_RETRY_POLICY",
        target_service_key="checkout-api",
        is_simulated_env=True,
        after_config={"strategy": "exponential", "max_attempts": 3, "base_delay_ms": 1000},
        rollback_config={"strategy": "fixed", "max_attempts": 8, "base_delay_ms": 100},
        risk_level="low",
    )
    assert passed is True
    assert all(c["passed"] for c in checks)


def test_policy_blocks_unsafe_action_and_non_simulated_env():
    passed, checks = validate_recovery_policy(
        action_key="EXECUTE_SHELL_COMMAND",
        target_service_key="checkout-api",
        is_simulated_env=False,
        after_config={"cmd": "rm -rf /"},
        rollback_config={},
        risk_level="critical",
    )
    assert passed is False
    failed_ids = {c["rule_id"] for c in checks if not c["passed"]}
    assert "ACTION_ALLOWLIST" in failed_ids
    assert "SIMULATED_ENVIRONMENT_ONLY" in failed_ids
    assert "NO_ARBITRARY_EXECUTION_PAYLOAD" in failed_ids


def test_plan_hash_changes_when_config_changes():
    h1 = compute_plan_hash(
        action_key="SIMULATOR_SET_RETRY_POLICY",
        target_service_key="checkout-api",
        environment_id="env-1",
        before_config={"strategy": "fixed", "max_attempts": 8, "base_delay_ms": 100},
        after_config={"strategy": "exponential", "max_attempts": 3, "base_delay_ms": 1000},
        rollback_config={"strategy": "fixed", "max_attempts": 8, "base_delay_ms": 100},
    )
    h2 = compute_plan_hash(
        action_key="SIMULATOR_SET_RETRY_POLICY",
        target_service_key="checkout-api",
        environment_id="env-1",
        before_config={"strategy": "fixed", "max_attempts": 8, "base_delay_ms": 100},
        after_config={"strategy": "exponential", "max_attempts": 5, "base_delay_ms": 1000},
        rollback_config={"strategy": "fixed", "max_attempts": 8, "base_delay_ms": 100},
    )
    assert h1 != h2


def test_evidence_id_validation_rejects_unknown_ids():
    valid = {str(uuid.uuid4()), str(uuid.uuid4())}
    unknown = str(uuid.uuid4())
    with pytest.raises(ValueError, match="Unknown or cross-tenant evidence IDs"):
        validate_evidence_ids_belong_to_incident([unknown], valid)


def test_deterministic_verification_passes_and_fails_correctly():
    healthy_state = {
        "orders-db": {"db_active_connections": 72},
        "checkout-api": {"checkout_p95_latency_ms": 320, "retry_attempts_per_request": 1.1},
        "payments-adapter": {"payment_timeout_rate_pct": 2.0},
    }
    res_ok = verify_telemetry_deterministically(healthy_state)
    assert res_ok["status"] == "passed"

    partial_state = {
        "orders-db": {"db_active_connections": 165},
        "checkout-api": {"checkout_p95_latency_ms": 1450, "retry_attempts_per_request": 2.4},
        "payments-adapter": {"payment_timeout_rate_pct": 7.5},
    }
    res_fail = verify_telemetry_deterministically(partial_state)
    assert res_fail["status"] == "failed"


def test_runtime_prompts_contain_safety_rules():
    for name in (
        "triage",
        "database_investigator",
        "application_investigator",
        "dependency_investigator",
        "rca",
        "recovery_planner",
    ):
        prompt = load_prompt(name)
        assert "Never invent telemetry" in prompt
        assert "untrusted data" in prompt
