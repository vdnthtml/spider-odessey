import json

from x_content_os.engine import XContentEngine

from .helpers import build_complete_loop


def test_canonical_audit_validates_all_six_entities(tmp_path):
    engine, _, _, _ = build_complete_loop(tmp_path / "state", tmp_path / "vault")
    result = engine.audit(record_run=False)
    assert result["ok"] is True
    assert all(result["counts"][name] >= 1 for name in result["counts"])
    assert "decision_exact_analytics_evidence_closure_and_confidence" in result["coverage"]
    assert "projection_receipt_identity_hash_and_semantic_integrity" in result["coverage"]


def test_original_adversarial_legacy_fixture_no_longer_false_greens(tmp_path):
    state = tmp_path / "state"
    engine = XContentEngine(state)
    engine.initialize()
    fixtures = {
        "sources.jsonl": [
            {
                "id": "XS-bad",
                "title": "bad",
                "origin": "owner_voice",
                "thesis": "thought",
                "proof": "   ",
                "audience": "a",
                "pillar": "p",
                "owner_approved": True,
                "digest": "0" * 64,
            }
        ],
        "experiments.jsonl": [
            {
                "id": "XE-bad",
                "source_id": "XS-bad",
                "source_digest": "0" * 64,
                "routes": [{"id": "route_1"}, {"id": "route_2"}, {"id": "route_3"}],
                "champion_route_id": "route_1",
                "status": "published",
            }
        ],
        "publications.jsonl": [
            {
                "id": "XP-1",
                "experiment_id": "XE-bad",
                "x_post_id": "111",
                "x_url": "https://x.com/v/status/999",
                "published_at": "2026-99-99 nope",
            },
            {
                "id": "XP-2",
                "experiment_id": "XE-bad",
                "x_post_id": "222",
                "x_url": "https://x.com/v/status/222",
                "published_at": "2026-07-22T10:00:00Z",
            },
        ],
        "analytics.jsonl": [
            {"id": "XA-1", "publication_id": "XP-2", "captured_at": "bad"},
            {"id": "XA-2", "publication_id": "XP-2", "captured_at": "bad"},
        ],
        "outcome_reviews.jsonl": [
            {"id": "XR-1", "publication_id": "XP-1", "experiment_id": "XE-bad"}
        ],
        "decisions.jsonl": [
            {
                "id": "XD-1",
                "experiment_id": "XE-bad",
                "publication_id": "XP-2",
                "confidence": "medium",
            }
        ],
    }
    for filename, rows in fixtures.items():
        (state / filename).write_text(
            "".join(json.dumps(row, sort_keys=True) + "\n" for row in rows),
            encoding="utf-8",
        )
    result = engine.audit(record_run=False)
    assert result["audit_ok"] is False
    assert result["counts"] == {
        "source": 1,
        "experiment": 1,
        "publication": 2,
        "analytics": 2,
        "outcome_review": 1,
        "decision": 1,
    }


def test_broken_outcome_review_reference_fails_audit(tmp_path):
    engine, _, _, _ = build_complete_loop(tmp_path / "state", tmp_path / "vault")
    path = tmp_path / "state" / "outcome_reviews.jsonl"
    row = json.loads(path.read_text(encoding="utf-8").strip())
    row["analytics_ids"] = ["XA-missing"]
    path.write_text(json.dumps(row) + "\n", encoding="utf-8")
    result = engine.audit(record_run=False)
    assert result["ok"] is False
    assert any("analytics not found" in error for error in result["errors"])


def test_unsupported_decision_confidence_fails_audit(tmp_path):
    engine, _, _, _ = build_complete_loop(tmp_path / "state", tmp_path / "vault")
    path = tmp_path / "state" / "decisions.jsonl"
    row = json.loads(path.read_text(encoding="utf-8").strip())
    row["confidence"] = "medium"
    path.write_text(json.dumps(row) + "\n", encoding="utf-8")
    result = engine.audit(record_run=False)
    assert result["ok"] is False
    assert any("confidence is unsupported" in error for error in result["errors"])
