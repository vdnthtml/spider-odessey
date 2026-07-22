from __future__ import annotations

import hashlib
import json
from datetime import UTC, datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

SCHEMA_VERSION: Literal["content_distribution.v0.fixture"] = "content_distribution.v0.fixture"


def now() -> str:
    return datetime.now(UTC).isoformat()


def stable_hash(value: object) -> str:
    return hashlib.sha256(
        json.dumps(value, sort_keys=True, separators=(",", ":"), default=str).encode()
    ).hexdigest()


class StrictModel(BaseModel):
    model_config = ConfigDict(extra="forbid")


class ScopeRef(StrictModel):
    tenant_id: str
    brand_id: str
    persona_id: str
    strategic_track_id: str
    strategic_thesis_ref: str

    @classmethod
    def fixture(cls, persona_id: str = "persona_fixture_founder") -> ScopeRef:
        return cls(
            tenant_id="tenant_fixture_helixar_lab",
            brand_id="brand_fixture_helixar",
            persona_id=persona_id,
            strategic_track_id="track_fixture_demand_authority",
            strategic_thesis_ref="thesis_fixture_v1",
        )


class ActionCounters(StrictModel):
    network_request_count: Literal[0] = 0
    external_write_count: Literal[0] = 0
    post_count: Literal[0] = 0
    schedule_count: Literal[0] = 0
    send_count: Literal[0] = 0


class SourceEvidence(StrictModel):
    schema_version: Literal["content_distribution.v0.fixture"] = SCHEMA_VERSION
    evidence_id: str
    scope: ScopeRef
    source_kind: str
    uri_or_path: str
    title: str
    publisher: str
    captured_at: str
    checksum_sha256: str = Field(pattern=r"^[a-f0-9]{64}$")
    evidence_grade: Literal["A", "B", "C", "D"]
    classification: str
    freshness: dict
    rights_basis: str
    sensitivity: str
    short_fact_summary: str
    verification_status: str

    @classmethod
    def fixture(cls, scope: ScopeRef) -> SourceEvidence:
        return cls(
            evidence_id="evidence_fixture_1",
            scope=scope,
            source_kind="official_doc",
            uri_or_path="https://source.invalid/evidence-1",
            title="Synthetic capability reference",
            publisher="Fixture Standards Lab",
            captured_at="2026-07-12T00:00:00Z",
            checksum_sha256="a" * 64,
            evidence_grade="A",
            classification="observed",
            freshness={"status": "fresh", "rationale": "Captured for fixture"},
            rights_basis="public_reference",
            sensitivity="public",
            short_fact_summary="A bounded synthetic fact.",
            verification_status="accepted",
        )


class Claim(StrictModel):
    claim_id: str
    scope: ScopeRef
    text: str
    claim_type: str = "fact"
    materiality: str = "material"
    evidence_ids: list[str]
    status: str = "supported"
    qualifiers: list[str] = []
    risk_flags: list[str] = []
    reviewer_reason_codes: list[str] = []


class DemandAuthorityBrief(StrictModel):
    schema_version: Literal["content_distribution.v0.fixture"] = SCHEMA_VERSION
    brief_id: str
    scope: ScopeRef
    approval_ref: str
    approval_hash: str
    target_audience: str
    painful_job: str
    desired_reader_decision: str
    desired_action: str
    primary_asset_type: str
    permitted_channels: list[str]
    claims_to_examine: list[str]
    prohibited_claims: list[str]
    required_entities: list[str]
    source_evidence_ids: list[str]
    success_metric_names: list[str]
    status: Literal["approved"] = "approved"
    approved_at: str


class ContentBrief(StrictModel):
    schema_version: Literal["content_distribution.v0.fixture"] = SCHEMA_VERSION
    content_brief_id: str
    scope: ScopeRef
    demand_authority_brief_id: str
    target_reader: str
    reader_job: str
    thesis: str
    required_entities: list[str]
    information_gain_hypotheses: list[str]
    voice_profile_ref: str
    voice_profile_version: str
    approved_ctas: list[str]
    prohibited_claims: list[str]
    state: str
    content_hash: str


class LongFormDraft(StrictModel):
    schema_version: Literal["content_distribution.v0.fixture"] = SCHEMA_VERSION
    draft_id: str
    scope: ScopeRef
    content_brief_id: str
    revision: int
    title: str
    body_markdown: str
    excerpt: str
    citation_evidence_ids: list[str]
    information_gain_score: int
    rubric_scores: dict[str, int]
    unresolved_reason_codes: list[str]
    source_asset_state: str
    content_hash: str
    created_at: str


class ChannelDerivative(StrictModel):
    schema_version: Literal["content_distribution.v0.fixture"] = SCHEMA_VERSION
    derivative_id: str
    scope: ScopeRef
    approved_source_draft_id: str
    approved_source_hash: str
    platform: str
    format: str
    payload: dict
    preserved_claim_ids: list[str]
    omitted_claim_ids: list[str] = []
    added_claim_ids: list[str] = []
    voice_profile_ref: str
    voice_profile_version: str
    platform_capability_profile_id: str
    constraint_results: list[dict] = []
    state: str
    content_hash: str


class ApprovalDecision(StrictModel):
    schema_version: Literal["content_distribution.v0.fixture"] = SCHEMA_VERSION
    approval_id: str
    scope: ScopeRef
    subject_type: str
    subject_id: str
    subject_hash: str
    decision: Literal["approve", "reject", "request_revision"]
    reason_codes: list[str] = []
    human_approver_ref: str = "human_fixture_editor"
    decided_at: str
    allowed_action: Literal["internal_approval", "manual_export"] = "internal_approval"


class PublishPreview(StrictModel):
    schema_version: Literal["content_distribution.v0.fixture"] = SCHEMA_VERSION
    preview_id: str
    scope: ScopeRef
    derivative_id: str
    derivative_hash: str
    platform: str
    rendered_preview_ref: str
    redacted_hypothetical_payload: dict
    constraint_results: list[dict]
    external_action: Literal["disabled"] = "disabled"
    network_allowed: Literal[False] = False
    expires_at: str


class PerformanceEvent(StrictModel):
    schema_version: Literal["content_distribution.v0.fixture"] = SCHEMA_VERSION
    performance_event_id: str
    scope: ScopeRef
    derivative_id: str
    published_content_hash: str
    external_receipt_ref: str
    platform: str
    metric_name: str
    metric_value: float
    metric_unit: str
    metric_definition_version: str
    window_start: str
    window_end: str
    source: str
    traffic_context: str
    attribution_confidence: str
    verified: bool


class LessonCandidate(StrictModel):
    schema_version: Literal["content_distribution.v0.fixture"] = SCHEMA_VERSION
    lesson_candidate_id: str
    scope: ScopeRef
    evidence_event_ids: list[str]
    proposed_rule: str
    applicable_platforms: list[str]
    confidence: float
    status: Literal["proposed"] = "proposed"
    review_at: str
