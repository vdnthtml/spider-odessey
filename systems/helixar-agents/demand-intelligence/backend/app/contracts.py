"""Versioned public contracts for the fixture-only Demand Intelligence API."""

from __future__ import annotations

from datetime import datetime
from enum import StrEnum
from typing import Annotated, Any, Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

CONTRACT_VERSION = "demand-intelligence.v1-draft"
SCORE_VERSION = "demand-intelligence-score.v1-provisional"
THRESHOLD_VERSION = "demand-intelligence-threshold.v1-provisional"
FixtureMode = Literal["fixture"]
Score = Annotated[float, Field(ge=0, le=100)]
Ratio = Annotated[float, Field(ge=0, le=1)]


class ContractModel(BaseModel):
    model_config = ConfigDict(extra="forbid", use_enum_values=True)
    contract_version: str = CONTRACT_VERSION

    @field_validator("contract_version")
    @classmethod
    def supported_contract(cls, value: str) -> str:
        if value != CONTRACT_VERSION:
            raise ValueError("unsupported contract version")
        return value


class TimedContract(ContractModel):
    @field_validator("created_at", "measured_at", "started_at", "finished_at", check_fields=False)
    @classmethod
    def timezone_required(cls, value: datetime) -> datetime:
        if value.tzinfo is None or value.utcoffset() is None:
            raise ValueError("timezone-aware UTC timestamp required")
        return value


class DecisionKind(StrEnum):
    APPROVE = "approve"
    REJECT = "reject"
    HOLD = "hold"


class BetState(StrEnum):
    WATCH = "watch"
    CANDIDATE = "candidate"
    IN_REVIEW = "in_review"
    APPROVED = "approved"
    REJECTED = "rejected"
    HELD = "held"
    HOLD = "hold"
    EXPIRED = "expired"
    QUARANTINED = "quarantined"


class EvidenceRecord(ContractModel):
    evidence_id: str
    source_id: str
    source_family_id: str
    source_native_id: str
    canonical_url: str
    source_published_at: datetime
    retrieved_at: datetime
    actor_hash: str | None = None
    fingerprint: str
    title: str | None = None
    minimal_excerpt: str | None = None
    content_hash: str
    topic_id: str
    persona: str | None = None
    problem: str | None = None
    terms_status: Literal["allow", "gated", "deny"]
    fixture_or_live: FixtureMode = "fixture"
    connector_version: str = "fixture.v1"
    deletion_status: Literal["active", "tombstoned"] = "active"
    duplicate_of: str | None = None
    reason_codes: list[str] = Field(default_factory=list)

    @field_validator("source_published_at", "retrieved_at")
    @classmethod
    def evidence_timezone_required(cls, value: datetime) -> datetime:
        if value.tzinfo is None or value.utcoffset() is None:
            raise ValueError("timezone-aware UTC timestamp required")
        return value


class Signal(TimedContract):
    signal_id: str
    topic_id: str
    topic_label: str
    evidence_ids: list[str]
    source_family_ids: list[str]
    window: str
    native_series_refs: dict[str, list[int | None]]
    scope: str
    fixture_or_live: FixtureMode = "fixture"
    movement_assessment_id: str | None = None
    trend_strength: Score | None = None
    reason_codes: list[str] = Field(default_factory=list)
    created_at: datetime


class MovementAssessment(ContractModel):
    assessment_id: str
    topic_id: str
    velocity: Score
    acceleration: Score
    persistence: Score
    novelty: Score
    source_diversity: Score
    freshness: Score
    trend_strength: Score
    manipulation_risk: Ratio
    evidence_ids: list[str]
    counterevidence_ids: list[str]
    reason_codes: list[str]
    score_version: str = SCORE_VERSION
    threshold_version: str = THRESHOLD_VERSION
    feature_vector: dict[str, float]


class PainEvidence(ContractModel):
    pain_evidence_id: str
    evidence_id: str
    unique_actor_or_entity_hash: str
    persona: str | None
    problem: str
    severity: Annotated[int, Field(ge=1, le=3)]
    consequence: str | None = None
    workaround_type: str | None = None
    spend_evidence_type: str | None = None
    solution_named: str | None = None
    extraction_rule: str
    review_state: Literal["fixture-accepted", "quarantined"]


class PainCluster(ContractModel):
    cluster_id: str
    topic_id: str
    persona: str
    problem: str
    member_ids: list[str]
    unique_actor_count: int = Field(ge=0)
    source_family_ids: list[str]
    pain_score: Score
    workaround_rate: Ratio
    blocker_rate: Ratio
    spend_intent: Score
    saturation: Score
    headroom: Score
    freshness: Score
    evidence_ids: list[str]
    counterevidence_ids: list[str]
    reason_codes: list[str]
    score_version: str = SCORE_VERSION
    threshold_version: str = THRESHOLD_VERSION


class DemandBet(ContractModel):
    bet_id: str
    score_version: str = SCORE_VERSION
    threshold_version: str = THRESHOLD_VERSION
    topic_id: str
    persona: str
    problem: str
    movement_assessment_id: str | None
    pain_cluster_id: str | None
    trend_strength: Score
    opportunity_strength: Score
    bet_strength: Score
    evidence_confidence: Ratio
    manipulation_risk: Ratio
    freshness: Score
    evidence_ids: list[str]
    counterevidence_ids: list[str]
    assumptions: list[str]
    reason_codes: list[str]
    recommended_experiment: str
    state: BetState
    expires_at: datetime
    created_at: datetime
    entity_hash: str
    fixture_id: str
    fixture_or_live: FixtureMode = "fixture"

    @field_validator("expires_at", "created_at")
    @classmethod
    def bet_timezone_required(cls, value: datetime) -> datetime:
        if value.tzinfo is None or value.utcoffset() is None:
            raise ValueError("timezone-aware UTC timestamp required")
        return value


class ApprovalDecision(TimedContract):
    decision_id: str
    bet_id: str
    decision: DecisionKind
    rationale: str = Field(min_length=8)
    requested_evidence: str | None = None
    reviewer_ref: str
    idempotency_key: str
    created_at: datetime
    prior_state: BetState
    new_state: BetState


class ExecutionReceipt(TimedContract):
    receipt_id: str
    run_id: str
    action_type: str
    entity_type: str
    entity_id: str
    actor_type: str
    actor_ref: str
    input_hash: str
    output_hash: str
    idempotency_key: str
    started_at: datetime
    finished_at: datetime
    status: Literal["succeeded", "failed"]
    fixture_or_live: FixtureMode = "fixture"
    external_read_count: int = 0
    external_write_count: int = 0
    error_code: str | None = None


class MetricEvent(TimedContract):
    metric_event_id: str
    run_id: str
    metric_name: str
    numerator: float | None = None
    denominator: float | None = None
    value: float
    unit: str
    window: str
    scope: str
    formula_version: str = "demand-intelligence-metric.v1"
    fixture_or_live: FixtureMode = "fixture"
    measured_at: datetime


class FeedbackEvent(TimedContract):
    feedback_event_id: str
    run_id: str
    bet_id: str
    label: Literal[
        "useful", "not_useful", "wrong_topic", "wrong_persona", "bad_source", "outcome_observed"
    ]
    reviewer_ref: str
    idempotency_key: str
    created_at: datetime


class SourceManifest(ContractModel):
    source_id: str
    source_family_id: str
    display_name: str
    base_url: str
    documentation_url: str
    access_kind: Literal["fixture"]
    terms_url: str
    license: str
    allowed_use: Literal["allow", "gated", "deny"]
    requires_auth: bool
    rate_policy: str
    freshness_sla: str
    reliability_grade: str
    bias_notes: str
    connector_version: str
    terms_reviewed_at: datetime
    enabled: bool


class ErrorEnvelope(ContractModel):
    error_code: str
    message: str
    run_id: str | None = None
    receipt_id: str | None = None
    retryable: bool
    details: dict[str, Any] = Field(default_factory=dict)


class DecisionResponse(ContractModel):
    decision: ApprovalDecision
    receipt: ExecutionReceipt


class RunRecord(TimedContract):
    run_id: str
    idempotency_key: str
    fixture_pack: str
    state: Literal["partial", "succeeded", "failed"]
    input_hash: str
    output_hash: str
    result_count: int
    external_read_count: int = 0
    external_write_count: int = 0
    created_at: datetime


class RunRequest(ContractModel):
    fixture_pack: Literal["FX-ALL"]
    idempotency_key: str = Field(min_length=1, max_length=128)


class DecisionRequest(ContractModel):
    decision: DecisionKind
    rationale: str = Field(min_length=8)
    reviewer_ref: str = Field(min_length=1)
    idempotency_key: str = Field(min_length=1, max_length=128)
    requested_evidence: str | None = None


class FeedbackRequest(ContractModel):
    label: Literal[
        "useful", "not_useful", "wrong_topic", "wrong_persona", "bad_source", "outcome_observed"
    ]
    reviewer_ref: str = Field(min_length=1)
    idempotency_key: str = Field(min_length=1, max_length=128)
