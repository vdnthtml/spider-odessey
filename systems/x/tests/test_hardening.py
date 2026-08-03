import json

import pytest

from x_content_os.dystopia import sync_cycle
from x_content_os.engine import XContentEngine
from x_content_os.migrations import migrate_legacy_record
from x_content_os.validation import NO_MEDIA_MANIFEST, semantic_digest

from .helpers import (
    T0,
    T24,
    add_review,
    analytics_payload,
    build_complete_loop,
    build_to_publication,
    thread_segments,
)


def test_decision_evidence_closes_exact_review_analytics(tmp_path):
    engine = XContentEngine(tmp_path)
    _, experiment, _, publication = build_to_publication(engine)
    supporting = engine.add_analytics(analytics_payload(publication["id"]))
    unrelated_payload = analytics_payload(
        publication["id"], checkpoint="24h", captured_at=T24
    )
    unrelated = engine.add_analytics(unrelated_payload)
    add_review(engine, publication, [supporting["id"]])
    decision = engine.create_decision(experiment["id"], created_at=T24)

    assert decision["analytics_evidence_ids"] == [supporting["id"]]
    assert decision["analytics_evidence_digests"] == {
        supporting["id"]: supporting["record_digest"]
    }
    assert unrelated["id"] not in decision["evidence_ids"]
    assert decision["analytics_snapshot_count"] == 1

    tampered = {key: value for key, value in decision.items() if not key.startswith("_")}
    tampered["analytics_evidence_ids"] = [unrelated["id"]]
    tampered["analytics_evidence_digests"] = {
        unrelated["id"]: unrelated["record_digest"]
    }
    tampered["record_digest"] = semantic_digest(tampered)
    with pytest.raises(ValueError, match="exactly close"):
        engine._validate_decision(tampered)


def test_unknown_evidence_produces_unknown_not_numeric_or_low_confidence(tmp_path):
    engine = XContentEngine(tmp_path)
    _, experiment, _, publication = build_to_publication(engine)
    payload = analytics_payload(publication["id"])
    for field in ("impressions", "replies", "reposts", "bookmarks", "follows"):
        payload.pop(field, None)
    payload["quality"] = "unavailable"
    analytics = engine.add_analytics(payload)
    add_review(engine, publication, [analytics["id"]])
    decision = engine.create_decision(experiment["id"], created_at=T24)

    assert decision["confidence"] == "unknown"
    assert decision["confidence_basis"]["sample_size_impressions"] is None
    assert "required metrics are unknown" in decision["because"]


def test_correction_is_effective_head_for_all_downstream_entities(tmp_path):
    engine = XContentEngine(tmp_path)
    _, experiment, _, original = build_to_publication(engine)
    corrected_segments = thread_segments("2234567890", "Corrected final")
    approval = engine.create_approval(
        {
            "experiment_id": experiment["id"],
            "selected_route_id": "route_2",
            "final_text": "Corrected final",
            "thread_segments": corrected_segments,
            "media_manifest": NO_MEDIA_MANIFEST,
            "approver": "Vedant",
            "policy_version": "P02-v1",
            "approved_at": T0,
            "supersedes_publication_id": original["id"],
        }
    )
    correction = engine.record_publication(
        {
            "experiment_id": experiment["id"],
            "selected_route_id": "route_2",
            "x_post_id": "2234567890",
            "x_url": "https://x.com/vedant/status/2234567890",
            "published_at": T0,
            "final_text": "Corrected final",
            "format": "thread",
            "thread_segments": corrected_segments,
            "media_manifest": NO_MEDIA_MANIFEST,
            "approval_id": approval["id"],
            "supersedes_publication_id": original["id"],
        }
    )

    assert engine.resolve_effective_publication(original["id"])["id"] == correction["id"]
    assert (
        engine.store.get("experiment", experiment["id"])["effective_publication_id"]
        == correction["id"]
    )
    analytics = engine.add_analytics(analytics_payload(original["id"]))
    assert analytics["publication_id"] == correction["id"]
    review = add_review(engine, original, [analytics["id"]])
    assert review["publication_id"] == correction["id"]
    decision = engine.create_decision(experiment["id"], created_at=T24)
    assert decision["publication_id"] == correction["id"]
    vault = tmp_path / "corrected-vault"
    vault.mkdir()
    (vault / "AGENTS.md").write_text("# Test", encoding="utf-8")
    sync_cycle(engine, experiment["id"], vault, T24)
    assert engine.audit(record_run=False)["audit_ok"] is True


def test_projection_identity_covers_timestamp_and_audit_checks_semantics(tmp_path):
    engine, experiment, _, _ = build_complete_loop(
        tmp_path / "state", tmp_path / "vault"
    )
    first = sync_cycle(engine, experiment["id"], tmp_path / "vault", T24)
    later = sync_cycle(
        engine,
        experiment["id"],
        tmp_path / "vault",
        "2026-07-24T10:00:00+05:30",
    )
    assert first["path"] != later["path"]
    assert first["projection_receipt_id"] != later["projection_receipt_id"]

    receipt_path = tmp_path / "state" / "projection_receipts.jsonl"
    rows = [json.loads(line) for line in receipt_path.read_text(encoding="utf-8").splitlines()]
    rows[-1]["allowed_fields"] = ["experiment.id"]
    rows[-1]["record_digest"] = semantic_digest(rows[-1])
    receipt_path.write_text(
        "".join(json.dumps(row, sort_keys=True) + "\n" for row in rows),
        encoding="utf-8",
    )
    result = engine.audit(record_run=False)
    assert result["audit_ok"] is False
    assert any("whitelist is not canonical" in error for error in result["errors"])


def test_actual_legacy_migration_produces_a_valid_six_entity_loop(tmp_path):
    source_engine, experiment, publication, decision = build_complete_loop(
        tmp_path / "legacy"
    )
    target = XContentEngine(tmp_path / "v2")

    source = source_engine.store.latest_all("source")[0]
    migrated_source = migrate_legacy_record(
        target, "source", source, deterministic_timestamp=T0
    )

    legacy_experiment = source_engine.store.get("experiment", experiment["id"])
    legacy_experiment["source_digest"] = migrated_source["digest"]
    champion_route_id = legacy_experiment["champion_route_id"]
    legacy_experiment.update(
        status="routes_ready",
        champion_route_id=None,
        publication_id=None,
        effective_publication_id=None,
        outcome_review_id=None,
        decision_id=None,
    )
    migrated_experiment = migrate_legacy_record(
        target, "experiment", legacy_experiment, deterministic_timestamp=T0
    )
    champion_experiment = {
        key: value for key, value in migrated_experiment.items() if not key.startswith("_")
    }
    champion_experiment.update(
        status="champion_selected", champion_route_id=champion_route_id
    )
    champion_experiment["record_digest"] = semantic_digest(champion_experiment)
    migrated_experiment = target.store.append("experiment", champion_experiment)

    approval = source_engine.store.latest_all("approval")[0]
    migrated_approval = migrate_legacy_record(
        target, "approval", approval, deterministic_timestamp=T0
    )

    legacy_publication = dict(publication)
    route = next(
        row
        for row in migrated_experiment["routes"]
        if row["id"] == legacy_publication["selected_route_id"]
    )
    legacy_publication["route_input_hash"] = route["input_hash"]
    legacy_publication["approval_receipt_digest"] = migrated_approval["record_digest"]
    migrated_publication = migrate_legacy_record(
        target, "publication", legacy_publication, deterministic_timestamp=T0
    )
    published_experiment = {
        key: value for key, value in migrated_experiment.items() if not key.startswith("_")
    }
    published_experiment.update(
        status="published",
        publication_id=migrated_publication["id"],
        effective_publication_id=migrated_publication["id"],
    )
    published_experiment["record_digest"] = semantic_digest(published_experiment)
    migrated_experiment = target.store.append("experiment", published_experiment)

    migrated_analytics = []
    for row in source_engine.store.latest_all("analytics"):
        migrated_analytics.append(
            migrate_legacy_record(
                target, "analytics", row, deterministic_timestamp=row["created_at"]
            )
        )
    measuring_experiment = {
        key: value for key, value in migrated_experiment.items() if not key.startswith("_")
    }
    measuring_experiment["status"] = "measuring"
    measuring_experiment["record_digest"] = semantic_digest(measuring_experiment)
    migrated_experiment = target.store.append("experiment", measuring_experiment)
    review = source_engine.store.latest_all("outcome_review")[0]
    migrated_review = migrate_legacy_record(
        target, "outcome_review", review, deterministic_timestamp=review["created_at"]
    )
    reviewed_experiment = {
        key: value for key, value in migrated_experiment.items() if not key.startswith("_")
    }
    reviewed_experiment.update(
        status="review_ready", outcome_review_id=migrated_review["id"]
    )
    reviewed_experiment["record_digest"] = semantic_digest(reviewed_experiment)
    migrated_experiment = target.store.append("experiment", reviewed_experiment)

    legacy_decision = dict(decision)
    expected_basis = target._confidence_basis(migrated_review)
    legacy_decision.update(
        confidence=expected_basis["calculated_confidence"],
        confidence_basis=expected_basis,
        distinct_publication_count=expected_basis["distinct_publication_count"],
        analytics_snapshot_count=expected_basis["analytics_snapshot_count"],
        deduplicated_observation_count=expected_basis["deduplicated_observation_count"],
        analytics_evidence_ids=expected_basis["analytics_evidence_ids"],
        analytics_evidence_digests=expected_basis["analytics_evidence_digests"],
        evidence_ids=[
            migrated_experiment["source_id"],
            publication["id"],
            *expected_basis["analytics_evidence_ids"],
            migrated_review["id"],
        ],
    )
    migrated_decision = migrate_legacy_record(
        target, "decision", legacy_decision, deterministic_timestamp=T24
    )
    decided_experiment = {
        key: value for key, value in migrated_experiment.items() if not key.startswith("_")
    }
    decided_experiment.update(status="decided", decision_id=migrated_decision["id"])
    decided_experiment["record_digest"] = semantic_digest(decided_experiment)
    migrated_experiment = target.store.append("experiment", decided_experiment)

    vault = tmp_path / "migrated-vault"
    vault.mkdir()
    (vault / "AGENTS.md").write_text("# Test", encoding="utf-8")
    sync_cycle(target, migrated_experiment["id"], vault, T24)
    assert target.audit(record_run=False)["audit_ok"] is True
    assert all(row["schema_version"] == "2.0.0" for row in migrated_analytics)
