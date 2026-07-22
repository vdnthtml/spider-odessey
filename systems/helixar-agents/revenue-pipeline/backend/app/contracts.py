from __future__ import annotations

from datetime import datetime
from decimal import Decimal
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator


class StrictModel(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)


class SourceRef(StrictModel):
    connector_id: str
    adapter_name: str
    adapter_version: str
    source_object_type: str
    source_object_id_token: str
    source_updated_at: datetime
    party_class: Literal["first_party", "second_party", "third_party", "synthetic"]
    payload_digest: str = Field(pattern=r"^[0-9a-f]{64}$")

    @field_validator("source_updated_at")
    @classmethod
    def utc_only(cls, value: datetime) -> datetime:
        if value.tzinfo is None or value.utcoffset() is None:
            raise ValueError("UTC timestamp required")
        return value


class Envelope(StrictModel):
    id: str
    tenant_id: str
    schema_version: str = "1.0.0"
    created_at: datetime
    observed_at: datetime
    ingested_at: datetime
    source_ref: SourceRef
    content_digest: str = Field(pattern=r"^[0-9a-f]{64}$")
    retention_policy_id: str = "fixture-repository-lifetime-v1"
    deleted_at: datetime | None = None

    @field_validator("created_at", "observed_at", "ingested_at", "deleted_at")
    @classmethod
    def utc_only(cls, value: datetime | None) -> datetime | None:
        if value is not None and (value.tzinfo is None or value.utcoffset() is None):
            raise ValueError("UTC timestamp required")
        return value


class Account(Envelope):
    display_label: str
    icp_traits: dict[str, str | bool | int] = Field(default_factory=dict)
    source_status: str = "fixture"


class ContactRef(Envelope):
    account_ids: list[str] = Field(default_factory=list)
    identity_method: Literal[
        "fixture", "source_association", "deterministic_hmac", "operator_verified"
    ] = "fixture"
    identity_confidence: Decimal = Field(default=Decimal("1"), ge=0, le=1)
    identity_conflict: bool = False


class ConsentRecord(Envelope):
    subject_id: str
    channel: Literal["email", "phone", "sms", "ads", "in_app", "none"]
    purpose: str
    business_unit_token: str
    state: Literal["subscribed", "unsubscribed", "not_specified", "unknown"]
    lawful_basis: Literal[
        "consent",
        "legitimate_interests",
        "contract",
        "legal_obligation",
        "vital_interests",
        "public_task",
        "unknown",
    ]
    proof_ref: str | None = None
    effective_at: datetime
    revoked_at: datetime | None = None


class Touchpoint(Envelope):
    account_id: str
    opportunity_id: str | None = None
    subject_id: str | None = None
    touch_type: str
    occurred_at: datetime
    reliability: Decimal = Field(ge=0, le=1)
    freshness: Decimal = Field(ge=0, le=1)
    identity_confidence: Decimal = Field(ge=0, le=1)
    bot_state: Literal["not_applicable", "filtered", "suspected", "clear", "unknown"]


class IntentSignal(Envelope):
    account_id: str
    touchpoint_ids: list[str]
    reliability: Decimal = Field(ge=0, le=1)
    freshness: Decimal = Field(ge=0, le=1)
    identity_confidence: Decimal = Field(ge=0, le=1)
    combined_strength: Decimal = Field(ge=0, le=1)
    disqualifiers: list[str] = Field(default_factory=list)


class Opportunity(Envelope):
    account_id: str
    stage_category: Literal[
        "unqualified",
        "qualified",
        "discovery",
        "evaluation",
        "proposal",
        "closed_won",
        "closed_lost",
        "unknown",
    ]
    forecast_amount: Decimal
    currency: str = Field(pattern=r"^[A-Z]{3}$")


class ActionRecommendation(Envelope):
    account_id: str
    opportunity_id: str | None = None
    action_type: Literal[
        "review_account",
        "investigate_gap",
        "verify_consent",
        "draft_follow_up",
        "review_stage",
        "no_action",
    ]
    priority_score: Decimal = Field(ge=0, le=100)
    evidence_ids: list[str]
    reason_codes: list[str]
    state: str
    dedupe_key: str
    model_version: str


class ApprovalDecision(Envelope):
    recommendation_id: str
    decision: Literal["approved_for_simulation", "rejected", "needs_changes", "expired"]
    operator_id_token: str
    reason_code: str
    policy_snapshot_id: str
    decided_at: datetime


class Outcome(Envelope):
    recommendation_id: str
    outcome_type: str
    evidence_ids: list[str]
    value_amount: Decimal | None = None
    currency: str | None = Field(default=None, pattern=r"^[A-Z]{3}$")


class RevenueEvent(Envelope):
    revenue_type: Literal[
        "forecast", "booked", "invoice", "gross_cash", "net_cash", "recognized_revenue"
    ]
    amount: Decimal
    currency: str = Field(pattern=r"^[A-Z]{3}$")
    accounting_policy_ref: str | None = None


class CostEvent(Envelope):
    cost_type: Literal[
        "model", "compute", "tool", "data", "human_review", "maintenance", "failure", "rollback"
    ]
    agent: Literal["kuber", "janus", "dhan", "shared"]
    amount: Decimal = Field(ge=0)
    currency: str = Field(pattern=r"^[A-Z]{3}$")


class AttributionEstimate(Envelope):
    outcome_id: str
    model_set: list[str]
    credits: dict[str, dict[str, Decimal]]
    confidence: Decimal = Field(ge=0, le=1)
    range_low: Decimal
    range_high: Decimal
    alternative_explanations: list[str]
    status: Literal["calculated", "insufficient_data", "invalidated"]


class UnitEconomics(Envelope):
    value_rung: str
    benefit_low: Decimal
    benefit_base: Decimal
    benefit_high: Decimal
    cost_total: Decimal | None
    roi_low: Decimal | None
    roi_base: Decimal | None
    roi_high: Decimal | None
    decision: Literal["scale_candidate", "fix", "hold", "retire_candidate", "insufficient_data"]


class ExecutionReceipt(StrictModel):
    receipt_id: str
    tenant_id: str
    operation: str
    actor_type: Literal["operator", "agent", "system"]
    actor_id_token: str
    input_ids: list[str] = Field(default_factory=list)
    output_ids: list[str] = Field(default_factory=list)
    policy_snapshot_id: str
    decision: str
    reason: str
    started_at: datetime
    completed_at: datetime
    external_effect: Literal[False] = False
    correlation_id: str
    model_version: str | None = None
    prior_receipt_id: str | None = None


class MetricEvent(Envelope):
    metric_name: str
    numerator: Decimal
    denominator: Decimal
    value: Decimal
    unit: str
    as_of: datetime
    evidence_ids: list[str]


class SafeError(StrictModel):
    error_code: str
    safe_message: str
    retryable: bool
    blocked_by: list[str]
    receipt_id: str
    correlation_id: str


JsonObject = dict[str, Any]
