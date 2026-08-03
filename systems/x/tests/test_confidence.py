import pytest

from x_content_os.engine import XContentEngine

from .helpers import T24, add_review, analytics_payload, build_to_publication


def test_duplicate_analytics_do_not_raise_distinct_publication_confidence(tmp_path):
    engine = XContentEngine(tmp_path)
    _, experiment, _, publication = build_to_publication(engine)
    first = engine.add_analytics(analytics_payload(publication["id"]))
    duplicate = engine.add_analytics(analytics_payload(publication["id"]))
    assert duplicate["id"] == first["id"]
    changed = analytics_payload(publication["id"])
    changed["impressions"] = 2600
    changed["correction_of_id"] = first["id"]
    correction = engine.add_analytics(changed)
    add_review(engine, publication, [first["id"], correction["id"]])
    decision = engine.create_decision(experiment["id"], created_at=T24)
    assert decision["distinct_publication_count"] == 1
    assert decision["analytics_snapshot_count"] == 2
    assert decision["deduplicated_observation_count"] == 1
    assert decision["confidence"] == "low"


def test_unsupported_requested_confidence_fails(tmp_path):
    engine = XContentEngine(tmp_path)
    _, experiment, _, publication = build_to_publication(engine)
    analytics = engine.add_analytics(analytics_payload(publication["id"]))
    add_review(engine, publication, [analytics["id"]])
    with pytest.raises(ValueError, match="unsupported"):
        engine.create_decision(experiment["id"], requested_confidence="medium")
