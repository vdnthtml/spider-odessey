import json
from pathlib import Path

import pytest

from x_content_os.engine import XContentEngine
from x_content_os.migrations import (
    migration_status,
    project_legacy_record,
    transform_legacy_record,
)

from .helpers import analytics_payload, build_to_publication, source_payload


def test_blank_proof_after_trimming_fails(tmp_path):
    payload = source_payload()
    payload["proof"] = " \n\t "
    with pytest.raises(ValueError, match="proof"):
        XContentEngine(tmp_path).add_source(payload)


def test_analytics_with_invalid_scope_fails(tmp_path):
    engine = XContentEngine(tmp_path)
    _, _, _, publication = build_to_publication(engine)
    payload = analytics_payload(publication["id"])
    payload["scope"] = "viral_total"
    with pytest.raises(ValueError, match="scope"):
        engine.add_analytics(payload)


def test_unknown_metrics_remain_unknown_when_unavailable(tmp_path):
    engine = XContentEngine(tmp_path)
    _, _, _, publication = build_to_publication(engine)
    payload = analytics_payload(publication["id"])
    for key in tuple(payload):
        if key in {"impressions", "replies", "reposts", "bookmarks", "follows"}:
            payload.pop(key)
    payload["quality"] = "unavailable"
    row = engine.add_analytics(payload)
    assert all(value is None for value in row["metrics"].values())


def test_legacy_lineage_defaults_to_demo_only(tmp_path):
    legacy = source_payload()
    legacy["id"] = "XS-legacy"
    legacy.pop("environment_class")
    projected = project_legacy_record(
        legacy, entity="source", deterministic_timestamp=legacy["created_at"]
    )
    assert projected["environment_class"] == "demo"
    assert projected["legacy_environment_defaulted"] is True
    assert migration_status(projected) == "canonical_demo"
    XContentEngine(tmp_path)._validate_source(projected)
    with pytest.raises(ValueError, match="environment"):
        XContentEngine(tmp_path, "real").add_source(source_payload("demo"))


def test_verified_analytics_cannot_fabricate_all_unknown_as_zero(tmp_path):
    engine = XContentEngine(tmp_path)
    _, _, _, publication = build_to_publication(engine)
    payload = analytics_payload(publication["id"])
    for key in tuple(payload):
        if key in {"impressions", "replies", "reposts", "bookmarks", "follows"}:
            payload.pop(key)
    with pytest.raises(ValueError, match="known metric"):
        engine.add_analytics(payload)


def test_legacy_decision_migration_does_not_invent_confidence_or_evidence():
    with pytest.raises(ValueError, match="confidence"):
        transform_legacy_record(
            "decision",
            {
                "id": "XD-legacy-v1",
                "version": 1,
                "experiment_id": "XE-legacy",
                "publication_id": "XP-legacy",
                "outcome_review_id": "XR-legacy",
            },
            deterministic_timestamp="2026-07-23T10:00:00Z",
        )


def test_schema_manifest_covers_six_entities_and_durable_receipts():
    root = Path(__file__).resolve().parents[1]
    schema = json.loads((root / "config/schemas/xos-v2.schema.json").read_text(encoding="utf-8"))
    assert schema["version"] == "2.0.0"
    assert set(schema["$defs"]) >= {
        "source",
        "experiment",
        "publication",
        "analytics",
        "outcomeReview",
        "decision",
        "approval",
        "projectionReceipt",
        "auditRun",
    }
