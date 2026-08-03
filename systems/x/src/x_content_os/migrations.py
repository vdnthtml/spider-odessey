from __future__ import annotations

from typing import Any

from .validation import (
    SCHEMA_VERSION,
    hash_json,
    media_manifest,
    require_fields,
    semantic_digest,
    validate_environment,
    validate_timestamp,
)


CANONICAL_MIGRATABLE_ENTITIES = {
    "source",
    "experiment",
    "publication",
    "analytics",
    "outcome_review",
    "decision",
    "approval",
}


def _base(
    record: dict[str, Any], deterministic_timestamp: str | None
) -> dict[str, Any]:
    transformed = {
        key: value
        for key, value in record.items()
        if not key.startswith("_") and key not in {"digest", "record_digest"}
    }
    defaulted = "environment_class" not in transformed
    environment = transformed.get("environment_class", "demo")
    validate_environment(environment)
    timestamp = transformed.get("created_at") or deterministic_timestamp
    if timestamp is None:
        raise ValueError("legacy transformation requires an explicit deterministic timestamp")
    validate_timestamp(timestamp, "created_at")
    transformed.update(
        schema_version=SCHEMA_VERSION,
        environment_class=environment,
        created_at=timestamp,
    )
    if defaulted:
        transformed["legacy_environment_defaulted"] = True
    transformed["migration_provenance"] = {
        "kind": "legacy_to_v2",
        "legacy_id": record.get("id"),
        "source_schema_version": record.get("schema_version", "legacy_unspecified"),
    }
    return transformed


def transform_legacy_record(
    entity: str,
    record: dict[str, Any],
    *,
    deterministic_timestamp: str | None = None,
) -> dict[str, Any]:
    """Transform a sufficiently evidenced legacy record into a canonical v2 record.

    The transformer derives only hashes and explicit unknown metric slots. It never invents
    proof, media, analytics values, approval, or confidence. Missing evidence fails closed.
    Referential validity is enforced by ``migrate_legacy_record`` before persistence.
    """
    if entity not in CANONICAL_MIGRATABLE_ENTITIES:
        raise ValueError(f"Unsupported legacy entity: {entity}")
    transformed = _base(record, deterministic_timestamp)

    if entity == "source":
        if "thesis" not in transformed and "source_thought" in transformed:
            transformed["thesis"] = transformed.pop("source_thought")
        if "provenance" not in transformed:
            transformed["provenance"] = dict(transformed["migration_provenance"])
        require_fields(
            transformed,
            (
                "id",
                "title",
                "origin",
                "thesis",
                "proof",
                "audience",
                "pillar",
                "owner_approved",
                "provenance",
            ),
        )
        transformed["digest"] = semantic_digest(transformed)
        return transformed

    if entity == "experiment":
        require_fields(
            transformed,
            (
                "id",
                "source_id",
                "source_digest",
                "routes",
                "primary_variable",
                "hypothesis",
                "status",
            ),
        )
        if not isinstance(transformed["routes"], list):
            raise ValueError("legacy experiment routes must be a list")
        transformed.setdefault("publication_id", None)
        transformed.setdefault(
            "effective_publication_id", transformed.get("publication_id")
        )
        transformed.setdefault("outcome_review_id", None)
        transformed.setdefault("decision_id", None)
        routes = []
        for route in transformed["routes"]:
            canonical_route = dict(route)
            canonical_route.setdefault("route_class", "fixed_template")
            canonical_route.setdefault("strategic_differentiation", "unvalidated")
            canonical_route["source_digest"] = transformed["source_digest"]
            canonical_route.pop("input_hash", None)
            canonical_route["input_hash"] = hash_json(canonical_route)
            routes.append(canonical_route)
        transformed["routes"] = routes
        transformed["record_digest"] = semantic_digest(transformed)
        return transformed

    if entity == "publication":
        require_fields(
            transformed,
            (
                "id",
                "experiment_id",
                "selected_route_id",
                "route_input_hash",
                "x_post_id",
                "x_url",
                "published_at",
                "final_text",
                "format",
                "media_manifest",
                "approval_id",
                "approval_receipt_digest",
                "publication_intent",
            ),
        )
        manifest = media_manifest(transformed["media_manifest"])
        transformed["media_manifest"] = manifest
        copy_payload = {
            "final_text": transformed["final_text"],
            "thread_segments": [
                {"position": row.get("position"), "text": row.get("text")}
                for row in transformed.get("thread_segments", [])
            ],
        }
        transformed.setdefault("version", 1)
        transformed.setdefault("status", "confirmed")
        transformed["copy_hash"] = hash_json(copy_payload)
        transformed["media_manifest_hash"] = hash_json(manifest)
        transformed["creative_digest"] = semantic_digest(
            transformed, "creative_digest"
        )
        return transformed

    if entity == "analytics":
        from .engine import ANALYTICS_FIELDS

        require_fields(
            transformed,
            (
                "id",
                "publication_id",
                "checkpoint",
                "captured_at",
                "source",
                "quality",
                "window",
                "scope",
            ),
        )
        supplied_metrics = transformed.get("metrics", {})
        if not isinstance(supplied_metrics, dict):
            raise ValueError("legacy analytics metrics must be an object")
        transformed["metrics"] = {
            field: supplied_metrics.get(field, transformed.pop(field, None))
            for field in ANALYTICS_FIELDS
        }
        transformed["observation_key"] = hash_json(
            {
                "publication_id": transformed["publication_id"],
                "window": transformed["window"],
                "scope": transformed["scope"],
                "segment_post_id": transformed.get("segment_post_id"),
                "source": transformed["source"],
            }
        )
        transformed["record_digest"] = semantic_digest(transformed)
        return transformed

    if entity == "outcome_review":
        require_fields(
            transformed,
            (
                "id",
                "publication_id",
                "experiment_id",
                "analytics_ids",
                "distribution",
                "resonance",
                "audience_quality",
                "business_movement",
                "worked",
                "failed",
                "unexpected",
                "reviewed_at",
                "reviewed_by",
            ),
        )
        if "confounders" not in transformed or not isinstance(
            transformed["confounders"], list
        ):
            raise ValueError("legacy OutcomeReview requires an explicit confounders list")
        transformed["analytics_ids"] = list(dict.fromkeys(transformed["analytics_ids"]))
        transformed["record_digest"] = semantic_digest(transformed)
        return transformed

    if entity == "decision":
        require_fields(
            transformed,
            (
                "id",
                "version",
                "experiment_id",
                "publication_id",
                "outcome_review_id",
                "confidence",
                "confidence_basis",
                "analytics_evidence_ids",
                "analytics_evidence_digests",
                "evidence_ids",
            ),
        )
        transformed["record_digest"] = semantic_digest(transformed)
        return transformed

    require_fields(
        transformed,
        (
            "id",
            "version",
            "experiment_id",
            "selected_route_id",
            "copy_hash",
            "media_manifest",
            "approver",
            "policy_version",
            "approved_at",
            "publication_intent",
        ),
    )
    manifest = media_manifest(transformed["media_manifest"])
    transformed["media_manifest"] = manifest
    transformed["media_manifest_hash"] = hash_json(manifest)
    transformed["record_digest"] = semantic_digest(transformed)
    return transformed


def migrate_legacy_record(
    engine: Any,
    entity: str,
    record: dict[str, Any],
    *,
    deterministic_timestamp: str | None = None,
) -> dict[str, Any]:
    """Transform, canonically validate, and only then persist one legacy record."""
    transformed = transform_legacy_record(
        entity, record, deterministic_timestamp=deterministic_timestamp
    )
    if transformed["environment_class"] != engine.environment_class:
        raise ValueError("legacy migration environment does not match the engine")
    validators = {
        "source": engine._validate_source,
        "experiment": engine._validate_experiment,
        "publication": engine._validate_publication,
        "analytics": engine._validate_analytics,
        "outcome_review": engine._validate_review,
        "decision": engine._validate_decision,
        "approval": engine._validate_approval,
    }
    validators[entity](transformed)
    return engine.store.append(entity, transformed)


def project_legacy_record(
    record: dict[str, Any],
    *,
    entity: str,
    deterministic_timestamp: str | None = None,
) -> dict[str, Any]:
    """Compatibility name for the real, fail-closed legacy-to-v2 transformer."""
    return transform_legacy_record(
        entity, record, deterministic_timestamp=deterministic_timestamp
    )


def migration_status(record: dict[str, Any]) -> str:
    if record.get("environment_class") == "real" and record.get(
        "legacy_environment_defaulted"
    ):
        return "invalid"
    if record.get("schema_version") != SCHEMA_VERSION:
        return "invalid"
    return "canonical_demo" if record.get("legacy_environment_defaulted") else "canonical"
