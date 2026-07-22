from __future__ import annotations

import json
import re
import sqlite3
import threading
from copy import deepcopy
from datetime import UTC, datetime, timedelta
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from hypothesis import given
from hypothesis import strategies as st
from pydantic import ValidationError

from app.contracts import (
    CONTRACTS,
    Envelope,
    FixtureScenario,
    SearchMetric,
    canonical_hash,
    sanitize_url,
)
from app.domain import (
    current_policy_hash,
    derive_scenario,
    load_fixture_pack,
    normalize_gsc,
    priority_score,
    proposal_hash_basis,
    wilson_interval,
)
from app.main import create_app
from app.storage import Store

EXPECTED = {
    "OA-F01": ("NO_ACTION", "complete", 0),
    "OA-F02": ("DATA_MALFORMED", "malformed", 0),
    "OA-F03": ("DATA_STALE", "blocked", 0),
    "OA-F04": ("INDEX_GAP", "diagnostic_only", 1),
    "OA-F05": ("CONTENT_DECAY", "awaiting_approval", 1),
    "OA-F06": ("CANNIBALIZATION_RISK", "review_only", 0),
    "OA-F07": ("ENTITY_GAP", "awaiting_approval", 1),
    "OA-F08": ("INTERNAL_LINK_GAP", "awaiting_approval", 1),
    "OA-F09": ("INSUFFICIENT_EVIDENCE", "blocked", 0),
    "OA-F10": ("METADATA_OPPORTUNITY", "awaiting_approval", 1),
    "OA-F11": ("APPROVAL_REQUIRED", "receipted", 1),
    "OA-F12": ("CITATION_UNCERTAIN", "diagnostic_only", 0),
    "OA-F13": ("CONNECTOR_UNAVAILABLE", "blocked", 0),
    "OA-F14": ("TARGET_CHANGED", "blocked", 0),
    "OA-F15": ("ROBOTS_INDEX_CONFLICT", "diagnostic_only", 0),
    "OA-F16": ("APPROVAL_REQUIRED", "receipted", 1),
    "OA-F17": ("INSUFFICIENT_EVIDENCE", "blocked", 0),
    "OA-F18": ("NO_ACTION", "complete", 0),
}


@pytest.fixture
def client(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> TestClient:
    monkeypatch.setenv("FIXTURE_MODE_ONLY", "1")
    return TestClient(create_app(tmp_path / "oa.sqlite"))


def test_fails_closed(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("FIXTURE_MODE_ONLY", raising=False)
    with pytest.raises(RuntimeError, match="FIXTURE_MODE_ONLY"):
        create_app(":memory:")


def test_all_contracts_and_immutable_envelope() -> None:
    expected = {
        "Site",
        "SearchMetric",
        "GenAISearchMetric",
        "CrawlIndexObservation",
        "ContentPage",
        "EntityCoverage",
        "InternalLinkEdge",
        "CitationObservation",
        "CitationMetricEstimate",
        "EvidenceRecord",
        "ProvenanceRecord",
        "AuthorityOpportunity",
        "ChangeProposal",
        "ApprovalDecision",
        "DryRunReceipt",
        "MetricEvent",
        "ConnectorHealth",
    }
    assert set(CONTRACTS) == expected
    now = datetime.now(UTC)
    e = Envelope(
        id="x",
        site_id="s",
        run_id="r",
        observed_at=now,
        ingested_at=now,
        source_kind="fixture",
        source_ref="OA-F01",
        source_version="1",
        fresh_until=now,
        confidence=1,
    )
    with pytest.raises(ValidationError):
        e.confidence = 0.2
    with pytest.raises(ValidationError):
        Envelope(**{**e.model_dump(), "confidence": 1.1})
    with pytest.raises(ValidationError):
        Envelope(**{**e.model_dump(), "mode": "live"})


def test_canonical_hash_normalizes_utc_numbers_and_excludes_hash() -> None:
    a = {"at": "2026-01-01T00:00:00+00:00", "value": 1.0, "content_hash": "old"}
    b = {"value": 1, "at": "2026-01-01T00:00:00Z", "content_hash": "different"}
    assert canonical_hash(a) == canonical_hash(b)
    assert re.fullmatch(r"[0-9a-f]{64}", canonical_hash(a))


@given(st.integers(min_value=0, max_value=1000), st.integers(min_value=1, max_value=1000))
def test_search_metric_validation(clicks: int, impressions: int) -> None:
    kwargs = dict(
        date="2026-01-01",
        window="28d",
        key="/x",
        clicks=clicks,
        impressions=impressions,
        ctr=clicks / impressions,
        average_position=1.0,
        brand_class="nonbrand",
        search_type="web",
        completeness="final",
        aggregation_type="page",
    )
    if clicks <= impressions:
        assert SearchMetric(**kwargs).impressions == impressions
    else:
        with pytest.raises(ValidationError):
            SearchMetric(**kwargs)


def test_url_sanitization() -> None:
    assert (
        sanitize_url("https://user:pass@example.com/x?utm_source=a&ok=1&gclid=z#frag")
        == "https://example.com/x?ok=1"
    )
    with pytest.raises(ValueError):
        sanitize_url("https://not-example.org/x")


def test_fixture_oracle_exact_and_provenance(client: TestClient) -> None:
    for fixture_id, expected in EXPECTED.items():
        body = client.post("/api/v1/runs", json={"fixture_id": fixture_id}).json()["data"]
        assert (body["reason_code"], body["state"], len(body["proposals"])) == expected
        for opportunity in body["opportunities"]:
            assert opportunity["evidence_refs"] and opportunity["source_ref"] == fixture_id
            assert opportunity["evidence"] and opportunity["provenance"]
            assert {evidence["id"] for evidence in opportunity["evidence"]} == set(
                opportunity["evidence_refs"]
            )
            assert opportunity["content_hash"] == opportunity["provenance"][0]["content_hash"]
            assert opportunity["target_snapshot_hash"]
    listed = client.get("/api/v1/opportunities").json()["data"]
    assert listed == sorted(listed, key=lambda x: (-x["score"], x["id"]))


def test_fixture_specific_semantics(client: TestClient) -> None:
    runs = {
        fid: client.post("/api/v1/runs", json={"fixture_id": fid}).json()["data"]
        for fid in EXPECTED
    }
    assert runs["OA-F02"]["connector"]["status"] == "degraded"
    assert runs["OA-F03"]["approval_enabled"] is False
    assert runs["OA-F04"]["evidence_strength"] == "high"
    assert runs["OA-F05"]["counterevidence"]
    assert runs["OA-F06"]["forbidden_actions"] == ["merge", "redirect"]
    assert "missing relation" in runs["OA-F07"]["brief"].lower()
    assert len(runs["OA-F08"]["proposals"][0]["after"]["link_previews"]) == 3
    assert runs["OA-F08"]["external_writes"] == 0
    p10 = runs["OA-F10"]["proposals"][0]
    replay = client.post("/api/v1/runs", json={"fixture_id": "OA-F10"}).json()["data"]["proposals"][
        0
    ]
    assert (p10["proposal_hash"], p10["diff_hash"]) == (
        replay["proposal_hash"],
        replay["diff_hash"],
    )
    c = runs["OA-F12"]["citation_metric"]
    assert c["planned_count"] == 10 and c["valid_count"] == 6 and c["zero_citation_count"] == 4
    assert c["interval_upper"] - c["interval_lower"] > 0.4 and c["sample_gaps"]
    assert runs["OA-F13"]["connector"]["cache"] == "stale"
    assert runs["OA-F15"]["crawl"]["robots_allowed"] and runs["OA-F15"]["crawl"]["rendered_noindex"]
    assert runs["OA-F17"]["rendered_verification_required"]
    assert (
        runs["OA-F18"]["psi"]["scope"] == "origin" and runs["OA-F18"]["psi"]["fallback"] == "origin"
    )
    for fixture_id in ("OA-F11", "OA-F16"):
        assert runs[fixture_id]["receipt"]["network_calls"] == 0
        assert runs[fixture_id]["receipt"]["external_writes"] == 0
    duplicate = client.post("/api/v1/runs", json={"fixture_id": "OA-F16"}).json()["data"]
    assert duplicate["receipt"]["id"] == runs["OA-F16"]["receipt"]["id"]


def test_score_formula_exact() -> None:
    assert (
        priority_score(
            {
                "expected_authority_impact": 0.8,
                "business_priority": 0.9,
                "evidence_strength": 0.7,
                "urgency_or_decay": 0.6,
                "confidence": 0.8,
                "reversibility": 1,
                "effort_advantage": 0.5,
            }
        )
        == 78
    )


def test_gsc_fixture_normalization_preserves_shape_and_order() -> None:
    payload = {
        "aggregationType": "byPage",
        "dataState": "final",
        "nextPageToken": "fixture-page-2",
        "rows": [
            {"keys": ["/z"], "clicks": 2, "impressions": 10, "ctr": 0.2, "position": 3},
            {"keys": ["/a"], "clicks": 1, "impressions": 10, "ctr": 0.1, "position": 2},
        ],
    }
    normalized = normalize_gsc(payload)
    assert [row["keys"] for row in normalized["rows"]] == [["/a"], ["/z"]]
    assert normalized["aggregation_type"] == "byPage"
    assert normalized["completeness"] == "final"
    assert normalized["next_page_token"] == "fixture-page-2"


@pytest.mark.parametrize(
    "row",
    [
        {"keys": ["/x"], "clicks": 2, "impressions": 1, "ctr": 2, "position": 1},
        {"keys": ["/x"], "clicks": 0, "impressions": 1, "ctr": -1, "position": 1},
        {"keys": ["/x"], "clicks": 0, "impressions": 1, "ctr": 0, "position": None},
    ],
)
def test_gsc_fixture_normalization_rejects_malformed_rows(row: dict[str, object]) -> None:
    with pytest.raises(ValueError, match="DATA_MALFORMED"):
        normalize_gsc({"rows": [row]})


def test_full_fixture_pack_replay_is_byte_deterministic(client: TestClient) -> None:
    first = [
        client.post("/api/v1/runs", json={"fixture_id": fixture_id}).json()["data"]
        for fixture_id in EXPECTED
    ]
    assert client.post("/api/v1/demo/reset").status_code == 200
    replay = [
        client.post("/api/v1/runs", json={"fixture_id": fixture_id}).json()["data"]
        for fixture_id in EXPECTED
    ]
    assert replay == first
    assert [item["fixture_id"] for item in replay] == list(EXPECTED)


def test_api_envelope_routes_errors_and_no_dangerous_routes(client: TestClient) -> None:
    for path in ["health", "sites", "opportunities", "graph", "receipts", "metrics", "connectors"]:
        response = client.get(f"/api/v1/{path}")
        assert response.status_code == 200
        assert set(response.json()) == {
            "schema_version",
            "request_id",
            "generated_at",
            "mode",
            "data_freshness",
            "errors",
            "data",
        }
    assert client.get("/api/v1/runs/missing").status_code == 404
    paths = {route.path for route in client.app.routes}
    forbidden_segments = {"execute", "publish", "submit", "connect", "secret", "secrets"}
    assert not any(forbidden_segments.intersection(path.strip("/").split("/")) for path in paths)
    assert client.post("/api/v1/runs", json={"fixture_id": "OA-F99"}).status_code == 422
    assert client.get("/api/v1/pages/page-10").status_code == 404


def test_cors_localhost_only(client: TestClient) -> None:
    ok = client.options(
        "/api/v1/health",
        headers={"Origin": "http://localhost:3000", "Access-Control-Request-Method": "GET"},
    )
    bad = client.options(
        "/api/v1/health",
        headers={"Origin": "https://evil.example.com", "Access-Control-Request-Method": "GET"},
    )
    assert ok.headers["access-control-allow-origin"] == "http://localhost:3000"
    assert "access-control-allow-origin" not in bad.headers


def test_decision_receipt_idempotency_mismatch_expiry_revocation(client: TestClient) -> None:
    run = client.post("/api/v1/runs", json={"fixture_id": "OA-F10"}).json()["data"]
    p = run["proposals"][0]
    payload = {
        "approver": "Fixture Operator",
        "decision": "approve",
        "proposal_hash": p["proposal_hash"],
        "preview_hash": p["diff_hash"],
        "target_snapshot_hash": p["target_snapshot_hash"],
    }
    first = client.post(f"/api/v1/proposals/{p['id']}/decisions", json=payload)
    second = client.post(f"/api/v1/proposals/{p['id']}/decisions", json=payload)
    assert first.status_code == second.status_code == 200
    assert first.json()["data"]["receipt"]["id"] == second.json()["data"]["receipt"]["id"]
    assert (
        first.json()["data"]["receipt"]["network_calls"]
        == first.json()["data"]["receipt"]["external_writes"]
        == 0
    )
    assert len(client.get("/api/v1/receipts").json()["data"]) == 1
    for field in ["proposal_hash", "preview_hash", "target_snapshot_hash"]:
        invalid = dict(payload)
        invalid[field] = "0" * 64
        assert (
            client.post(f"/api/v1/proposals/{p['id']}/decisions", json=invalid).status_code == 409
        )
    # Lifecycle timestamps are persisted server state, never client-controlled bypasses.
    expired = dict(payload, expires_at=(datetime.now(UTC) - timedelta(seconds=1)).isoformat())
    revoked = dict(payload, revoked_at=datetime.now(UTC).isoformat())
    assert client.post(f"/api/v1/proposals/{p['id']}/decisions", json=expired).status_code == 422
    assert client.post(f"/api/v1/proposals/{p['id']}/decisions", json=revoked).status_code == 422


def test_changed_target_and_proposal_eligibility(client: TestClient) -> None:
    changed = client.post("/api/v1/runs", json={"fixture_id": "OA-F14"}).json()["data"]
    assert changed["decision_valid"] is False
    assert (
        client.post(
            "/api/v1/proposals", json={"opportunity_id": changed["opportunities"][0]["id"]}
        ).status_code
        == 409
    )


def test_concurrent_bootstrap_and_decision(tmp_path: Path) -> None:
    db = tmp_path / "concurrent.sqlite"
    stores: list[Store] = []
    threads = [threading.Thread(target=lambda: stores.append(Store(db))) for _ in range(8)]
    for t in threads:
        t.start()
    for t in threads:
        t.join()
    store = stores[0]
    proposal = store.bootstrap_proposal_for_test()
    results: list[str] = []

    def decide() -> None:
        results.append(store.decide(proposal, "Fixture Operator", "approve")[1]["id"])

    threads = [threading.Thread(target=decide) for _ in range(8)]
    for t in threads:
        t.start()
    for t in threads:
        t.join()
    assert len(set(results)) == 1 and store.count("receipts") == 1 and store.count("decisions") == 1


def test_append_only_and_receipt_failure(tmp_path: Path) -> None:
    store = Store(tmp_path / "append.sqlite")
    store.run_fixture("OA-F01")
    with pytest.raises(sqlite3.DatabaseError):
        store.connection.execute("UPDATE runs SET payload='x'")
    proposal = store.bootstrap_proposal_for_test()
    store.fail_receipt_persistence = True
    with pytest.raises(RuntimeError, match="blocked"):
        store.decide(proposal, "Fixture Operator", "approve")
    assert store.count("receipts") == 0 and store.count("decisions") == 0


def test_network_guard(monkeypatch: pytest.MonkeyPatch) -> None:
    import socket

    from app.safety import install_network_guard

    install_network_guard()
    with pytest.raises(RuntimeError, match="disabled"):
        socket.create_connection(("example.com", 443))


def test_reset_and_secret_pii_scan(client: TestClient) -> None:
    client.post("/api/v1/runs", json={"fixture_id": "OA-F10"})
    assert client.post("/api/v1/demo/reset").status_code == 200
    root = Path(__file__).parents[2]
    forbidden = re.compile(
        r"(?i)(api[_-]?key\s*[:=]\s*['\"][^'\"]+|bearer\s+[a-z0-9._-]{16,}|\b\d{3}-\d{2}-\d{4}\b)"
    )
    source_paths = [p for p in (root / "backend").rglob("*.py") if ".venv" not in p.parts]
    for path in source_paths + list((root / "fixtures").rglob("*.json")):
        assert not forbidden.search(path.read_text()), path


def test_fixture_pack_is_answer_free_and_diagnosis_is_derived() -> None:
    pack_path = Path(__file__).parents[2] / "fixtures/organic_authority/fixtures.json"
    raw = json.loads(pack_path.read_text())
    forbidden_keys = {
        "reason",
        "reason_code",
        "diagnosis_type",
        "state",
        "proposal",
        "metadata_defective",
        "input_expired",
        "weak_inbound",
        "citation_low_stability",
        "approval_request",
        "connector_available",
        "malformed_metric",
        "canonical_consistent",
        "weak_signal_count",
        "evidence_count",
    }
    forbidden_values = {reason for reason, _, _ in EXPECTED.values()} | {
        state for _, state, _ in EXPECTED.values()
    }

    def inspect(value: object) -> None:
        if isinstance(value, dict):
            assert not forbidden_keys.intersection(value)
            for nested in value.values():
                inspect(nested)
        elif isinstance(value, list):
            for nested in value:
                inspect(nested)
        elif isinstance(value, str):
            assert value not in forbidden_values

    inspect(raw["fixtures"])
    scenarios = load_fixture_pack(pack_path)
    assert len(scenarios) == 18
    assert derive_scenario(scenarios[9]).reason_code == "METADATA_OPPORTUNITY"


def test_decisive_raw_input_mutations_change_all_18_diagnoses() -> None:
    scenarios = {scenario.id: scenario for scenario in load_fixture_pack()}

    def mutate(scenario: FixtureScenario) -> FixtureScenario:
        raw = scenario.model_dump(mode="json")
        observations = raw["observations"]
        fixture_id = raw["id"]
        if fixture_id in {"OA-F01", "OA-F18"}:
            observations["metric_rows"] = [{"clicks": 2, "impressions": 1, "ctr": 2, "position": 0}]
        elif fixture_id == "OA-F02":
            observations["metric_rows"][0].update(clicks=1, impressions=2, ctr=0.5, position=2)
        elif fixture_id == "OA-F03":
            raw["fresh_until"] = "2027-01-01T00:00:00Z"
        elif fixture_id == "OA-F04":
            observations["crawl_fetches"][0]["priority_rank"] = 20
        elif fixture_id == "OA-F05":
            observations["search_windows"][1]["clicks"] = 90
        elif fixture_id == "OA-F06":
            observations["demand_pages"][1]["intent_label"] = "buy"
        elif fixture_id == "OA-F07":
            observations["entity_triples_observed"].append(
                deepcopy(observations["entity_triples_expected"][0])
            )
        elif fixture_id == "OA-F08":
            observations["target_inbound_links"] = 1
        elif fixture_id == "OA-F09":
            observations["crawl_fetches"].append(
                {"url": "https://example.com/another", "http_status": 404}
            )
        elif fixture_id == "OA-F10":
            raw["page"]["meta"] = "Observed complete description"
        elif fixture_id in {"OA-F11", "OA-F16"}:
            observations["approval_events"][0]["event_type"] = "operator_viewed_preview"
        elif fixture_id == "OA-F12":
            observations["citation_samples"] = []
        elif fixture_id == "OA-F13":
            observations["source_fetches"][0]["http_status"] = 200
        elif fixture_id == "OA-F14":
            observations["approval_events"][0]["target_hash_observed"] = "snapshot-before"
        elif fixture_id == "OA-F15":
            observations["crawl_fetches"][0]["rendered_directives"] = []
        elif fixture_id == "OA-F17":
            observations["schema_extracts"][1]["type"] = "Article"
        return FixtureScenario.model_validate(raw)

    for fixture_id, scenario in scenarios.items():
        assert derive_scenario(mutate(scenario)).reason_code != EXPECTED[fixture_id][0], fixture_id


def test_zero_impression_metric_and_wilson_derivation() -> None:
    metric = SearchMetric(
        date="2026-01-01",
        window="28d",
        key="/zero",
        clicks=0,
        impressions=0,
        ctr=0,
        average_position=1,
        brand_class="nonbrand",
        search_type="web",
        completeness="final",
        aggregation_type="page",
    )
    assert metric.ctr == 0
    lower, upper = wilson_interval(2, 6)
    assert lower == pytest.approx(0.0968, abs=0.0001)
    assert upper == pytest.approx(0.7000, abs=0.0001)


def test_unknown_pages_graph_observations_and_real_filters(client: TestClient) -> None:
    client.post("/api/v1/runs", json={"fixture_id": "OA-F10"})
    assert client.get("/api/v1/pages/missing").status_code == 404
    page = client.get("/api/v1/pages/page-oa-f10").json()["data"]
    assert page["search"] and page["evidence"] and page["provenance"]
    graph = client.get("/api/v1/graph").json()["data"]
    assert any(node["id"] == "page-oa-f10" for node in graph["nodes"])
    assert client.get("/api/v1/opportunities?freshness=fresh").json()["data"]
    assert client.get("/api/v1/opportunities?freshness=stale").json()["data"] == []


def test_all_errors_are_enveloped(client: TestClient) -> None:
    for response in (
        client.post("/api/v1/runs", json={}),
        client.get("/api/v1/not-a-route"),
        client.get("/api/v1/pages/missing"),
    ):
        assert response.status_code in {404, 422}
        assert set(response.json()) == {
            "schema_version",
            "request_id",
            "generated_at",
            "mode",
            "data_freshness",
            "errors",
            "data",
        }
        assert response.json()["errors"] and response.json()["data"] is None


def test_diff_reconstructible_and_hash_binds_approval_fields(client: TestClient) -> None:
    proposal = client.post("/api/v1/runs", json={"fixture_id": "OA-F10"}).json()["data"][
        "proposals"
    ][0]
    diff = client.get(f"/api/v1/proposals/{proposal['id']}/diff").json()["data"]
    assert diff["changed_fields"] == {
        key: {"before": proposal["before"].get(key), "after": proposal["after"].get(key)}
        for key in sorted(set(proposal["before"]) | set(proposal["after"]))
        if proposal["before"].get(key) != proposal["after"].get(key)
    }
    expected_hash = canonical_hash(proposal_hash_basis(proposal))
    assert expected_hash == proposal["proposal_hash"]
    mutators = (
        lambda p: p.__setitem__("target_snapshot_hash", "changed-target"),
        lambda p: p.__setitem__("proposal_version", "2"),
        lambda p: p.__setitem__("score_version", "changed-score"),
        lambda p: p.__setitem__("threshold_version", "changed-threshold"),
        lambda p: p.__setitem__("policy_version", "changed-policy"),
        lambda p: p.__setitem__("policy_hash", "changed-policy-hash"),
        lambda p: p["before"].__setitem__("title", "changed-before"),
        lambda p: p["after"].__setitem__("title", "changed-after"),
        lambda p: p.__setitem__("diff_hash", "changed-diff"),
        lambda p: p.__setitem__("expected_metric", "changed-metric"),
        lambda p: p.__setitem__("side_effects", ["changed-side-effect"]),
        lambda p: p.__setitem__("rollback_plan", "changed-rollback"),
        lambda p: p.__setitem__("expires_at", "2026-12-31T00:00:00Z"),
        lambda p: p["evidence"][0].__setitem__("content_hash", "changed-evidence"),
        lambda p: p["provenance"][0].__setitem__("content_hash", "changed-source"),
    )
    for mutate in mutators:
        changed = deepcopy(proposal)
        mutate(changed)
        assert canonical_hash(proposal_hash_basis(changed)) != expected_hash


def test_policy_drift_and_decision_state_machine(tmp_path: Path) -> None:
    rejected_store = Store(tmp_path / "rejected.sqlite")
    rejected = rejected_store.bootstrap_proposal_for_test()
    decision, receipt = rejected_store.decide(rejected, "Fixture Operator", "reject", "No")
    assert decision["decision"] == "reject" and receipt is None
    assert rejected_store.count("receipts") == 0
    with pytest.raises(ValueError, match="terminal decision"):
        rejected_store.decide(rejected, "Fixture Operator", "approve", "Changed mind")

    held_store = Store(tmp_path / "held.sqlite")
    held = held_store.bootstrap_proposal_for_test()
    hold, hold_receipt = held_store.decide(held, "Fixture Operator", "hold", "Needs review")
    assert hold["decision"] == "hold" and hold_receipt is None
    approved, approval_receipt = held_store.decide(
        held, "Fixture Operator", "approve", "Review complete"
    )
    assert approved["decision"] == "approve" and approval_receipt is not None
    assert held_store.count("decisions") == 2 and held_store.count("receipts") == 1

    event = held_store.revoke_decision(approved["id"], "Fixture Operator", "Withdrawn")
    assert event["decision_id"] == approved["id"]
    with pytest.raises(ValueError, match="revoked"):
        held_store.validate_receipt(approval_receipt["id"])

    drift_store = Store(tmp_path / "policy.sqlite")
    drifted = deepcopy(drift_store.bootstrap_proposal_for_test())
    drifted["policy_hash"] = "old-policy"
    drifted["proposal_hash"] = canonical_hash(proposal_hash_basis(drifted))
    assert drifted["policy_hash"] != current_policy_hash()
    with pytest.raises(ValueError, match="POLICY_CHANGED"):
        drift_store.decide(drifted, "Fixture Operator", "approve")

    expired_decision = deepcopy(approved)
    expired_decision["id"] = "decision-expired-fixture"
    expired_decision["expires_at"] = (datetime.now(UTC) - timedelta(seconds=1)).isoformat()
    held_store.insert("decisions", expired_decision)
    expired_receipt = deepcopy(approval_receipt)
    expired_receipt["id"] = "receipt-expired-fixture"
    expired_receipt["decision_id"] = expired_decision["id"]
    held_store.insert("receipts", expired_receipt)
    with pytest.raises(ValueError, match="expired"):
        held_store.validate_receipt(expired_receipt["id"])


def test_decision_reason_time_drift_and_reset_audit_preservation(client: TestClient) -> None:
    run = client.post("/api/v1/runs", json={"fixture_id": "OA-F10"}).json()["data"]
    proposal = run["proposals"][0]
    payload = {
        "approver": "Fixture Operator",
        "decision": "approve",
        "reason": "Reviewed evidence",
        "proposal_hash": proposal["proposal_hash"],
        "preview_hash": proposal["diff_hash"],
        "target_snapshot_hash": proposal["target_snapshot_hash"],
    }
    decided = client.post(f"/api/v1/proposals/{proposal['id']}/decisions", json=payload).json()[
        "data"
    ]
    assert decided["decision"]["reason"] == "Reviewed evidence"
    assert decided["decision"]["decided_at"]
    store = client.app.state.store
    store.invalidate_target(proposal["id"], canonical_hash({"changed": True}))
    assert (
        client.post(f"/api/v1/proposals/{proposal['id']}/decisions", json=payload).status_code
        == 409
    )
    receipt_id = decided["receipt"]["id"]
    client.post("/api/v1/demo/reset")
    assert any(item["id"] == receipt_id for item in client.get("/api/v1/receipts").json()["data"])
    assert len(client.get("/api/v1/opportunities").json()["data"]) > 0


def test_new_proposal_version_cannot_collide_with_old_decision(tmp_path: Path) -> None:
    store = Store(tmp_path / "decision-version.sqlite")
    original = store.bootstrap_proposal_for_test()
    first, _ = store.decide(original, "Fixture Operator", "approve", "Version test")
    revised = deepcopy(original)
    revised["id"] = f"{original['id']}-v2"
    revised["proposal_version"] = "2"
    revised["proposal_hash"] = canonical_hash(proposal_hash_basis(revised))
    second, _ = store.decide(revised, "Fixture Operator", "approve", "Version test")
    assert second["proposal_id"] == revised["id"]
    assert second["id"] != first["id"]


def test_reset_survives_revoked_seeded_decision(tmp_path: Path) -> None:
    store = Store(tmp_path / "revoked-reset.sqlite")
    seeded = store.run_fixture("OA-F11")
    store.revoke_decision(seeded["decision"]["id"], "Fixture Operator", "Fixture revocation")
    store.reset()
    assert store.count("runs") == 18
    assert store.count("revocations") == 1
    replayed = store.get("runs", "run-oa-f11")
    assert replayed is not None
    assert replayed["reason_code"] == "APPROVAL_REVOKED"
    assert replayed["state"] == "revoked"
    assert replayed["receipt"] is None


def test_seeded_fixture_is_deterministic_across_clean_databases(tmp_path: Path) -> None:
    first = Store(tmp_path / "first.sqlite").run_fixture("OA-F11")
    second = Store(tmp_path / "second.sqlite").run_fixture("OA-F11")
    assert first == second


def test_page_projection_uses_observed_normalized_shapes(client: TestClient) -> None:
    for fixture_id in ("OA-F01", "OA-F07", "OA-F08", "OA-F12", "OA-F15"):
        assert client.post("/api/v1/runs", json={"fixture_id": fixture_id}).status_code == 200
    empty = client.get("/api/v1/pages/page-oa-f01").json()["data"]
    assert empty["index"] is None
    assert empty["entities"] == [] and empty["links"] == [] and empty["citations"] == []
    index = client.get("/api/v1/pages/page-oa-f15").json()["data"]["index"]
    assert index == {
        "observed": True,
        "indexed": False,
        "index_verdict": "unknown",
        "robots_allowed": True,
        "rendered_noindex": True,
        "http_status": 200,
    }
    entity = client.get("/api/v1/pages/page-oa-f07").json()["data"]["entities"]
    assert entity[0]["subject"] == "widget" and entity[0]["relation_present"] is True
    link = client.get("/api/v1/pages/page-oa-f08").json()["data"]["links"][0]
    assert link["valid_sources"] == 3 and link["total_sources"] == 3
    citation = client.get("/api/v1/pages/page-oa-f12").json()["data"]["citations"][0]
    assert citation["valid"] == 6 and citation["owned"] == 2 and citation["total"] == 10


def test_graph_contains_only_observed_entity_relations(client: TestClient) -> None:
    client.post("/api/v1/runs", json={"fixture_id": "OA-F01"})
    client.post("/api/v1/runs", json={"fixture_id": "OA-F07"})
    graph = client.get("/api/v1/graph").json()["data"]
    assert graph["edges"] == [
        {"source": "widget", "target": "steel", "relation": "has_material"},
        {"source": "widget", "target": "testing", "relation": "used_for"},
    ]
    assert all(edge["source"] != "page-oa-f01" for edge in graph["edges"])


def test_receipt_validation_recomputes_integrity(tmp_path: Path) -> None:
    store = Store(tmp_path / "receipt-integrity.sqlite")
    proposal = store.bootstrap_proposal_for_test()
    _, receipt = store.decide(proposal, "Fixture Operator", "approve", "Integrity test")
    assert receipt is not None
    assert store.validate_receipt(receipt["id"])["id"] == receipt["id"]
    corrupt = deepcopy(receipt)
    corrupt["id"] = "receipt-corrupt"
    corrupt["after_hash"] = "corrupt"
    store.insert("receipts", corrupt)
    with pytest.raises(ValueError, match="receipt integrity"):
        store.validate_receipt(corrupt["id"])
