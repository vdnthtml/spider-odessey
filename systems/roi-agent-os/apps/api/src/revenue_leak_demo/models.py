from __future__ import annotations

from typing import Any

from pydantic import BaseModel, ConfigDict


class Projection(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    id: str
    tenant_id: str
    created_at: str
    trace_id: str


class EvidenceItem(Projection):
    source_system: str
    source_object_type: str
    source_object_id: str
    observed_at: str
    predicate: str
    value: Any
    content_hash: str


class LeakCase(Projection):
    case_type: str
    subject_id: str
    title: str
    summary: str
    reason_code: str
    evidence_ids: list[str]
    counterevidence: list[str]
    exposure_min: str
    exposure_max: str
    currency: str
    status: str
    priority: str


class RepairProposal(Projection):
    case_id: str
    connector: str
    operation: str
    target: dict[str, Any]
    before: dict[str, Any]
    after: dict[str, Any]
    reason: str
    reversible: bool
    approval_ttl_seconds: int
    idempotency_key: str
    proposal_hash: str
    status: str


class ApprovalGrant(Projection):
    proposal_id: str
    proposal_hash: str
    approved_by: str
    approved_at: str
    expires_at: str
    status: str


class ExecutionReceipt(Projection):
    proposal_id: str
    proposal_hash: str
    provider_request_id: str
    idempotency_key: str
    pre_state: dict[str, Any]
    requested_change: dict[str, Any]
    post_state: dict[str, Any]
    verified_at: str
    status: str
    receipt_hash: str


class OutcomeObservation(Projection):
    case_id: str
    metric: str
    value: Any
    source_system: str
    observed_at: str
    quality: str


class ValueSummary(Projection):
    case_id: str
    exposure_min: str
    exposure_max: str
    currency: str
    verified_workflow_recovery: bool
    pipeline_observed: bool
    attributed_revenue: str | None
    attributed_revenue_status: str
    explanation: str
