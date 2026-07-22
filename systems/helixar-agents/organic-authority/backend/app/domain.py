from __future__ import annotations

import inspect
import json
import math
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

from pydantic import TypeAdapter

from .contracts import (
    REASON_VERSION,
    SCORE_VERSION,
    THRESHOLD_VERSION,
    AuthorityOpportunity,
    ChangeProposal,
    DerivedScenario,
    EvidenceRecord,
    FixtureObservations,
    FixtureScenario,
    ProvenanceRecord,
    canonical_hash,
)

REASON_CODES = (
    "INDEX_GAP",
    "ROBOTS_INDEX_CONFLICT",
    "CANONICAL_CONFLICT",
    "CONTENT_DECAY",
    "CANNIBALIZATION_RISK",
    "ENTITY_GAP",
    "INTERNAL_LINK_GAP",
    "METADATA_OPPORTUNITY",
    "CITATION_GAP",
    "CITATION_UNCERTAIN",
    "DATA_STALE",
    "DATA_MALFORMED",
    "CONNECTOR_UNAVAILABLE",
    "INSUFFICIENT_EVIDENCE",
    "TARGET_CHANGED",
    "APPROVAL_REQUIRED",
    "NO_ACTION",
)
WEIGHTS = {
    "expected_authority_impact": 0.25,
    "business_priority": 0.20,
    "evidence_strength": 0.15,
    "urgency_or_decay": 0.15,
    "confidence": 0.10,
    "reversibility": 0.10,
    "effort_advantage": 0.05,
}
ASSESSMENT_TIME = datetime(2026, 6, 1, tzinfo=UTC)


def fixture_path() -> Path:
    return Path(__file__).parents[2] / "fixtures/organic_authority/fixtures.json"


def load_fixture_pack(path: str | Path | None = None) -> list[FixtureScenario]:
    raw = json.loads(Path(path or fixture_path()).read_text())
    if (
        raw.get("mode") != "fixture"
        or raw.get("schema_version") != "organic-authority.fixture-input.v1"
    ):
        raise ValueError("unsupported fixture input pack")
    return TypeAdapter(list[FixtureScenario]).validate_python(raw["fixtures"])


def scenario_by_id(fixture_id: str) -> FixtureScenario:
    for scenario in load_fixture_pack():
        if scenario.id == fixture_id:
            return scenario
    raise KeyError(fixture_id)


def _iso(value: str) -> datetime:
    return datetime.fromisoformat(value.replace("Z", "+00:00"))


def derive_scenario(scenario: FixtureScenario) -> DerivedScenario:
    """Apply versioned rules to raw observations (never fixture IDs or embedded answers)."""
    o = FixtureObservations.model_validate(scenario.observations)
    if any(
        row.get("clicks", 0) > row.get("impressions", 0)
        or row.get("position", 1) <= 0
        or not 0 <= row.get("ctr", 0) <= 1
        for row in o.metric_rows
    ):
        return DerivedScenario(reason_code="DATA_MALFORMED", state="malformed", make_proposal=False)
    if scenario.fresh_until <= ASSESSMENT_TIME:
        return DerivedScenario(reason_code="DATA_STALE", state="blocked", make_proposal=False)
    if any(fetch.get("http_status", 200) >= 500 for fetch in o.source_fetches):
        return DerivedScenario(
            reason_code="CONNECTOR_UNAVAILABLE", state="blocked", make_proposal=False
        )
    for event in o.approval_events:
        before = event.get("target_hash_before")
        current = event.get("target_hash_observed")
        if before and current and before != current:
            return DerivedScenario(
                reason_code="TARGET_CHANGED", state="blocked", make_proposal=False
            )
    raw_types = {x.get("type") for x in o.schema_extracts if x.get("surface") == "raw_html"}
    rendered_types = {
        x.get("type") for x in o.schema_extracts if x.get("surface") == "rendered_dom"
    }
    if raw_types and not raw_types.issubset(rendered_types):
        return DerivedScenario(
            reason_code="INSUFFICIENT_EVIDENCE", state="blocked", make_proposal=False
        )
    for crawl in o.crawl_fetches:
        directives = {str(x).lower() for x in crawl.get("rendered_directives", [])}
        if crawl.get("robots_directive") == "allow" and "noindex" in directives:
            return DerivedScenario(
                reason_code="ROBOTS_INDEX_CONFLICT", state="diagnostic_only", make_proposal=False
            )
        if (
            crawl.get("priority_rank", 999) <= 10
            and crawl.get("sitemap_member") is True
            and crawl.get("index_verdict") == "excluded"
            and crawl.get("http_status") == 200
            and crawl.get("declared_canonical") == crawl.get("selected_canonical")
        ):
            return DerivedScenario(
                reason_code="INDEX_GAP",
                state="diagnostic_only",
                make_proposal=True,
                patch_type="diagnostic",
            )
    if len(o.search_windows) >= 2:
        ordered = sorted(o.search_windows, key=lambda x: x["period_start"])
        baseline, current = ordered[-2], ordered[-1]
        if (
            baseline.get("completeness") == current.get("completeness") == "final"
            and baseline.get("indexed") is current.get("indexed") is True
            and baseline.get("clicks", 0) >= 20
            and current.get("clicks", 0) <= baseline.get("clicks", 0) * 0.75
        ):
            return DerivedScenario(
                reason_code="CONTENT_DECAY", state="awaiting_approval", make_proposal=True
            )
    if len(o.demand_pages) >= 2:
        classes = {p.get("query_class") for p in o.demand_pages}
        intents = {p.get("intent_label") for p in o.demand_pages}
        urls = {p.get("canonical_url") for p in o.demand_pages}
        if classes == {"nonbrand"} and len(intents) == 1 and len(urls) >= 2:
            return DerivedScenario(
                reason_code="CANNIBALIZATION_RISK", state="review_only", make_proposal=False
            )
    expected = {
        (x.get("subject"), x.get("relation"), x.get("object")) for x in o.entity_triples_expected
    }
    observed = {
        (x.get("subject"), x.get("relation"), x.get("object")) for x in o.entity_triples_observed
    }
    if expected and not expected.issubset(observed) and len(o.entity_triples_observed) >= 2:
        return DerivedScenario(
            reason_code="ENTITY_GAP", state="awaiting_approval", make_proposal=True
        )
    valid_sources = [
        x for x in o.inbound_sources if x.get("http_status") == 200 and x.get("follow") is True
    ]
    if o.target_inbound_links == 0 and len(valid_sources) == 3:
        return DerivedScenario(
            reason_code="INTERNAL_LINK_GAP",
            state="awaiting_approval",
            make_proposal=True,
            patch_type="internal_links",
        )
    impressions = sum(row.get("impressions", 0) for row in o.metric_rows)
    clicks = sum(row.get("clicks", 0) for row in o.metric_rows)
    ctr = clicks / impressions if impressions else 0
    metadata_observably_incomplete = (
        not scenario.page.title.strip() or not scenario.page.meta.strip()
    )
    if metadata_observably_incomplete and impressions >= 100 and ctr <= 0.02:
        return DerivedScenario(
            reason_code="METADATA_OPPORTUNITY",
            state="awaiting_approval",
            make_proposal=True,
            patch_type="metadata",
        )
    valid_citations = [
        x for x in o.citation_samples if x.get("fetch_status") == 200 and not x.get("error")
    ]
    if o.citation_samples and 0 < len(valid_citations) < 20:
        return DerivedScenario(
            reason_code="CITATION_UNCERTAIN", state="diagnostic_only", make_proposal=False
        )
    approvals = [x for x in o.approval_events if x.get("event_type") == "operator_approved_preview"]
    if approvals:
        publish_like = approvals[-1].get("change_surface") == "cms_document"
        return DerivedScenario(
            reason_code="APPROVAL_REQUIRED",
            state="receipted",
            make_proposal=True,
            patch_type="publish_like_preview" if publish_like else "brief",
            preapproved=True,
        )
    observation_count = sum(
        len(value)
        for value in (
            o.metric_rows,
            o.crawl_fetches,
            o.search_windows,
            o.demand_pages,
            o.entity_triples_observed,
            o.entity_triples_expected,
            o.inbound_sources,
            o.citation_samples,
            o.source_fetches,
            o.approval_events,
            o.schema_extracts,
            o.performance_samples,
        )
    )
    if observation_count == 1 and not o.performance_samples:
        return DerivedScenario(
            reason_code="INSUFFICIENT_EVIDENCE", state="blocked", make_proposal=False
        )
    return DerivedScenario(reason_code="NO_ACTION", state="complete", make_proposal=False)


def wilson_interval(numerator: int, denominator: int) -> tuple[float, float]:
    if denominator <= 0 or numerator < 0 or numerator > denominator:
        if denominator == 0 and numerator == 0:
            return (0.0, 1.0)
        raise ValueError("invalid Wilson denominator")
    z = 1.959963984540054
    p = numerator / denominator
    divisor = 1 + z * z / denominator
    center = (p + z * z / (2 * denominator)) / divisor
    margin = z * math.sqrt((p * (1 - p) + z * z / (4 * denominator)) / denominator) / divisor
    return (round(center - margin, 4), round(center + margin, 4))


def priority_score(inputs: dict[str, float]) -> int:
    if set(inputs) != set(WEIGHTS) or any(not 0 <= value <= 1 for value in inputs.values()):
        raise ValueError("all versioned score inputs are required in [0,1]")
    return round(100 * sum(inputs[key] * weight for key, weight in WEIGHTS.items()))


def normalize_gsc(payload: dict[str, Any]) -> dict[str, Any]:
    normalized: list[dict[str, Any]] = []
    for row in payload.get("rows") or []:
        clicks, impressions, ctr, position = (
            row.get(k) for k in ("clicks", "impressions", "ctr", "position")
        )
        if any(value is None for value in (clicks, impressions, ctr, position)):
            raise ValueError("DATA_MALFORMED: required metric is null")
        if (
            clicks < 0
            or impressions < 0
            or clicks > impressions
            or not 0 <= ctr <= 1
            or position <= 0
        ):
            raise ValueError("DATA_MALFORMED: invalid metric")
        normalized.append(
            {
                "keys": list(row.get("keys") or []),
                "clicks": int(clicks),
                "impressions": int(impressions),
                "ctr": float(ctr),
                "position": float(position),
            }
        )
    normalized.sort(key=lambda item: tuple(str(key) for key in item["keys"]))
    return {
        "rows": normalized,
        "aggregation_type": payload.get("aggregationType", "unknown"),
        "completeness": payload.get("dataState", "unknown"),
        "next_page_token": payload.get("nextPageToken"),
    }


def proposal_hash_basis(proposal: dict[str, Any]) -> dict[str, Any]:
    """Complete immutable approval basis; digest aliases avoid canonical self-hash elision."""
    evidence = [
        {
            "id": e["id"],
            "observation": e["observation"],
            "target": e["target"],
            "observation_digest": e["content_hash"],
            "provenance_id": e["provenance_id"],
        }
        for e in proposal["evidence"]
    ]
    provenance = [
        {
            "id": p["id"],
            "source_ref": p["source_ref"],
            "source_kind": p["source_kind"],
            "observed_at": p["observed_at"],
            "source_digest": p["content_hash"],
        }
        for p in proposal["provenance"]
    ]
    return {
        "opportunity_id": proposal["opportunity_id"],
        "affected_target": proposal["affected_target"],
        "target_snapshot_hash": proposal["target_snapshot_hash"],
        "proposal_version": proposal["proposal_version"],
        "score_version": proposal["score_version"],
        "threshold_version": proposal["threshold_version"],
        "policy_version": proposal["policy_version"],
        "policy_digest": proposal["policy_hash"],
        "patch_type": proposal["patch_type"],
        "before": proposal["before"],
        "after": proposal["after"],
        "diff_digest": proposal["diff_hash"],
        "claims": proposal["claims"],
        "expected_metric": proposal["expected_metric"],
        "side_effects": proposal["side_effects"],
        "rollback_plan": proposal["rollback_plan"],
        "external_execution_available": proposal["external_execution_available"],
        "expires_at": proposal["expires_at"],
        "approval_eligible": proposal["approval_eligible"],
        "evidence": evidence,
        "provenance": provenance,
    }


def current_policy_hash() -> str:
    """Digest the active diagnosis function and versioned scoring policy."""
    return canonical_hash(
        {
            "derive_scenario_source": inspect.getsource(derive_scenario),
            "reason_version": REASON_VERSION,
            "score_version": SCORE_VERSION,
            "threshold_version": THRESHOLD_VERSION,
            "weights": WEIGHTS,
        }
    )


def _observation_facts(o: FixtureObservations) -> list[tuple[str, dict[str, Any]]]:
    facts: list[tuple[str, dict[str, Any]]] = []
    dumped = o.model_dump(mode="json")
    for group, values in dumped.items():
        if group == "target_inbound_links":
            if values is not None:
                facts.append((group, {"count": values}))
        else:
            for index, value in enumerate(values):
                facts.append((f"{group}[{index}]", value))
    return facts or [("page_snapshot", {})]


def materialize(fixture_id: str) -> dict[str, Any]:
    scenario = scenario_by_id(fixture_id)
    derived = derive_scenario(scenario)
    o = FixtureObservations.model_validate(scenario.observations)
    slug = fixture_id.lower()
    target = f"https://example.com/pages/{slug}"
    target_hash = canonical_hash(
        {
            "url": target,
            "title": scenario.page.title,
            "meta": scenario.page.meta,
            "observed_at": scenario.observed_at,
        }
    )
    facts = _observation_facts(o)
    provenance = [
        {
            "id": f"provenance-{slug}",
            "source_ref": fixture_id,
            "source_kind": "fixture",
            "observed_at": scenario.observed_at.isoformat(),
            "content_hash": canonical_hash(scenario.observations),
        }
    ]
    evidence = []
    for index, (group, fact) in enumerate(facts, 1):
        observation = json.dumps(
            {"observation_kind": group, "value": fact}, sort_keys=True, separators=(",", ":")
        )
        evidence.append(
            {
                "id": f"evidence-{slug}-{index}",
                "provenance_id": provenance[0]["id"],
                "observation": observation,
                "target": target,
                "content_hash": canonical_hash({"kind": group, "fact": fact}),
            }
        )
    evidence_refs = tuple(e["id"] for e in evidence)
    inputs = {
        "expected_authority_impact": 0.8,
        "business_priority": 0.8,
        "evidence_strength": min(1, 0.4 + 0.1 * len(evidence)),
        "urgency_or_decay": 0.7,
        "confidence": 0.8,
        "reversibility": 1.0,
        "effort_advantage": 0.6,
    }
    eligible = derived.reason_code not in {"NO_ACTION", "DATA_MALFORMED"}
    opportunity = AuthorityOpportunity(
        id=f"opp-{slug}",
        run_id=f"run-{slug}",
        observed_at=scenario.observed_at,
        ingested_at=scenario.observed_at,
        fresh_until=scenario.fresh_until,
        source_ref=fixture_id,
        evidence_refs=evidence_refs,
        evidence=tuple(EvidenceRecord.model_validate(x) for x in evidence),
        provenance=tuple(ProvenanceRecord.model_validate(x) for x in provenance),
        content_hash=provenance[0]["content_hash"],
        diagnosis_type=derived.reason_code,
        reason_codes=(derived.reason_code,),
        affected_target=target,
        target_snapshot_hash=target_hash,
        counterevidence=(
            "Seasonality or result mix may explain the observed change",
            "Index observation remains stable",
        )
        if derived.reason_code == "CONTENT_DECAY"
        else ("Operator verification required",),
        score_inputs=inputs,
        score=priority_score(inputs) if eligible else 0,
        risk_hint="R1",
        status=derived.state,
        freshness="stale"
        if derived.reason_code in {"DATA_STALE", "CONNECTOR_UNAVAILABLE"}
        else "fresh",
    ).model_dump(mode="json")
    proposals: list[dict[str, Any]] = []
    if derived.make_proposal:
        before: dict[str, Any] = {"title": scenario.page.title, "meta": scenario.page.meta}
        after: dict[str, Any] = {
            "title": "Evidence-led fixture title",
            "meta": "Synthetic authority page description",
        }
        if derived.reason_code == "INTERNAL_LINK_GAP":
            after = {
                "link_previews": [
                    {
                        "source": x["source_url"],
                        "target": target,
                        "anchor": x["anchor"],
                        "location": "body",
                    }
                    for x in o.inbound_sources
                ]
            }
        changed_fields = {
            key: {"before": before.get(key), "after": after.get(key)}
            for key in sorted(set(before) | set(after))
            if before.get(key) != after.get(key)
        }
        diff_hash = canonical_hash({"changed_fields": changed_fields})
        proposal: dict[str, Any] = {
            "id": f"proposal-{slug}",
            "site_id": "site-example",
            "run_id": f"run-{slug}",
            "observed_at": scenario.observed_at,
            "ingested_at": scenario.observed_at,
            "fresh_until": scenario.fresh_until,
            "source_ref": fixture_id,
            "evidence_refs": evidence_refs,
            "evidence": evidence,
            "provenance": provenance,
            "content_hash": provenance[0]["content_hash"],
            "opportunity_id": opportunity["id"],
            "affected_target": target,
            "target_snapshot_hash": target_hash,
            "proposal_version": "1",
            "score_version": SCORE_VERSION,
            "threshold_version": THRESHOLD_VERSION,
            "policy_version": REASON_VERSION,
            "policy_hash": current_policy_hash(),
            "patch_type": derived.patch_type or "brief",
            "before": before,
            "after": after,
            "diff_hash": diff_hash,
            "preview_hash": diff_hash,
            "claims": ("Preview only; outcome not guaranteed",),
            "expected_metric": "28-day fixture measurement plan",
            "side_effects": ("No external effect",),
            "rollback_plan": "Discard preview",
            "external_execution_available": False,
            "expires_at": "2027-01-01T00:00:00Z",
            "approval_eligible": derived.state == "awaiting_approval" or derived.preapproved,
        }
        proposal["proposal_hash"] = canonical_hash(proposal_hash_basis(proposal))
        proposals.append(ChangeProposal.model_validate(proposal).model_dump(mode="json"))
    valid_citations = [
        x for x in o.citation_samples if x.get("fetch_status") == 200 and not x.get("error")
    ]
    owned = sum(bool(x.get("owned_url")) for x in valid_citations)
    crawl = o.crawl_fetches[0] if o.crawl_fetches else None
    normalized_index = None
    if crawl is not None:
        verdict = str(crawl.get("index_verdict", "unknown"))
        normalized_index = {
            "observed": True,
            "indexed": verdict == "indexed",
            "index_verdict": verdict,
            "robots_allowed": crawl.get("robots_directive") == "allow",
            "rendered_noindex": "noindex" in crawl.get("rendered_directives", []),
            "http_status": crawl.get("http_status"),
        }
    normalized_entities = [
        {**triple, "relation_present": True} for triple in o.entity_triples_observed
    ]
    valid_links = [
        item
        for item in o.inbound_sources
        if item.get("http_status") == 200 and item.get("follow") is True
    ]
    normalized_links = (
        [
            {
                "valid_sources": len(valid_links),
                "total_sources": len(o.inbound_sources),
            }
        ]
        if o.inbound_sources
        else []
    )
    normalized_citations = (
        [
            {
                "valid": len(valid_citations),
                "owned": owned,
                "total": len(o.citation_samples),
            }
        ]
        if o.citation_samples
        else []
    )
    page = {
        "id": f"page-{slug}",
        "canonical_url": target,
        "search": [
            {
                "impressions": scenario.page.impressions,
                "clicks": scenario.page.clicks,
                "ctr": scenario.page.clicks / scenario.page.impressions
                if scenario.page.impressions
                else 0,
            }
        ],
        "index": normalized_index,
        "entities": normalized_entities,
        "links": normalized_links,
        "citations": normalized_citations,
        "evidence": evidence,
        "provenance": provenance,
    }
    result: dict[str, Any] = {
        "id": f"run-{slug}",
        "fixture_id": fixture_id,
        "reason_code": derived.reason_code,
        "state": derived.state,
        "opportunities": [opportunity] if eligible else [],
        "proposals": proposals,
        "page": page,
        "approval_enabled": derived.state == "awaiting_approval",
        "network_calls": 0,
        "external_writes": 0,
        "preapproved": derived.preapproved,
    }
    if derived.reason_code == "DATA_MALFORMED":
        result["connector"] = {"status": "degraded", "mock_only": True}
    elif derived.reason_code == "INDEX_GAP":
        result["evidence_strength"] = "high"
    elif derived.reason_code == "CONTENT_DECAY":
        result.update(
            counterevidence=list(opportunity["counterevidence"]),
            brief="Refresh brief; verify alternative causes before editing.",
        )
    elif derived.reason_code == "CANNIBALIZATION_RISK":
        result["forbidden_actions"] = ["merge", "redirect"]
    elif derived.reason_code == "ENTITY_GAP":
        result["brief"] = "Content brief names missing relation and proof needed."
    elif derived.reason_code == "CITATION_UNCERTAIN":
        lower, upper = wilson_interval(owned, len(valid_citations))
        result["citation_metric"] = {
            "planned_count": len(o.citation_samples),
            "valid_count": len(valid_citations),
            "search_triggered_count": sum(bool(x.get("search_triggered")) for x in valid_citations),
            "zero_citation_count": sum(not bool(x.get("cited_urls")) for x in valid_citations),
            "numerator": owned,
            "denominator": len(valid_citations),
            "estimate": round(owned / len(valid_citations), 6),
            "interval_method": "wilson",
            "interval_level": 0.95,
            "interval_lower": lower,
            "interval_upper": upper,
            "sample_gaps": [
                f"{len(o.citation_samples) - len(valid_citations)} invalid/error runs retained",
                "source sets vary across valid samples",
            ],
        }
    elif derived.reason_code == "CONNECTOR_UNAVAILABLE":
        result["connector"] = {"status": "unavailable", "mock_only": True, "cache": "stale"}
    elif derived.reason_code == "TARGET_CHANGED":
        result["decision_valid"] = False
    elif derived.reason_code == "ROBOTS_INDEX_CONFLICT":
        result.update(
            evidence_strength="high",
            crawl={
                **o.crawl_fetches[0],
                "robots_allowed": o.crawl_fetches[0].get("robots_directive") == "allow",
                "rendered_noindex": "noindex" in o.crawl_fetches[0].get("rendered_directives", []),
            },
        )
    if o.schema_extracts and derived.reason_code == "INSUFFICIENT_EVIDENCE":
        result.update(raw_schema=True, rendered_schema=False, rendered_verification_required=True)
    scopes = {x.get("scope") for x in o.performance_samples}
    if "page" not in scopes and "origin" in scopes:
        result["psi"] = {"field_data": False, "fallback": "origin", "scope": "origin"}
    return result
