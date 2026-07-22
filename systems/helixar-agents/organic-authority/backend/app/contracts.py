from __future__ import annotations

import hashlib
import json
import math
from datetime import UTC, datetime
from decimal import Decimal
from typing import Any, Literal
from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit

from pydantic import BaseModel, ConfigDict, Field, model_validator

SCHEMA_VERSION = "organic-authority.v1-draft"
SCORE_VERSION = "organic-authority-score.v1-provisional"
THRESHOLD_VERSION = "organic-authority-threshold.v1-provisional"
REASON_VERSION = "organic-authority.reason.v1"
TRACKING = {"gclid", "fbclid", "msclkid"}


def sanitize_url(value: str) -> str:
    parts = urlsplit(value)
    if parts.scheme not in {"http", "https"} or not parts.hostname:
        raise ValueError("invalid URL")
    if (
        parts.hostname != "example.com"
        and not parts.hostname.endswith(".example.com")
        and not parts.hostname.endswith(".invalid")
    ):
        raise ValueError("fixture URLs must use example.com or .invalid")
    port = f":{parts.port}" if parts.port else ""
    query = urlencode(
        [
            (k, v)
            for k, v in parse_qsl(parts.query)
            if not k.lower().startswith("utm_") and k.lower() not in TRACKING
        ]
    )
    return urlunsplit(
        (parts.scheme.lower(), f"{parts.hostname.lower()}{port}", parts.path or "/", query, "")
    )


def _canonical(value: Any) -> Any:
    if isinstance(value, BaseModel):
        value = value.model_dump(mode="json")
    if isinstance(value, dict):
        return {
            k: _canonical(v)
            for k, v in sorted(value.items())
            if k not in {"content_hash", "proposal_hash", "diff_hash", "decision_hash"}
        }
    if isinstance(value, list):
        return [_canonical(v) for v in value]
    if isinstance(value, datetime):
        return value.astimezone(UTC).isoformat().replace("+00:00", "Z")
    if isinstance(value, str) and value.endswith("+00:00"):
        return value[:-6] + "Z"
    if isinstance(value, float) and math.isfinite(value):
        decimal = Decimal(str(value)).normalize()
        return int(decimal) if decimal == decimal.to_integral() else float(decimal)
    return value


def canonical_hash(value: Any) -> str:
    payload = json.dumps(
        _canonical(value), ensure_ascii=False, separators=(",", ":"), sort_keys=True
    )
    return hashlib.sha256(payload.encode()).hexdigest()


class Envelope(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid")
    id: str = "fixture-object"
    schema_name: str = "Envelope"
    schema_version: Literal["organic-authority.v1-draft"] = "organic-authority.v1-draft"
    site_id: str = "site-example"
    run_id: str = "fixture-run"
    observed_at: datetime = Field(default_factory=lambda: datetime(2026, 1, 1, tzinfo=UTC))
    ingested_at: datetime = Field(default_factory=lambda: datetime(2026, 1, 1, tzinfo=UTC))
    source_kind: Literal["fixture"] = "fixture"
    source_ref: str = "synthetic"
    source_version: str = "1"
    content_hash: str = ""
    fresh_until: datetime = Field(default_factory=lambda: datetime(2027, 1, 1, tzinfo=UTC))
    confidence: float = Field(default=1.0, ge=0, le=1)
    evidence_refs: tuple[str, ...] = ()
    quality_flags: tuple[str, ...] = ()
    mode: Literal["fixture"] = "fixture"


class Site(Envelope):
    schema_name: str = "Site"
    canonical_origin: str = "https://example.com/"
    ownership: Literal["verified_fixture"] = "verified_fixture"
    locale: str = "en-US"
    timezone: str = "UTC"
    brand_classifier_version: str = "fixture-brand.v1"
    priority_page_ids: tuple[str, ...] = ()
    fixture_banner: str = "Synthetic fixture data"


class SearchMetric(Envelope):
    schema_name: str = "SearchMetric"
    date: str
    window: str
    key: str
    clicks: int = Field(ge=0)
    impressions: int = Field(ge=0)
    ctr: float = Field(ge=0, le=1)
    average_position: float = Field(gt=0)
    brand_class: Literal["brand", "nonbrand", "unknown"]
    search_type: str
    completeness: str
    aggregation_type: Literal["page", "query"]

    @model_validator(mode="after")
    def valid_counts(self) -> SearchMetric:
        expected_ctr = self.clicks / self.impressions if self.impressions else 0.0
        if self.clicks > self.impressions or abs(self.ctr - expected_ctr) > 0.001:
            raise ValueError("invalid clicks/CTR")
        return self


class GenAISearchMetric(Envelope):
    schema_name: str = "GenAISearchMetric"
    supported_feature: str = "generative_impressions"
    canonical_page: str = "https://example.com/"
    country: str = "US"
    device: str = "desktop"
    date: str = "2026-01-01"
    impressions: int = 0
    preliminary: bool = True


class CrawlIndexObservation(Envelope):
    schema_name: str = "CrawlIndexObservation"
    url: str = "https://example.com/"
    fetch_state: str = "success"
    robots_allowed: bool = True
    rendered_noindex: bool = False
    user_canonical: str | None = None
    selected_canonical: str | None = None
    sitemap_member: bool = False
    index_verdict: str = "unknown"


class ContentPage(Envelope):
    schema_name: str = "ContentPage"
    canonical_url: str = "https://example.com/"
    cms_ref: str = "fixture:page"
    title: str = "Fixture page"
    meta: str = "Synthetic description"
    h1: str = "Fixture page"
    rendered_text_hash: str = ""
    status: str = "published_fixture"
    schema_graph_hash: str = ""
    target_snapshot_hash: str = ""


class EntityCoverage(Envelope):
    schema_name: str = "EntityCoverage"
    entity_id: str = "entity-fixture"
    canonical_definition: str = "Synthetic entity"
    expected_relation: str = "related_to"
    supporting_page: str | None = None
    coverage: Literal["covered", "missing", "conflicted"] = "missing"
    extraction_version: str = "fixture-extractor.v1"


class InternalLinkEdge(Envelope):
    schema_name: str = "InternalLinkEdge"
    source_url: str = "https://example.com/source"
    target_url: str = "https://example.com/target"
    anchor: str = "fixture anchor"
    location: str = "body"
    follow: bool = True
    relevance_rationale: str = "Synthetic topical relevance"
    authority_flow_rationale: str = "Weak inbound target"


class CitationObservation(Envelope):
    schema_name: str = "CitationObservation"
    prompt_id: str = "prompt-fixture"
    prompt_text_or_hmac: str = "Synthetic prompt"
    platform: str = "fixture-platform"
    surface: str = "fixture-surface"
    model: str = "fixture-model"
    locale: str = "en-US"
    region: str = "US"
    device: str = "desktop"
    auth_state: str = "anonymous"
    run_index: int = 1
    search_triggered: bool = False
    answer_hash: str = ""
    cited_urls: tuple[str, ...] = ()
    cited_spans: tuple[str, ...] = ()
    mentions: tuple[str, ...] = ()
    zero_citation: bool = True
    error_state: str | None = None


class CitationMetricEstimate(Envelope):
    schema_name: str = "CitationMetricEstimate"
    prompt_panel_version: str = "fixture-panel.v1"
    planned_count: int = 0
    valid_count: int = 0
    search_triggered_count: int = 0
    zero_citation_count: int = 0
    numerator: int = 0
    denominator: int = 0
    estimate: float | None = None
    interval_method: str = "wilson"
    interval_level: float = 0.95
    interval_lower: float = 0
    interval_upper: float = 1


class ProvenanceRecord(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)
    id: str
    source_ref: str
    source_kind: Literal["fixture"] = "fixture"
    observed_at: datetime
    content_hash: str


class EvidenceRecord(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)
    id: str
    provenance_id: str
    observation: str
    target: str
    content_hash: str


class AuthorityOpportunity(Envelope):
    schema_name: str = "AuthorityOpportunity"
    diagnosis_type: str = "INSUFFICIENT_EVIDENCE"
    affected_target: str = "https://example.com/"
    counterevidence: tuple[str, ...] = ()
    score_inputs: dict[str, float] = {}
    score: int = 0
    reason_codes: tuple[str, ...] = ()
    risk_hint: str = "R0"
    falsification_condition: str = "New evidence changes diagnosis"
    target_snapshot_hash: str = ""
    score_version: str = SCORE_VERSION
    threshold_version: str = THRESHOLD_VERSION
    status: str = "blocked"
    freshness: Literal["fresh", "stale"] = "fresh"
    evidence: tuple[EvidenceRecord, ...] = ()
    provenance: tuple[ProvenanceRecord, ...] = ()


class ChangeProposal(Envelope):
    schema_name: str = "ChangeProposal"
    target_snapshot_hash: str = ""
    proposal_version: str = "1"
    proposal_hash: str = ""
    diff_hash: str = ""
    patch_type: str = "preview"
    before: dict[str, Any] = {}
    after: dict[str, Any] = {}
    claims: tuple[str, ...] = ()
    expected_metric: str = "fixture_measurement"
    side_effects: tuple[str, ...] = ()
    rollback_plan: str = "Discard preview"
    external_execution_available: Literal[False] = False
    opportunity_id: str
    affected_target: str
    score_version: str = SCORE_VERSION
    threshold_version: str = THRESHOLD_VERSION
    policy_version: str = REASON_VERSION
    policy_hash: str
    preview_hash: str = ""
    expires_at: datetime
    approval_eligible: bool = True
    evidence: tuple[EvidenceRecord, ...] = ()
    provenance: tuple[ProvenanceRecord, ...] = ()


class ApprovalDecision(Envelope):
    schema_name: str = "ApprovalDecision"
    proposal_hash: str = ""
    preview_hash: str = ""
    target_snapshot_hash: str = ""
    approver: str = "Fixture Operator"
    decision: Literal["approve", "reject", "hold"] = "hold"
    reason: str = ""
    decision_hash: str = ""
    revoked_at: datetime | None = None
    expires_at: datetime
    proposal_id: str
    decided_at: datetime


class DryRunReceipt(Envelope):
    schema_name: str = "DryRunReceipt"
    decision_id: str = ""
    proposal_id: str = ""
    proposal_hash: str = ""
    decision_hash: str = ""
    preview_hash: str = ""
    target_snapshot_hash: str = ""
    idempotency_key: str = ""
    before_hash: str = ""
    after_hash: str = ""
    simulated_checks: tuple[str, ...] = ("hashes_match", "fixture_mode")
    network_calls: Literal[0] = 0
    external_writes: Literal[0] = 0
    status: str = "dry_run_only"
    verification: str = "No executor available"


class MetricEvent(Envelope):
    schema_name: str = "MetricEvent"
    metric_name: str = "organic_authority.fixture.measurement_pending"
    definition_version: str = "1"
    baseline: float | None = None
    window: str = "28d"
    result: float | None = None
    unit: str = "count"
    receipt_refs: tuple[str, ...] = ()
    attribution_confidence: float = 0
    data_quality_caveat: str = "Fixture-only; not causal"


class ConnectorHealth(Envelope):
    schema_name: str = "ConnectorHealth"
    connector_name: str = "fixture"
    mock_only: Literal[True] = True
    last_fixture_success: datetime | None = None
    last_fixture_error: str | None = None
    freshness: str = "fixture"
    blocked_reason: str = "Live connectors prohibited"


class FixturePageInput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    title: str
    meta: str
    impressions: int = Field(ge=0)
    clicks: int = Field(ge=0)


class FixtureObservations(BaseModel):
    """Raw synthetic observations; never diagnosis or acceptance switches."""

    model_config = ConfigDict(extra="forbid")
    metric_rows: tuple[dict[str, Any], ...] = ()
    crawl_fetches: tuple[dict[str, Any], ...] = ()
    search_windows: tuple[dict[str, Any], ...] = ()
    demand_pages: tuple[dict[str, Any], ...] = ()
    entity_triples_observed: tuple[dict[str, str], ...] = ()
    entity_triples_expected: tuple[dict[str, str], ...] = ()
    inbound_sources: tuple[dict[str, Any], ...] = ()
    target_inbound_links: int | None = Field(default=None, ge=0)
    citation_samples: tuple[dict[str, Any], ...] = ()
    source_fetches: tuple[dict[str, Any], ...] = ()
    approval_events: tuple[dict[str, Any], ...] = ()
    schema_extracts: tuple[dict[str, Any], ...] = ()
    performance_samples: tuple[dict[str, Any], ...] = ()


class FixtureScenario(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)
    id: str = Field(pattern=r"^OA-F\d{2}$")
    label: str
    observed_at: datetime = datetime(2026, 1, 1, tzinfo=UTC)
    fresh_until: datetime = datetime(2027, 1, 1, tzinfo=UTC)
    observations: FixtureObservations
    page: FixturePageInput


class DerivedScenario(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)
    reason_code: str
    state: str
    make_proposal: bool
    patch_type: str | None = None
    preapproved: bool = False


CONTRACTS = {
    c.__name__: c
    for c in (
        Site,
        SearchMetric,
        GenAISearchMetric,
        CrawlIndexObservation,
        ContentPage,
        EntityCoverage,
        InternalLinkEdge,
        CitationObservation,
        CitationMetricEstimate,
        EvidenceRecord,
        ProvenanceRecord,
        AuthorityOpportunity,
        ChangeProposal,
        ApprovalDecision,
        DryRunReceipt,
        MetricEvent,
        ConnectorHealth,
    )
}
