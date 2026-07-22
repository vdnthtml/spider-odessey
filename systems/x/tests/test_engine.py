import json
from pathlib import Path

import pytest

from x_content_os.dystopia import sync_cycle
from x_content_os.engine import XContentEngine


def source_payload():
    return {
        "title": "A real operator observation",
        "origin": "owner_voice",
        "thesis": "Distribution compounds when the evidence and the voice stay connected.",
        "proof": "LP-001 closed with a retained review; LP-002 has an immutable publication identity.",
        "implication": "Ship account-local experiments, not generic platform folklore.",
        "tension": "Most content systems optimize the draft and forget the learning loop.",
        "question": "What does your next post know about your last one?",
        "audience": "founders building AI-native operating systems",
        "pillar": "agentic systems",
        "owner_approved": True,
        "evidence_ids": ["LI-LP-001", "LI-LP-002"],
    }


def build_to_publication(engine: XContentEngine):
    source = engine.add_source(source_payload())
    experiment = engine.create_experiment(source["id"], "route format", "A proof thread will create deeper intent than a standalone claim.")
    engine.select_champion(experiment["id"], "route_2")
    publication = engine.record_publication({
        "experiment_id": experiment["id"],
        "x_post_id": "1234567890",
        "x_url": "https://x.com/vedant/status/1234567890",
        "published_at": "2026-07-22T10:00:00+05:30",
        "final_text": "Approved final",
        "format": "thread",
        "thread_segments": [
            {"position": 1, "post_id": "1234567890", "url": "https://x.com/vedant/status/1234567890", "text": "Approved final"},
            {"position": 2, "post_id": "1234567891", "url": "https://x.com/vedant/status/1234567891", "text": "Evidence and payoff"},
        ],
        "manual_approved": True,
    })
    return source, experiment, publication


def test_source_requires_explicit_approval(tmp_path):
    engine = XContentEngine(tmp_path)
    payload = source_payload()
    payload["owner_approved"] = False
    with pytest.raises(ValueError, match="owner-approved"):
        engine.add_source(payload)


def test_experiment_has_exactly_three_materially_different_routes(tmp_path):
    engine = XContentEngine(tmp_path)
    source = engine.add_source(source_payload())
    experiment = engine.create_experiment(source["id"], "format", "Threads may increase continuation.")
    assert [route["format"] for route in experiment["routes"]] == ["standalone", "thread", "reply"]
    assert engine.audit()["ok"] is True


def test_publication_requires_human_champion(tmp_path):
    engine = XContentEngine(tmp_path)
    source = engine.add_source(source_payload())
    experiment = engine.create_experiment(source["id"], "format", "Test")
    with pytest.raises(ValueError, match="champion"):
        engine.record_publication({
            "experiment_id": experiment["id"],
            "x_post_id": "123",
            "x_url": "https://x.com/v/status/123",
            "published_at": "2026-07-22T10:00:00Z",
            "final_text": "Final",
            "manual_approved": True,
        })


def test_thread_publication_requires_exact_ordered_segment_identity(tmp_path):
    engine = XContentEngine(tmp_path)
    source = engine.add_source(source_payload())
    experiment = engine.create_experiment(source["id"], "format", "Test")
    engine.select_champion(experiment["id"], "route_2")
    with pytest.raises(ValueError, match="thread_segments"):
        engine.record_publication({
            "experiment_id": experiment["id"],
            "x_post_id": "123",
            "x_url": "https://x.com/v/status/123",
            "published_at": "2026-07-22T10:00:00Z",
            "final_text": "Thread root",
            "format": "thread",
            "manual_approved": True,
        })


def test_unknown_metrics_remain_null_and_decision_is_gated(tmp_path):
    engine = XContentEngine(tmp_path)
    _, experiment, publication = build_to_publication(engine)
    analytics = engine.add_analytics({
        "publication_id": publication["id"],
        "checkpoint": "1h",
        "captured_at": "2026-07-22T11:00:00+05:30",
        "source": "owner_export",
        "quality": "verified",
        "impressions": 500,
        "likes": 12,
        "replies": 2,
    })
    assert analytics["metrics"]["bookmarks"] is None
    with pytest.raises(ValueError, match="Outcome Review"):
        engine.create_decision(experiment["id"])


def test_complete_cycle_creates_bounded_decision_and_dystopia_receipt(tmp_path):
    engine = XContentEngine(tmp_path / "state")
    _, experiment, publication = build_to_publication(engine)
    for checkpoint, captured, impressions, replies in (
        ("1h", "2026-07-22T11:00:00+05:30", 500, 2),
        ("24h", "2026-07-23T10:00:00+05:30", 2500, 11),
    ):
        engine.add_analytics({
            "publication_id": publication["id"],
            "checkpoint": checkpoint,
            "captured_at": captured,
            "source": "owner_export",
            "quality": "verified",
            "impressions": impressions,
            "replies": replies,
            "reposts": 4,
            "bookmarks": None,
            "follows": 3,
        })
    engine.add_outcome_review({
        "publication_id": publication["id"],
        "worked": "Specific proof generated relevant founder replies.",
        "failed": "The final post did not expose the artifact itself.",
        "unexpected": "Two replies asked for the ledger.",
        "audience_fit": "strong",
        "reviewed_by": "Vedant",
    })
    decision = engine.create_decision(experiment["id"])
    assert decision["confidence"] == "medium"
    assert "not an algorithm score" in decision["because"]
    assert "Account-local" in decision["claim_boundary"]

    vault = tmp_path / "Dystopia"
    vault.mkdir()
    (vault / "AGENTS.md").write_text("# Test", encoding="utf-8")
    receipt = sync_cycle(engine, experiment["id"], vault)
    assert receipt["created"] is True
    note = Path(receipt["path"]).read_text(encoding="utf-8")
    assert "X Agentic System" in note
    assert decision["because"] in note
