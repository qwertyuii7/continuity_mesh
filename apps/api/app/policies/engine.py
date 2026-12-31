import hashlib
import json
from typing import Any

from pydantic import BaseModel, Field, ValidationError

ALLOWED_ACTIONS: frozenset[str] = frozenset({"SIMULATOR_SET_RETRY_POLICY"})
ALLOWED_STRATEGIES: frozenset[str] = frozenset({"exponential", "fixed", "linear"})
FORBIDDEN_PATTERNS: tuple[str, ...] = (
    "rm -rf",
    "DROP TABLE",
    "DELETE FROM",
    "INSERT INTO",
    "UPDATE ",
    "http://",
    "https://",
    "subprocess",
    "os.system",
    "eval(",
    "exec(",
    ";",
)


class RetryPolicyPayload(BaseModel):
    strategy: str = Field(pattern="^(exponential|fixed|linear)$")
    max_attempts: int = Field(ge=1, le=5)
    base_delay_ms: int = Field(ge=100, le=10000)


def compute_plan_hash(
    *,
    action_key: str,
    target_service_key: str,
    environment_id: str,
    before_config: dict[str, Any],
    after_config: dict[str, Any],
    rollback_config: dict[str, Any],
) -> str:
    canonical = {
        "action_key": action_key,
        "target_service_key": target_service_key,
        "environment_id": environment_id,
        "before_config": before_config,
        "after_config": after_config,
        "rollback_config": rollback_config,
    }
    raw = json.dumps(canonical, sort_keys=True, separators=(",", ":")).encode("utf-8")
    return hashlib.sha256(raw).hexdigest()


def _contains_forbidden_payload(value: Any) -> str | None:
    serialized = json.dumps(value, sort_keys=True)
    lowered = serialized.lower()
    for pat in FORBIDDEN_PATTERNS:
        if pat.lower() in lowered:
            return pat
    return None


def validate_recovery_policy(
    *,
    action_key: str,
    target_service_key: str,
    is_simulated_env: bool,
    after_config: dict[str, Any],
    rollback_config: dict[str, Any],
    risk_level: str,
) -> tuple[bool, list[dict[str, Any]]]:
    checks: list[dict[str, Any]] = []

    # 1. Action allowlist
    action_ok = action_key in ALLOWED_ACTIONS
    checks.append(
        {
            "rule_id": "ACTION_ALLOWLIST",
            "name": "Allowlisted simulator action",
            "passed": action_ok,
            "severity": "blocker" if not action_ok else "info",
            "message": (
                f"Action '{action_key}' is in the MVP simulator allowlist."
                if action_ok
                else f"Action '{action_key}' is blocked; only {sorted(ALLOWED_ACTIONS)} are allowed."
            ),
        }
    )

    # 2. Simulated environment check
    checks.append(
        {
            "rule_id": "SIMULATED_ENVIRONMENT_ONLY",
            "name": "Target environment is simulated",
            "passed": is_simulated_env,
            "severity": "blocker" if not is_simulated_env else "info",
            "message": (
                "Target environment is marked simulated (is_simulated=true)."
                if is_simulated_env
                else "Blocked: non-simulated or production environment targets are prohibited."
            ),
        }
    )

    # 3. Forbidden payload / injection check
    bad_pattern = _contains_forbidden_payload(after_config) or _contains_forbidden_payload(
        rollback_config
    )
    safe_payload = bad_pattern is None
    checks.append(
        {
            "rule_id": "NO_ARBITRARY_EXECUTION_PAYLOAD",
            "name": "No shell, SQL, URL, or script payloads",
            "passed": safe_payload,
            "severity": "blocker" if not safe_payload else "info",
            "message": (
                "Configuration payload contains only structured policy fields."
                if safe_payload
                else f"Blocked: forbidden token '{bad_pattern}' detected in configuration payload."
            ),
        }
    )

    # 4. Schema validation for SIMULATOR_SET_RETRY_POLICY
    schema_ok = False
    schema_msg = "Action schema not applicable."
    if action_key == "SIMULATOR_SET_RETRY_POLICY":
        try:
            RetryPolicyPayload.model_validate(after_config)
            schema_ok = True
            schema_msg = (
                "After-config matches RetryPolicyPayload schema (1-5 attempts, 100-10000ms)."
            )
        except ValidationError as exc:
            schema_msg = f"Invalid retry policy parameters: {exc.errors()[0]['msg']}"
    checks.append(
        {
            "rule_id": "SCHEMA_VALIDATION",
            "name": "Action parameter schema",
            "passed": schema_ok,
            "severity": "blocker" if not schema_ok else "info",
            "message": schema_msg,
        }
    )

    # 5. Rollback availability
    has_rollback = bool(rollback_config) and "strategy" in rollback_config
    checks.append(
        {
            "rule_id": "ROLLBACK_DEFINED",
            "name": "Rollback configuration present",
            "passed": has_rollback,
            "severity": "blocker" if not has_rollback else "info",
            "message": (
                "Rollback configuration is defined and reversible."
                if has_rollback
                else "Blocked: rollback configuration is required."
            ),
        }
    )

    # 6. Target service ownership
    service_ok = target_service_key == "checkout-api"
    checks.append(
        {
            "rule_id": "TARGET_SERVICE_SUPPORTED",
            "name": "Target service supports retry policy",
            "passed": service_ok,
            "severity": "blocker" if not service_ok else "info",
            "message": (
                f"Service '{target_service_key}' supports retry policy configuration."
                if service_ok
                else f"Service '{target_service_key}' does not support SIMULATOR_SET_RETRY_POLICY."
            ),
        }
    )

    # 7. Risk level check
    risk_ok = risk_level in {"low", "medium"}
    checks.append(
        {
            "rule_id": "RISK_BOUNDARY",
            "name": "Risk level within automated proposal bounds",
            "passed": risk_ok,
            "severity": "warning" if not risk_ok else "info",
            "message": (
                f"Risk level '{risk_level}' is acceptable with human approval."
                if risk_ok
                else f"High/critical risk '{risk_level}' requires extra review."
            ),
        }
    )

    all_passed = all(c["passed"] for c in checks)
    return all_passed, checks
