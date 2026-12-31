from dataclasses import dataclass
from typing import Any, Protocol


@dataclass(frozen=True)
class AttestationReport:
    status: str  # "planned" in MVP; never fabricated as "attested"
    platform: str
    workload_measurement: str | None
    verified: bool
    notes: str


@dataclass(frozen=True)
class ConfidentialAnalysisRequest:
    organization_id: str
    incident_id: str
    sanitized_payload: dict[str, Any]


@dataclass(frozen=True)
class ConfidentialAnalysisResult:
    summary: str
    evidence_ids: list[str]
    disclosure_checked: bool


class ConfidentialAnalysisProvider(Protocol):
    """Future boundary for TEE-backed confidential incident analysis."""

    async def get_attestation(self) -> AttestationReport: ...

    async def analyze(self, request: ConfidentialAnalysisRequest) -> ConfidentialAnalysisResult: ...


class PlannedConfidentialProvider:
    """Stub boundary indicating confidential compute is planned, not active."""

    async def get_attestation(self) -> AttestationReport:
        return AttestationReport(
            status="planned",
            platform="confidential_compute_planned",
            workload_measurement=None,
            verified=False,
            notes=(
                "Confidential compute / remote attestation is planned for a future release. "
                "MVP runs in standard local/demo mode."
            ),
        )

    async def analyze(self, request: ConfidentialAnalysisRequest) -> ConfidentialAnalysisResult:
        raise NotImplementedError("TEE confidential analysis is not enabled in MVP v0.1.")
