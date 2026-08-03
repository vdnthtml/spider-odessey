from pathlib import Path

import pytest

from x_content_os.dystopia import sync_cycle
from x_content_os.engine import XContentEngine
from x_content_os.validation import NO_MEDIA_MANIFEST

from .helpers import (
    T24,
    add_review,
    analytics_payload,
    build_to_champion,
    build_to_publication,
    source_payload,
    thread_segments,
)


def test_source_requires_explicit_approval(tmp_path):
    engine = XContentEngine(tmp_path)
    payload = source_payload()
    payload["owner_approved"] = False
    with pytest.raises(ValueError, match="owner-approved"):
        engine.add_source(payload)


def test_experiment_has_exactly_three_materially_different_routes(tmp_path):
    engine = XContentEngine(tmp_path)
    source = engine.add_source(source_payload())
    experiment = engine.create_experiment(
        source["id"], "format", "Threads may increase continuation."
    )
    assert [route["format"] for route in experiment["routes"]] == [
        "standalone",
        "thread",
        "reply",
    ]
    assert all(route["route_class"] == "fixed_template" for route in experiment["routes"])
    assert engine.audit(record_run=False)["ok"] is False


def test_publication_requires_human_champion(tmp_path):
    engine = XContentEngine(tmp_path)
    source = engine.add_source(source_payload())
    experiment = engine.create_experiment(source["id"], "format", "Test")
    with pytest.raises(ValueError, match="lifecycle"):
        engine.create_approval(
            {
                "experiment_id": experiment["id"],
                "selected_route_id": "route_1",
                "final_text": "Final",
                "media_manifest": NO_MEDIA_MANIFEST,
                "approver": "Vedant",
                "policy_version": "P02-v1",
                "approved_at": "2026-07-22T10:00:00Z",
            }
        )


def test_thread_publication_requires_exact_ordered_segment_identity(tmp_path):
    engine = XContentEngine(tmp_path)
    _, experiment = build_to_champion(engine)
    segments = thread_segments()
    approval = engine.create_approval(
        {
            "experiment_id": experiment["id"],
            "selected_route_id": "route_2",
            "final_text": "Approved final",
            "thread_segments": segments,
            "media_manifest": NO_MEDIA_MANIFEST,
            "approver": "Vedant",
            "policy_version": "P02-v1",
            "approved_at": "2026-07-22T10:00:00Z",
        }
    )
    bad = list(reversed(segments))
    with pytest.raises(ValueError, match="positions"):
        engine.record_publication(
            {
                "experiment_id": experiment["id"],
                "selected_route_id": "route_2",
                "x_post_id": "1234567890",
                "x_url": "https://x.com/vedant/status/1234567890",
                "published_at": "2026-07-22T10:00:00Z",
                "final_text": "Approved final",
                "format": "thread",
                "thread_segments": bad,
                "media_manifest": NO_MEDIA_MANIFEST,
                "approval_id": approval["id"],
            }
        )


def test_unknown_metrics_remain_null_and_decision_is_gated(tmp_path):
    engine = XContentEngine(tmp_path)
    _, experiment, _, publication = build_to_publication(engine)
    analytics = engine.add_analytics(analytics_payload(publication["id"]))
    assert analytics["metrics"]["bookmarks"] is None
    with pytest.raises(ValueError, match="Outcome Review"):
        engine.create_decision(experiment["id"])


def test_complete_cycle_creates_bounded_decision_and_dystopia_receipt(tmp_path):
    engine = XContentEngine(tmp_path / "state")
    _, experiment, _, publication = build_to_publication(engine)
    first = engine.add_analytics(analytics_payload(publication["id"]))
    second = engine.add_analytics(
        analytics_payload(publication["id"], checkpoint="24h", captured_at=T24)
    )
    add_review(engine, publication, [first["id"], second["id"]])
    decision = engine.create_decision(experiment["id"], created_at=T24)
    assert decision["confidence"] == "low"
    assert decision["distinct_publication_count"] == 1
    assert "not an algorithm score" in decision["because"]
    assert "Account-local" in decision["claim_boundary"]

    vault = tmp_path / "Dystopia"
    vault.mkdir()
    (vault / "AGENTS.md").write_text("# Test", encoding="utf-8")
    receipt = sync_cycle(engine, experiment["id"], vault, T24)
    assert receipt["created"] is True
    note = Path(receipt["path"]).read_text(encoding="utf-8")
    assert "X Agentic System" in note
    assert decision["id"] in note
