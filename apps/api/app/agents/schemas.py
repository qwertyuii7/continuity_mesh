from typing import Literal

from pydantic import BaseModel, Field


class TriageOutput(BaseModel):
    incident_summary: str
    observed_symptoms: list[str]
    affected_service_ids: list[str]
    investigation_tasks: list[Literal["database", "application", "dependencies"]]
    missing_context: list[str] = Field(default_factory=list)
    urgency_reason: str


class FindingItem(BaseModel):
    title: str
    summary: str
    severity: Literal["info", "warning", "critical"]
    evidence_ids: list[str] = Field(min_length=1)
    observed_values: dict[str, str | float | int] = Field(default_factory=dict)
    interpretation: str


class InvestigatorOutput(BaseModel):
    status: Literal["completed", "insufficient_evidence"]
    summary: str
    findings: list[FindingItem]
    missing_evidence: list[str] = Field(default_factory=list)
    follow_up_questions: list[str] = Field(default_factory=list)


class HypothesisItem(BaseModel):
    rank: int = Field(ge=1)
    title: str
    explanation: str
    support_level: Literal["high", "medium", "low"]
    evidence_ids: list[str] = Field(min_length=1)
    contradictory_evidence_ids: list[str] = Field(default_factory=list)
    missing_evidence: list[str] = Field(default_factory=list)
    alternatives: list[str] = Field(default_factory=list)


class RCAOutput(BaseModel):
    status: Literal["completed", "insufficient_evidence"]
    incident_summary: str
    event_sequence: list[str]
    hypotheses: list[HypothesisItem]
    recommended_next_investigation: list[str] = Field(default_factory=list)


class VerificationRuleSpec(BaseModel):
    metric: str
    operator: Literal["<=", "<", ">=", ">", "=="]
    threshold: float
    unit: str


class RecoveryPlanOutput(BaseModel):
    status: Literal["proposed", "no_safe_plan"]
    title: str
    summary: str
    action_key: Literal["SIMULATOR_SET_RETRY_POLICY"]
    target_service_key: str
    before_config: dict[str, str | int | float]
    after_config: dict[str, str | int | float]
    expected_outcome: list[str]
    risks: list[str]
    rollback_config: dict[str, str | int | float]
    verification_rules: list[VerificationRuleSpec]
    evidence_ids: list[str] = Field(min_length=1)
    assumptions: list[str] = Field(default_factory=list)


def validate_evidence_ids_belong_to_incident(
    cited_ids: list[str], valid_evidence_ids: set[str]
) -> list[str]:
    """Ensure every cited evidence ID exists on the current incident/organization."""
    unknown = [eid for eid in cited_ids if eid not in valid_evidence_ids]
    if unknown:
        raise ValueError(f"Unknown or cross-tenant evidence IDs referenced: {unknown}")
    return cited_ids
