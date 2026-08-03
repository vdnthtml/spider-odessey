from __future__ import annotations

from pathlib import Path
from typing import Any

from .engine import XContentEngine
from .validation import SCHEMA_VERSION, hash_json, hash_text, semantic_digest, validate_timestamp


PROJECTION_VERSION = "1.0.0"
PROJECTION_SEMANTICS_VERSION = "1.0.0"
ALLOWED_FIELDS = (
    "environment_class",
    "experiment.id",
    "experiment.status",
    "experiment.champion_route_id",
    "experiment.primary_variable",
    "publication.id",
    "publication.x_post_id",
    "publication.x_url",
    "publication.published_at",
    "publication.creative_digest",
    "decision.id",
    "decision.confidence",
    "decision.distinct_publication_count",
    "decision.deduplicated_observation_count",
    "decision.claim_boundary",
    "source.id",
    "source.digest",
    "source.evidence_ids",
)
OMITTED_PRIVATE_FIELDS = (
    "source.title",
    "source.thesis",
    "source.proof",
    "source.implication",
    "source.tension",
    "source.question",
    "source.voice_phrases",
    "publication.final_text",
    "publication.thread_segments[].text",
    "approval.approver",
    "outcome_review.worked",
    "outcome_review.failed",
    "outcome_review.unexpected",
    "decision.because",
    "decision.failed_because",
    "raw_runtime_state",
    "credentials",
)


def _state_projection(engine: XContentEngine, experiment_id: str) -> dict[str, Any]:
    experiment = engine.store.get("experiment", experiment_id)
    source = engine.store.get("source", experiment["source_id"])
    publication = (
        engine.resolve_effective_publication(experiment["publication_id"])
        if experiment.get("publication_id")
        else None
    )
    decision = (
        engine.store.get("decision", experiment["decision_id"])
        if experiment.get("decision_id")
        else None
    )
    return {
        "environment_class": engine.environment_class,
        "source": {
            "id": source["id"],
            "digest": source["digest"],
            "evidence_ids": source.get("evidence_ids", []),
        },
        "experiment": {
            "id": experiment["id"],
            "status": experiment["status"],
            "champion_route_id": experiment.get("champion_route_id"),
            "primary_variable": experiment["primary_variable"],
        },
        "publication": (
            {
                "id": publication["id"],
                "x_post_id": publication["x_post_id"],
                "x_url": publication["x_url"],
                "published_at": publication["published_at"],
                "creative_digest": publication["creative_digest"],
            }
            if publication
            else None
        ),
        "decision": (
            {
                "id": decision["id"],
                "confidence": decision["confidence"],
                "distinct_publication_count": decision["distinct_publication_count"],
                "deduplicated_observation_count": decision[
                    "deduplicated_observation_count"
                ],
                "claim_boundary": decision["claim_boundary"],
            }
            if decision
            else None
        ),
    }


def render_projection_note(
    projection: dict[str, Any], deterministic_timestamp: str
) -> str:
    validate_timestamp(deterministic_timestamp, "deterministic_timestamp")
    experiment = projection["experiment"]
    source = projection["source"]
    publication = projection["publication"]
    decision = projection["decision"]
    projection_type = "terminal" if decision else "partial"
    lines = [
        "---",
        "tags: [x, run, content-learning, privacy-filtered-projection]",
        f"created: {deterministic_timestamp}",
        f"environment_class: {projection['environment_class']}",
        f"experiment_id: {experiment['id']}",
        f"projection_type: {projection_type}",
        f"projection_version: {PROJECTION_VERSION}",
        "---",
        f"# XOS {projection_type.title()} Receipt - {experiment['id']}",
        "",
        "Related: [[02_Projects/x-agentic system/00 X Agentic System - Control Center|X Agentic System]]",
        "",
        "## Source identity",
        "",
        f"- ID: `{source['id']}`",
        f"- Digest: `{source['digest']}`",
        f"- Evidence IDs: {', '.join(source['evidence_ids']) or 'none supplied'}",
        "",
        "## Experiment",
        "",
        f"- Primary variable: {experiment['primary_variable']}",
        f"- Champion: {experiment.get('champion_route_id') or 'not selected'}",
        f"- Status: `{experiment['status']}`",
    ]
    if publication:
        lines.extend(
            [
                "",
                "## Publication identity",
                "",
                f"- [{publication['x_post_id']}]({publication['x_url']})",
                f"- Published: {publication['published_at']}",
                f"- Creative digest: `{publication['creative_digest']}`",
            ]
        )
    if decision:
        lines.extend(
            [
                "",
                "## Decision boundary",
                "",
                f"- Decision ID: `{decision['id']}`",
                f"- Confidence: `{decision['confidence']}`",
                f"- Distinct publications: {decision['distinct_publication_count']}",
                f"- Deduplicated observations: {decision['deduplicated_observation_count']}",
                f"- Boundary: {decision['claim_boundary']}",
            ]
        )
    lines.extend(
        [
            "",
            "## Privacy projection",
            "",
            f"- Allowed fields: {', '.join(ALLOWED_FIELDS)}",
            f"- Omitted private fields: {', '.join(OMITTED_PRIVATE_FIELDS)}",
            "",
            "#x #run #content-learning",
            "",
        ]
    )
    return "\n".join(lines)


def render_cycle_note(
    engine: XContentEngine,
    experiment_id: str,
    deterministic_timestamp: str,
) -> str:
    return render_projection_note(
        _state_projection(engine, experiment_id), deterministic_timestamp
    )


def projection_inputs_digest(
    projection: dict[str, Any], deterministic_timestamp: str
) -> str:
    return hash_json(
        {
            "projection": projection,
            "deterministic_timestamp": deterministic_timestamp,
            "projection_version": PROJECTION_VERSION,
            "projection_semantics_version": PROJECTION_SEMANTICS_VERSION,
            "allowed_fields": list(ALLOWED_FIELDS),
            "omitted_private_fields": list(OMITTED_PRIVATE_FIELDS),
        }
    )


def validate_projection_receipt_semantics(receipt: dict[str, Any]) -> None:
    """Validate a receipt against the canonical privacy projection and renderer."""
    projection = receipt.get("projection_payload")
    if not isinstance(projection, dict):
        raise ValueError("projection payload is required for semantic validation")
    if receipt.get("projection_version") != PROJECTION_VERSION:
        raise ValueError("projection version is not canonical")
    if receipt.get("projection_semantics_version") != PROJECTION_SEMANTICS_VERSION:
        raise ValueError("projection semantics version is not canonical")
    if receipt.get("allowed_fields") != list(ALLOWED_FIELDS):
        raise ValueError("projection allowed-field whitelist is not canonical")
    if receipt.get("omitted_private_fields") != list(OMITTED_PRIVATE_FIELDS):
        raise ValueError("projection omitted-field manifest is not canonical")
    expected_type = "terminal" if projection.get("decision") else "partial"
    if receipt.get("projection_type") != expected_type:
        raise ValueError("projection type does not match its canonical payload")
    if receipt.get("terminal_status") is not (expected_type == "terminal"):
        raise ValueError("projection terminal status does not match its payload")
    if projection.get("environment_class") != receipt.get("environment_class"):
        raise ValueError("projection environment does not match its receipt")
    experiment = projection.get("experiment") or {}
    if experiment.get("id") != receipt.get("experiment_id"):
        raise ValueError("projection experiment does not match its receipt")
    timestamp = receipt.get("deterministic_timestamp_input")
    validate_timestamp(timestamp, "deterministic_timestamp_input")
    expected_inputs_digest = projection_inputs_digest(projection, timestamp)
    if receipt.get("projection_inputs_digest") != expected_inputs_digest:
        raise ValueError("projection deterministic inputs digest mismatch")
    content = render_projection_note(projection, timestamp)
    if hash_text(content) != receipt.get("output_hash"):
        raise ValueError("projection output is not the canonical semantic rendering")
    expected_hashes = {
        "source": projection["source"]["digest"],
        "experiment": hash_json(projection["experiment"]),
        "publication": (
            projection["publication"]["creative_digest"]
            if projection.get("publication")
            else None
        ),
        "decision": (
            hash_json(projection["decision"]) if projection.get("decision") else None
        ),
    }
    if receipt.get("source_entity_hashes") != expected_hashes:
        raise ValueError("projection source entity hashes do not match its payload")


def sync_cycle(
    engine: XContentEngine,
    experiment_id: str,
    vault_root: str | Path,
    deterministic_timestamp: str,
) -> dict[str, Any]:
    validate_timestamp(deterministic_timestamp, "deterministic_timestamp")
    vault = Path(vault_root).resolve()
    if not (vault / "AGENTS.md").exists():
        raise ValueError(f"Not a Dystopia vault: {vault}")
    projection = _state_projection(engine, experiment_id)
    projection_type = "terminal" if projection["decision"] else "partial"
    content = render_projection_note(projection, deterministic_timestamp)
    output_hash = hash_text(content)
    inputs_digest = projection_inputs_digest(projection, deterministic_timestamp)
    receipt_id = f"XPR-{inputs_digest[:16]}"
    output = (
        vault
        / "04_Logs"
        / "Runs"
        / f"XOS Cycle - {experiment_id} - {projection_type} - {inputs_digest[:12]}.md"
    )
    output.parent.mkdir(parents=True, exist_ok=True)
    if output.exists():
        existing_hash = hash_text(output.read_text(encoding="utf-8"))
        if existing_hash != output_hash:
            raise FileExistsError(f"Refusing to overwrite changed Dystopia receipt: {output}")
        created = False
    else:
        output.write_text(content, encoding="utf-8")
        created = True
    source_hashes = {
        "source": projection["source"]["digest"],
        "experiment": hash_json(projection["experiment"]),
        "publication": (
            projection["publication"]["creative_digest"]
            if projection["publication"]
            else None
        ),
        "decision": hash_json(projection["decision"]) if projection["decision"] else None,
    }
    receipt = {
        "id": receipt_id,
        "schema_version": SCHEMA_VERSION,
        "environment_class": engine.environment_class,
        "created_at": deterministic_timestamp,
        "projection_version": PROJECTION_VERSION,
        "projection_semantics_version": PROJECTION_SEMANTICS_VERSION,
        "experiment_id": experiment_id,
        "projection_type": projection_type,
        "projection_payload": projection,
        "projection_inputs_digest": inputs_digest,
        "source_entity_hashes": source_hashes,
        "allowed_fields": list(ALLOWED_FIELDS),
        "omitted_private_fields": list(OMITTED_PRIVATE_FIELDS),
        "output_path": str(output),
        "output_hash": output_hash,
        "deterministic_timestamp_input": deterministic_timestamp,
        "terminal_status": projection_type == "terminal",
        "supersedes_projection_receipt_id": None,
    }
    if projection_type == "terminal":
        partials = [
            row
            for row in engine.store.latest_all("projection_receipt")
            if row.get("experiment_id") == experiment_id and row.get("projection_type") == "partial"
        ]
        if partials:
            receipt["supersedes_projection_receipt_id"] = partials[-1]["id"]
    receipt["record_digest"] = semantic_digest(receipt)
    validate_projection_receipt_semantics(receipt)
    try:
        existing = engine.store.get("projection_receipt", receipt_id)
    except KeyError:
        stored = engine.store.append("projection_receipt", receipt)
    else:
        if existing.get("record_digest") != receipt["record_digest"]:
            raise ValueError("Projection receipt identity collision")
        stored = existing
    return {
        "path": str(output),
        "digest": output_hash,
        "created": created,
        "projection_type": projection_type,
        "projection_receipt_id": stored["id"],
        "environment_class": engine.environment_class,
    }
