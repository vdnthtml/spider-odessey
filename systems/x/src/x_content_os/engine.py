from __future__ import annotations

from collections import defaultdict
from datetime import datetime
from pathlib import Path
from typing import Any
from uuid import uuid4

from .store import ENTITY_FILES, EXPERIMENT_TRANSITIONS, JsonlStore, now_iso
from .validation import (
    NO_MEDIA_MANIFEST,
    SCHEMA_VERSION,
    hash_json,
    hash_text,
    media_manifest,
    number_or_none,
    public_record,
    require_fields,
    require_text,
    semantic_digest,
    validate_environment,
    validate_sha256,
    validate_timestamp,
    validate_url_id,
)


CANONICAL_ENTITIES = (
    "source",
    "experiment",
    "publication",
    "analytics",
    "outcome_review",
    "decision",
)

ANALYTICS_FIELDS = (
    "impressions",
    "likes",
    "replies",
    "reposts",
    "quotes",
    "bookmarks",
    "shares",
    "detail_expands",
    "url_clicks",
    "user_profile_clicks",
    "follows",
    "unfollows",
    "media_views",
    "video_25",
    "video_50",
    "video_75",
    "video_100",
)

VALID_FORMATS = {"standalone", "thread", "reply"}
VALID_CHECKPOINTS = {"1h", "6h", "24h", "72h", "7d", "manual", "platform_specific"}
VALID_ANALYTICS_SOURCES = {"owner_export", "official_api", "screenshot", "manual"}
VALID_ANALYTICS_QUALITY = {"verified", "estimated", "partial", "unavailable", "error"}
VALID_SCOPES = {"root_post", "thread_segment", "thread_total", "account"}
VALID_CONFIDENCE = {"unknown", "low", "medium", "high"}


def canonical_digest(payload: dict[str, Any]) -> str:
    """Compatibility alias for the versioned semantic digest."""
    return semantic_digest(payload)


def _clean(record: dict[str, Any]) -> dict[str, Any]:
    return public_record(record)


def _copy_payload(final_text: str, thread_segments: list[dict[str, Any]]) -> dict[str, Any]:
    return {
        "final_text": final_text,
        "thread_segments": [
            {
                "position": segment.get("position"),
                "text": segment.get("text"),
            }
            for segment in thread_segments
        ],
    }


class XContentEngine:
    """Policy-bound six-entity X learning loop. It contains no live adapter."""

    def __init__(self, state_root: str | Path, environment_class: str = "demo"):
        validate_environment(environment_class)
        self.environment_class = environment_class
        self.store = JsonlStore(state_root, environment_class)

    def initialize(self) -> None:
        self.store.initialize()

    def _base(self, created_at: str | None = None) -> dict[str, Any]:
        timestamp = created_at or now_iso()
        validate_timestamp(timestamp, "created_at")
        return {
            "schema_version": SCHEMA_VERSION,
            "environment_class": self.environment_class,
            "created_at": timestamp,
        }

    def _get_same_environment(self, entity: str, record_id: str) -> dict[str, Any]:
        record = self.store.get(entity, record_id)
        if record.get("environment_class", "demo") != self.environment_class:
            raise ValueError(f"Cross-environment {entity} reference denied")
        return record

    def resolve_effective_publication(self, publication_id: str) -> dict[str, Any]:
        """Resolve an immutable publication/correction chain to its single effective head."""
        current = self._get_same_environment("publication", publication_id)
        visited = {current["id"]}
        while True:
            corrections = [
                row
                for row in self.store.latest_all("publication")
                if row.get("supersedes_publication_id") == current["id"]
            ]
            if not corrections:
                return current
            if len(corrections) != 1:
                raise ValueError(
                    f"Publication correction chain has multiple effective heads: {current['id']}"
                )
            current = corrections[0]
            if current["id"] in visited:
                raise ValueError("Publication correction chain contains a cycle")
            visited.add(current["id"])

    def add_source(self, payload: dict[str, Any]) -> dict[str, Any]:
        require_fields(
            payload,
            (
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
        if payload["owner_approved"] is not True:
            raise ValueError("Source must be explicitly owner-approved for this experiment")
        if payload.get("environment_class", self.environment_class) != self.environment_class:
            raise ValueError("Source environment does not match the engine environment")
        provenance = payload["provenance"]
        if not isinstance(provenance, dict) or not provenance:
            raise ValueError("Source provenance must be a non-empty object")
        record = {
            "id": payload.get("id") or f"XS-{uuid4().hex[:10]}",
            **self._base(payload.get("created_at")),
            "title": require_text(payload["title"], "title"),
            "origin": require_text(payload["origin"], "origin"),
            "thesis": require_text(payload["thesis"], "thesis"),
            "proof": require_text(payload["proof"], "proof"),
            "implication": str(payload.get("implication", "")).strip(),
            "tension": require_text(payload.get("tension", payload["thesis"]), "tension"),
            "question": require_text(
                payload.get("question", "What would change your mind?"), "question"
            ),
            "audience": require_text(payload["audience"], "audience"),
            "pillar": require_text(payload["pillar"], "pillar"),
            "voice_phrases": list(payload.get("voice_phrases", [])),
            "evidence_ids": list(payload.get("evidence_ids", [])),
            "owner_approved": True,
            "provenance": provenance,
        }
        record["digest"] = semantic_digest(record)
        return self.store.append("source", record)

    def create_experiment(
        self,
        source_id: str,
        primary_variable: str,
        hypothesis: str,
        *,
        created_at: str | None = None,
    ) -> dict[str, Any]:
        source = self._get_same_environment("source", source_id)
        self._validate_source(source)
        if source["owner_approved"] is not True:
            raise ValueError("Unapproved source cannot create an experiment")
        proof = source["proof"].strip()
        implication = source.get("implication", "").strip()
        route_specs = [
            {
                "id": "route_1",
                "format": "standalone",
                "job": "Earn an intentional stop, then deliver proof and consequence.",
                "expected_actions": ["dwell", "reply", "repost", "profile_click"],
                "draft": f"{source['tension'].strip()}\n\n{proof}\n\n{implication}".strip(),
            },
            {
                "id": "route_2",
                "format": "thread",
                "job": "Turn one defensible idea into a proof sequence worth continuing.",
                "expected_actions": ["dwell", "detail_expand", "share", "follow_author"],
                "draft": [
                    source["tension"].strip(),
                    f"The evidence: {proof}",
                    f"What it changes: {implication or source['thesis']}",
                    f"The operating rule: {source['thesis'].strip()}",
                ],
            },
            {
                "id": "route_3",
                "format": "reply",
                "job": "Add specific value inside an existing relevant conversation.",
                "expected_actions": ["reply", "profile_click", "follow_author"],
                "draft": f"{source['thesis'].strip()}\n\n{proof}\n\n{source['question'].strip()}",
            },
        ]
        routes = []
        for spec in route_specs:
            route = {
                **spec,
                "route_class": "fixed_template",
                "strategic_differentiation": "unvalidated",
                "source_digest": source["digest"],
            }
            route["input_hash"] = hash_json(route)
            routes.append(route)
        record = {
            "id": f"XE-{uuid4().hex[:10]}",
            **self._base(created_at),
            "source_id": source_id,
            "source_digest": source["digest"],
            "routes": routes,
            "champion_route_id": None,
            "primary_variable": require_text(primary_variable, "primary_variable"),
            "hypothesis": require_text(hypothesis, "hypothesis"),
            "controlled_variables": [],
            "confounders": [],
            "status": "routes_ready",
            "publication_id": None,
            "effective_publication_id": None,
            "outcome_review_id": None,
            "decision_id": None,
        }
        record["record_digest"] = semantic_digest(record)
        return self.store.append("experiment", record)

    def select_champion(
        self,
        experiment_id: str,
        route_id: str,
        controlled_variables: list[str] | None = None,
        confounders: list[str] | None = None,
    ) -> dict[str, Any]:
        experiment = self._get_same_environment("experiment", experiment_id)
        if experiment.get("status") != "routes_ready":
            raise ValueError("Champion selection requires a routes_ready experiment")
        route_ids = {route["id"] for route in experiment["routes"]}
        if route_id not in route_ids:
            raise ValueError(f"Unknown route {route_id}; choose one of {sorted(route_ids)}")
        updated = _clean(experiment)
        updated.update(
            champion_route_id=route_id,
            controlled_variables=list(controlled_variables or []),
            confounders=list(confounders or []),
            status="champion_selected",
        )
        updated["record_digest"] = semantic_digest(updated)
        return self.store.append("experiment", updated)

    def create_approval(self, payload: dict[str, Any]) -> dict[str, Any]:
        require_fields(
            payload,
            (
                "experiment_id",
                "selected_route_id",
                "final_text",
                "approver",
                "policy_version",
                "approved_at",
                "media_manifest",
            ),
        )
        experiment = self._get_same_environment("experiment", payload["experiment_id"])
        is_followup = bool(
            payload.get("supersedes_publication_id") or payload.get("distribution_action_id")
        )
        allowed_statuses = (
            {"published", "measuring", "review_ready", "decided"}
            if is_followup
            else {"champion_selected"}
        )
        if experiment.get("status") not in allowed_statuses:
            raise ValueError("Approval is not valid for the Experiment lifecycle state")
        if payload["selected_route_id"] != experiment.get("champion_route_id"):
            raise ValueError("Approval route must match the selected champion")
        final_text = require_text(payload["final_text"], "final_text")
        segments = list(payload.get("thread_segments", []))
        manifest = media_manifest(payload["media_manifest"])
        approved_at = validate_timestamp(payload["approved_at"], "approved_at")
        record = {
            "id": payload.get("id") or f"XAP-{uuid4().hex[:10]}",
            **self._base(approved_at),
            "version": 1,
            "action": "confirm_publication",
            "experiment_id": experiment["id"],
            "selected_route_id": payload["selected_route_id"],
            "copy_hash": hash_json(_copy_payload(final_text, segments)),
            "media_manifest": manifest,
            "media_manifest_hash": hash_json(manifest),
            "approver": require_text(payload["approver"], "approver"),
            "policy_version": require_text(payload["policy_version"], "policy_version"),
            "approved_at": approved_at,
            "publication_intent": require_text(
                payload.get("publication_intent", "primary"), "publication_intent"
            ),
            "distribution_action_id": payload.get("distribution_action_id"),
            "supersedes_publication_id": payload.get("supersedes_publication_id"),
            "environment_class": self.environment_class,
        }
        if record["policy_version"] != "P02-v1":
            raise ValueError("P00 publication approval must use policy P02-v1")
        record["record_digest"] = semantic_digest(record)
        return self.store.append("approval", record)

    def record_publication(self, payload: dict[str, Any]) -> dict[str, Any]:
        require_fields(
            payload,
            (
                "experiment_id",
                "selected_route_id",
                "x_post_id",
                "x_url",
                "published_at",
                "final_text",
                "approval_id",
                "media_manifest",
            ),
        )
        if "manual_approved" in payload:
            raise ValueError("manual_approved booleans are not approvals; provide approval_id")
        experiment = self._get_same_environment("experiment", payload["experiment_id"])
        approval = self._get_same_environment("approval", payload["approval_id"])
        is_followup = bool(
            payload.get("supersedes_publication_id") or payload.get("distribution_action_id")
        )
        allowed_statuses = (
            {"published", "measuring", "review_ready", "decided"}
            if is_followup
            else {"champion_selected"}
        )
        if experiment.get("status") not in allowed_statuses:
            raise ValueError("Publication is not valid for the Experiment lifecycle state")
        route_id = payload["selected_route_id"]
        if route_id != experiment.get("champion_route_id"):
            raise ValueError("Publication route must match the selected champion")
        route = next((r for r in experiment["routes"] if r["id"] == route_id), None)
        if route is None:
            raise ValueError("Selected route reference is invalid")
        post_id = validate_url_id(payload["x_url"], payload["x_post_id"])
        published_at = validate_timestamp(payload["published_at"], "published_at")
        final_text = require_text(payload["final_text"], "final_text")
        fmt = payload.get("format", route["format"])
        if fmt not in VALID_FORMATS or fmt != route["format"]:
            raise ValueError("Publication format must match the selected route")
        segments = list(payload.get("thread_segments", []))
        self._validate_thread(fmt, segments, post_id, payload["x_url"], final_text)
        manifest = media_manifest(payload["media_manifest"])
        copy_hash = hash_json(_copy_payload(final_text, segments))
        media_hash = hash_json(manifest)
        intent = require_text(payload.get("publication_intent", "primary"), "publication_intent")
        distribution_action_id = payload.get("distribution_action_id")
        supersedes_id = payload.get("supersedes_publication_id")
        expected_approval = {
            "experiment_id": experiment["id"],
            "selected_route_id": route_id,
            "copy_hash": copy_hash,
            "media_manifest_hash": media_hash,
            "publication_intent": intent,
            "distribution_action_id": distribution_action_id,
            "supersedes_publication_id": supersedes_id,
        }
        for field, expected in expected_approval.items():
            if approval.get(field) != expected:
                raise ValueError(f"P02 approval does not match publication {field}")
        prior_publications = self.store.latest_all("publication")
        if any(row.get("x_post_id") == post_id for row in prior_publications):
            raise ValueError("Confirmed X publication identity already exists")
        matching_intent = [
            row
            for row in prior_publications
            if row.get("experiment_id") == experiment["id"]
            and row.get("selected_route_id") == route_id
            and row.get("publication_intent") == intent
        ]
        if supersedes_id:
            original = next((row for row in matching_intent if row["id"] == supersedes_id), None)
            if original is None:
                raise ValueError("Correction must supersede an existing matching publication")
            if self.resolve_effective_publication(original["id"])["id"] != original["id"]:
                raise ValueError("Correction must supersede the current effective publication head")
        elif distribution_action_id:
            if any(row.get("distribution_action_id") == distribution_action_id for row in matching_intent):
                raise ValueError("Duplicate approved distribution action")
        elif matching_intent:
            raise ValueError("Duplicate confirmed publication intent requires an approved action or correction")
        record_id = payload.get("id") or f"XP-{uuid4().hex[:10]}"
        record = {
            "id": record_id,
            **self._base(payload.get("created_at")),
            "version": 1,
            "status": "confirmed",
            "experiment_id": experiment["id"],
            "selected_route_id": route_id,
            "route_input_hash": route["input_hash"],
            "x_post_id": post_id,
            "x_url": payload["x_url"],
            "published_at": published_at,
            "final_text": final_text,
            "copy_hash": copy_hash,
            "format": fmt,
            "thread_segments": segments,
            "media_manifest": manifest,
            "media_manifest_hash": media_hash,
            "conversation_id": payload.get("conversation_id"),
            "in_reply_to_post_id": payload.get("in_reply_to_post_id"),
            "publication_intent": intent,
            "distribution_action_id": distribution_action_id,
            "supersedes_publication_id": supersedes_id,
            "publication_root_id": (
                original.get("publication_root_id", original["id"])
                if supersedes_id
                else record_id
            ),
            "approval_id": approval["id"],
            "approval_receipt_digest": approval["record_digest"],
        }
        record["creative_digest"] = semantic_digest(record, "creative_digest")
        publication = self.store.append("publication", record)
        if not is_followup:
            updated = _clean(experiment)
            updated.update(
                status="published",
                publication_id=publication["id"],
                effective_publication_id=publication["id"],
            )
            updated["record_digest"] = semantic_digest(updated)
            self.store.append("experiment", updated)
        elif supersedes_id:
            updated = _clean(experiment)
            updated["effective_publication_id"] = publication["id"]
            updated["record_digest"] = semantic_digest(updated)
            self.store.append("experiment", updated)
        return publication

    def _validate_thread(
        self,
        fmt: str,
        segments: list[dict[str, Any]],
        root_post_id: str,
        root_url: str,
        final_text: str,
    ) -> None:
        if fmt != "thread":
            if segments:
                raise ValueError("Only thread publications may contain thread_segments")
            return
        if len(segments) < 2:
            raise ValueError("Thread publications require at least two ordered thread_segments")
        required = ("position", "post_id", "url", "text")
        for segment in segments:
            require_fields(segment, required)
            validate_url_id(segment["url"], segment["post_id"])
            require_text(segment["text"], "thread segment text")
        positions = [segment["position"] for segment in segments]
        if positions != list(range(1, len(segments) + 1)):
            raise ValueError("Thread segment positions must be ordered from 1 without gaps")
        if str(segments[0]["post_id"]) != root_post_id or segments[0]["url"] != root_url:
            raise ValueError("Thread root segment must match x_post_id and x_url")
        if segments[0]["text"] != final_text:
            raise ValueError("Thread root text must exactly match final_text")
        if len({str(segment["post_id"]) for segment in segments}) != len(segments):
            raise ValueError("Thread segment publication identities must be unique")

    def add_analytics(self, payload: dict[str, Any]) -> dict[str, Any]:
        require_fields(
            payload,
            ("publication_id", "checkpoint", "captured_at", "source", "quality", "window"),
        )
        publication = self.resolve_effective_publication(payload["publication_id"])
        experiment = self._get_same_environment("experiment", publication["experiment_id"])
        if experiment["status"] not in {"published", "measuring"}:
            raise ValueError("Analytics require a published or measuring experiment")
        checkpoint = payload["checkpoint"]
        source = payload["source"]
        quality = payload["quality"]
        if checkpoint not in VALID_CHECKPOINTS:
            raise ValueError("Invalid analytics checkpoint")
        if source not in VALID_ANALYTICS_SOURCES:
            raise ValueError("Invalid analytics source")
        if quality not in VALID_ANALYTICS_QUALITY:
            raise ValueError("Invalid analytics quality")
        captured_at = validate_timestamp(payload["captured_at"], "captured_at")
        window = payload["window"]
        if not isinstance(window, dict):
            raise ValueError("Analytics window must be an object")
        require_fields(window, ("start_at", "end_at"))
        start_at = validate_timestamp(window["start_at"], "window.start_at")
        end_at = validate_timestamp(window["end_at"], "window.end_at")
        if self._timestamp_value(start_at) > self._timestamp_value(end_at):
            raise ValueError("Analytics window start_at must not follow end_at")
        scope = payload.get("scope", "root_post")
        if scope not in VALID_SCOPES:
            raise ValueError("Analytics scope is invalid")
        segment_post_id = payload.get("segment_post_id")
        if scope == "thread_segment":
            segment_ids = {str(row["post_id"]) for row in publication.get("thread_segments", [])}
            if not segment_post_id or str(segment_post_id) not in segment_ids:
                raise ValueError("thread_segment analytics require a segment from the publication")
        elif segment_post_id is not None:
            raise ValueError("segment_post_id is only valid for thread_segment scope")
        metrics = {field: number_or_none(payload.get(field), field) for field in ANALYTICS_FIELDS}
        if all(value is None for value in metrics.values()) and quality not in {"unavailable", "error"}:
            raise ValueError("Known-quality analytics require at least one known metric")
        observation_key = hash_json(
            {
                "publication_id": publication["id"],
                "window": window,
                "scope": scope,
                "segment_post_id": segment_post_id,
                "source": source,
            }
        )
        record = {
            "id": payload.get("id") or f"XA-{uuid4().hex[:10]}",
            **self._base(payload.get("created_at")),
            "publication_id": publication["id"],
            "checkpoint": checkpoint,
            "captured_at": captured_at,
            "source": source,
            "quality": quality,
            "window": window,
            "scope": scope,
            "segment_post_id": str(segment_post_id) if segment_post_id is not None else None,
            "organic_only": payload.get("organic_only"),
            "metrics": metrics,
            "evidence_note": str(payload.get("evidence_note", "")),
            "negative_feedback_visibility": "unknown unless explicitly present in an approved export",
            "observation_key": observation_key,
            "correction_of_id": payload.get("correction_of_id"),
        }
        record["record_digest"] = semantic_digest(record)
        existing = [
            row for row in self.store.latest_all("analytics") if row.get("observation_key") == observation_key
        ]
        if existing:
            latest = existing[-1]
            comparable = dict(record)
            comparable.pop("id", None)
            comparable.pop("created_at", None)
            comparable.pop("record_digest", None)
            prior_comparable = _clean(latest)
            prior_comparable.pop("id", None)
            prior_comparable.pop("created_at", None)
            prior_comparable.pop("record_digest", None)
            if comparable == prior_comparable:
                return latest
            if record["correction_of_id"] != latest["id"]:
                raise ValueError("Changed duplicate analytics require correction_of_id")
        elif record["correction_of_id"] is not None:
            raise ValueError("correction_of_id does not resolve within the observation")
        analytics = self.store.append("analytics", record)
        if experiment["status"] == "published":
            updated = _clean(experiment)
            updated["status"] = "measuring"
            updated["record_digest"] = semantic_digest(updated)
            self.store.append("experiment", updated)
        return analytics

    def add_outcome_review(self, payload: dict[str, Any]) -> dict[str, Any]:
        require_fields(
            payload,
            (
                "publication_id",
                "analytics_ids",
                "distribution",
                "resonance",
                "audience_quality",
                "business_movement",
                "worked",
                "failed",
                "unexpected",
                "reviewed_by",
                "reviewed_at",
            ),
        )
        publication = self.resolve_effective_publication(payload["publication_id"])
        experiment = self._get_same_environment("experiment", publication["experiment_id"])
        if experiment.get("status") != "measuring":
            raise ValueError("Outcome Review requires a measuring experiment")
        analytics_ids = payload["analytics_ids"]
        if not isinstance(analytics_ids, list) or not analytics_ids:
            raise ValueError("Outcome Review requires one or more analytics observations")
        for analytics_id in analytics_ids:
            row = self._get_same_environment("analytics", analytics_id)
            if row.get("publication_id") != publication["id"]:
                raise ValueError("Outcome Review analytics must reference its Publication")
        if not isinstance(payload["confounders"], list):
            raise ValueError("Outcome Review confounders must be a list")
        reviewed_at = validate_timestamp(payload["reviewed_at"], "reviewed_at")
        record = {
            "id": payload.get("id") or f"XR-{uuid4().hex[:10]}",
            **self._base(reviewed_at),
            "publication_id": publication["id"],
            "experiment_id": experiment["id"],
            "analytics_ids": list(dict.fromkeys(analytics_ids)),
            "comparison_publication_ids": list(
                dict.fromkeys(payload.get("comparison_publication_ids", []))
            ),
            "distribution": payload["distribution"],
            "resonance": payload["resonance"],
            "audience_quality": payload["audience_quality"],
            "business_movement": payload["business_movement"],
            "confounders": payload["confounders"],
            "consistency": payload.get("consistency", "unknown"),
            "worked": require_text(payload["worked"], "worked"),
            "failed": require_text(payload["failed"], "failed"),
            "unexpected": require_text(payload["unexpected"], "unexpected"),
            "reviewed_at": reviewed_at,
            "reviewed_by": require_text(payload["reviewed_by"], "reviewed_by"),
        }
        for comparison_id in record["comparison_publication_ids"]:
            self.resolve_effective_publication(comparison_id)
        record["record_digest"] = semantic_digest(record)
        review = self.store.append("outcome_review", record)
        updated = _clean(experiment)
        updated.update(status="review_ready", outcome_review_id=review["id"])
        updated["record_digest"] = semantic_digest(updated)
        self.store.append("experiment", updated)
        return review

    def create_decision(
        self,
        experiment_id: str,
        *,
        requested_confidence: str | None = None,
        created_at: str | None = None,
    ) -> dict[str, Any]:
        experiment = self._get_same_environment("experiment", experiment_id)
        if experiment.get("status") != "review_ready":
            raise ValueError("Decision requires a complete human Outcome Review")
        publication_id = experiment.get("publication_id")
        review_id = experiment.get("outcome_review_id")
        if not publication_id or not review_id:
            raise ValueError("Decision requires a publication and human Outcome Review")
        publication = self.resolve_effective_publication(publication_id)
        publication_id = publication["id"]
        review = self._get_same_environment("outcome_review", review_id)
        review_publication = self.resolve_effective_publication(review.get("publication_id"))
        if review_publication["id"] != publication_id:
            raise ValueError("Outcome Review publication does not match the Experiment")
        basis = self._confidence_basis(review)
        confidence = basis["calculated_confidence"]
        if requested_confidence is not None:
            if requested_confidence not in VALID_CONFIDENCE or requested_confidence != confidence:
                raise ValueError("Requested confidence is unsupported by the evidence basis")
        deduplicated = self._deduplicated_analytics(basis["publication_ids"])
        latest = (
            max(deduplicated, key=lambda row: self._timestamp_value(row["captured_at"]))
            if deduplicated
            else None
        )
        metrics = latest["metrics"] if latest else {}
        impressions = metrics.get("impressions")
        known_actions = [
            metrics[name]
            for name in ("replies", "reposts", "quotes", "bookmarks", "follows")
            if metrics.get(name) is not None
        ]
        meaningful = sum(known_actions) if known_actions else None
        if impressions is not None and meaningful is not None and impressions > 0:
            diagnostic = f"{meaningful / impressions:.2%} diagnostic rate, not an algorithm score"
        else:
            diagnostic = "diagnostic rate unknown because required metrics are unknown"
        record = {
            "id": f"XD-{uuid4().hex[:10]}-v1",
            **self._base(created_at),
            "version": 1,
            "experiment_id": experiment_id,
            "publication_id": publication_id,
            "outcome_review_id": review_id,
            "because": f"{review['worked']} Latest valid observation: {diagnostic}.",
            "failed_because": review["failed"],
            "keep": review["worked"],
            "stop": review["failed"],
            "test_next": (
                f"Run one new experiment changing only '{experiment['primary_variable']}' "
                "while retaining source and P02 approval controls."
            ),
            "confidence": confidence,
            "confidence_basis": basis,
            "distinct_publication_count": basis["distinct_publication_count"],
            "analytics_snapshot_count": basis["analytics_snapshot_count"],
            "deduplicated_observation_count": basis["deduplicated_observation_count"],
            "confidence_rationale": basis["rationale"],
            "analytics_evidence_ids": basis["analytics_evidence_ids"],
            "analytics_evidence_digests": basis["analytics_evidence_digests"],
            "evidence_ids": [
                experiment["source_id"],
                *basis["publication_ids"],
                *basis["analytics_evidence_ids"],
                review_id,
            ],
            "claim_boundary": (
                "Account-local correlation only. This decision does not establish an X-wide "
                "weight, threshold, or causal algorithm rule."
            ),
        }
        record["record_digest"] = semantic_digest(record)
        decision = self.store.append("decision", record)
        updated = _clean(experiment)
        updated.update(status="decided", decision_id=decision["id"])
        updated["record_digest"] = semantic_digest(updated)
        self.store.append("experiment", updated)
        return decision

    def _confidence_basis(self, review: dict[str, Any]) -> dict[str, Any]:
        review_analytics = [
            self._get_same_environment("analytics", analytics_id)
            for analytics_id in review["analytics_ids"]
        ]
        analytics_by_id = {row["id"]: row for row in review_analytics}
        if len(analytics_by_id) != len(review["analytics_ids"]):
            raise ValueError("OutcomeReview analytics evidence identities must be unique")
        publication_ids = list(
            dict.fromkeys(
                self.resolve_effective_publication(row["publication_id"])["id"]
                for row in review_analytics
            )
        )
        declared_publication_ids = {
            self.resolve_effective_publication(publication_id)["id"]
            for publication_id in [
                review["publication_id"],
                *review.get("comparison_publication_ids", []),
            ]
        }
        if not set(publication_ids).issubset(declared_publication_ids):
            raise ValueError("OutcomeReview analytics evidence is outside its publication set")
        snapshots = review_analytics
        deduplicated = self._deduplicated_analytics_records(review_analytics)
        verified = sum(row.get("quality") == "verified" for row in deduplicated)
        sample_size = 0
        sample_size_known = False
        for publication_id in publication_ids:
            values = [
                row["metrics"].get("impressions")
                for row in deduplicated
                if row["publication_id"] == publication_id
                and row["metrics"].get("impressions") is not None
            ]
            if values:
                sample_size += max(values)
                sample_size_known = True
        confounder_count = len(review.get("confounders", []))
        consistency = review.get("consistency", "unknown")
        confidence = "unknown"
        if deduplicated and verified and sample_size_known:
            confidence = "low"
        if (
            len(publication_ids) >= 2
            and len(deduplicated) >= 2
            and verified >= 2
            and sample_size_known
            and sample_size >= 1000
            and confounder_count <= 2
            and consistency == "consistent"
        ):
            confidence = "medium"
        if (
            len(publication_ids) >= 5
            and len(deduplicated) >= 5
            and verified >= 5
            and sample_size_known
            and sample_size >= 10000
            and confounder_count == 0
            and consistency == "consistent"
        ):
            confidence = "high"
        return {
            "publication_ids": publication_ids,
            "distinct_publication_count": len(publication_ids),
            "analytics_snapshot_count": len(snapshots),
            "deduplicated_observation_count": len(deduplicated),
            "verified_observation_count": verified,
            "sample_size_impressions": sample_size if sample_size_known else None,
            "confounder_count": confounder_count,
            "consistency": consistency,
            "calculated_confidence": confidence,
            "analytics_evidence_ids": list(analytics_by_id),
            "analytics_evidence_digests": {
                row_id: analytics_by_id[row_id]["record_digest"] for row_id in analytics_by_id
            },
            "rationale": (
                "Confidence uses distinct publications, deduplicated independent windows, "
                "evidence quality, sample size, confounders, and consistency; repeated snapshots "
                "of one publication cannot raise it above low. Missing evidence remains unknown."
            ),
        }

    def _deduplicated_analytics(self, publication_ids: list[str]) -> list[dict[str, Any]]:
        effective_ids = {
            self.resolve_effective_publication(publication_id)["id"]
            for publication_id in publication_ids
        }
        rows = [
            row
            for row in self.store.latest_all("analytics")
            if self.resolve_effective_publication(row["publication_id"])["id"] in effective_ids
        ]
        return self._deduplicated_analytics_records(rows)

    @staticmethod
    def _deduplicated_analytics_records(
        rows: list[dict[str, Any]],
    ) -> list[dict[str, Any]]:
        selected: dict[str, dict[str, Any]] = {}
        for row in rows:
            key = row.get("observation_key") or row.get("id")
            selected[key] = row
        return list(selected.values())

    @staticmethod
    def _timestamp_value(value: str) -> datetime:
        validate_timestamp(value, "timestamp")
        return datetime.fromisoformat(value[:-1] + "+00:00" if value.endswith("Z") else value)

    def status(self) -> dict[str, Any]:
        counts = {entity: len(self.store.latest_all(entity)) for entity in CANONICAL_ENTITIES}
        return {
            "schema_version": SCHEMA_VERSION,
            "environment_class": self.environment_class,
            "counts": counts,
            "real_publications": counts["publication"] if self.environment_class == "real" else 0,
            "real_closed_loops": counts["decision"] if self.environment_class == "real" else 0,
            "route_generation": "fixed_template_cardinality_unvalidated",
            "publication_adapter": "absent",
            "analytics_adapter": "absent",
            "credentials": "unavailable",
            "autonomous_publication": "prohibited",
        }

    def audit(self, *, record_run: bool = True) -> dict[str, Any]:
        errors: list[str] = []
        counts = {entity: len(self.store.latest_all(entity)) for entity in CANONICAL_ENTITIES}
        records = {entity: self.store.latest_all(entity) for entity in CANONICAL_ENTITIES}
        for entity in CANONICAL_ENTITIES:
            if not records[entity]:
                errors.append(f"{entity}: complete loop requires at least one record")
        validators = {
            "source": self._validate_source,
            "experiment": self._validate_experiment,
            "publication": self._validate_publication,
            "analytics": self._validate_analytics,
            "outcome_review": self._validate_review,
            "decision": self._validate_decision,
        }
        for entity, rows in records.items():
            seen: set[str] = set()
            for row in rows:
                label = row.get("id", "<missing-id>")
                if label in seen:
                    errors.append(f"{entity} {label}: duplicate entity identity")
                seen.add(label)
                try:
                    validators[entity](row)
                except (KeyError, TypeError, ValueError) as exc:
                    errors.append(f"{entity} {label}: {exc}")
        self._audit_histories(errors)
        self._audit_duplicate_publications(records["publication"], errors)
        self._audit_duplicate_analytics(records["analytics"], errors)
        self._audit_projection_receipts(records["experiment"], errors)
        result = {
            "ok": not errors,
            "audit_ok": not errors,
            "schema_version": SCHEMA_VERSION,
            "environment_class": self.environment_class,
            "counts": counts,
            "coverage": [
                "entity_counts",
                "required_fields",
                "schema_validity",
                "referential_integrity",
                "environment_consistency",
                "source_digest_integrity",
                "route_cardinality_and_identity",
                "publication_url_id_approval_immutability",
                "strict_timestamps",
                "analytics_scope_and_unknown_safety",
                "outcome_review_inputs",
                "decision_exact_analytics_evidence_closure_and_confidence",
                "projection_receipt_identity_hash_and_semantic_integrity",
                "effective_publication_correction_head",
                "duplicate_identities",
                "state_transitions",
            ],
            "errors": errors,
        }
        if record_run:
            audit_record = {
                "id": f"XAU-{uuid4().hex[:10]}",
                **self._base(),
                "audit_version": SCHEMA_VERSION,
                "audit_ok": result["ok"],
                "counts": counts,
                "error_count": len(errors),
                "error_digest": hash_json(errors),
                "coverage": result["coverage"],
                "runtime_executed_at": now_iso(),
            }
            audit_record["record_digest"] = semantic_digest(audit_record)
            stored = self.store.append("audit_run", audit_record)
            result["audit_run_id"] = stored["id"]
        return result

    def _validate_common(self, record: dict[str, Any]) -> None:
        require_fields(record, ("id", "schema_version", "environment_class", "created_at"))
        if record["schema_version"] != SCHEMA_VERSION:
            raise ValueError("unsupported or legacy schema_version")
        if record["environment_class"] != self.environment_class:
            raise ValueError("record is outside the audit environment")
        validate_timestamp(record["created_at"], "created_at")

    def _validate_source(self, source: dict[str, Any]) -> None:
        self._validate_common(source)
        require_fields(
            source,
            (
                "title",
                "origin",
                "thesis",
                "proof",
                "audience",
                "pillar",
                "provenance",
                "digest",
            ),
        )
        require_text(source["thesis"], "thesis")
        require_text(source["proof"], "proof")
        if source.get("owner_approved") is not True:
            raise ValueError("source is not owner-approved")
        if not isinstance(source["provenance"], dict) or not source["provenance"]:
            raise ValueError("provenance must be a non-empty object")
        validate_sha256(source["digest"], "digest")
        if source["digest"] != semantic_digest(source):
            raise ValueError("source digest mismatch")

    def _validate_experiment(self, experiment: dict[str, Any]) -> None:
        self._validate_common(experiment)
        require_fields(
            experiment,
            ("source_id", "source_digest", "routes", "primary_variable", "hypothesis", "status"),
        )
        source = self._get_same_environment("source", experiment["source_id"])
        if experiment["source_digest"] != source.get("digest"):
            raise ValueError("source digest mismatch")
        routes = experiment["routes"]
        if not isinstance(routes, list) or len(routes) != 3:
            raise ValueError("expected exactly three routes")
        route_ids = [route.get("id") for route in routes]
        if len(set(route_ids)) != 3 or None in route_ids:
            raise ValueError("route identities must be unique")
        for route in routes:
            require_fields(
                route,
                (
                    "id",
                    "format",
                    "job",
                    "draft",
                    "route_class",
                    "strategic_differentiation",
                    "source_digest",
                    "input_hash",
                ),
            )
            if route["route_class"] != "fixed_template" or route["strategic_differentiation"] != "unvalidated":
                raise ValueError("P00 routes must be truthfully labeled fixed templates")
            expected = dict(route)
            supplied_hash = expected.pop("input_hash")
            if supplied_hash != hash_json(expected):
                raise ValueError(f"route input hash mismatch: {route['id']}")
        if experiment["status"] not in EXPERIMENT_TRANSITIONS:
            raise ValueError("invalid experiment status")
        champion = experiment.get("champion_route_id")
        if experiment["status"] != "routes_ready" and champion not in route_ids:
            raise ValueError("non-ready experiment requires a valid champion")
        if experiment["status"] in {"published", "measuring", "review_ready", "decided"}:
            if not experiment.get("publication_id") or not experiment.get(
                "effective_publication_id"
            ):
                raise ValueError("published experiment requires publication head identities")
            expected_head = self.resolve_effective_publication(
                experiment["publication_id"]
            )["id"]
            if experiment["effective_publication_id"] != expected_head:
                raise ValueError("experiment effective publication head is stale")
        if experiment.get("record_digest") != semantic_digest(experiment):
            raise ValueError("experiment record digest mismatch")

    def _validate_approval(self, approval: dict[str, Any]) -> None:
        self._validate_common(approval)
        require_fields(
            approval,
            (
                "version",
                "experiment_id",
                "selected_route_id",
                "copy_hash",
                "media_manifest_hash",
                "approver",
                "policy_version",
                "approved_at",
                "publication_intent",
                "record_digest",
            ),
        )
        validate_timestamp(approval["approved_at"], "approved_at")
        validate_sha256(approval["copy_hash"], "copy_hash")
        validate_sha256(approval["media_manifest_hash"], "media_manifest_hash")
        if approval["media_manifest_hash"] != hash_json(media_manifest(approval.get("media_manifest"))):
            raise ValueError("approval media manifest hash mismatch")
        if approval["policy_version"] != "P02-v1":
            raise ValueError("approval policy is not P02-v1")
        if approval["record_digest"] != semantic_digest(approval):
            raise ValueError("approval record digest mismatch")

    def _validate_publication(self, publication: dict[str, Any]) -> None:
        self._validate_common(publication)
        require_fields(
            publication,
            (
                "experiment_id",
                "selected_route_id",
                "route_input_hash",
                "x_post_id",
                "x_url",
                "published_at",
                "final_text",
                "copy_hash",
                "format",
                "media_manifest_hash",
                "approval_id",
                "approval_receipt_digest",
                "creative_digest",
                "publication_intent",
            ),
        )
        experiment = self._get_same_environment("experiment", publication["experiment_id"])
        route = next(
            (row for row in experiment["routes"] if row["id"] == publication["selected_route_id"]),
            None,
        )
        if route is None or route["input_hash"] != publication["route_input_hash"]:
            raise ValueError("publication route reference or hash is invalid")
        validate_url_id(publication["x_url"], publication["x_post_id"])
        validate_timestamp(publication["published_at"], "published_at")
        self._validate_thread(
            publication["format"],
            publication.get("thread_segments", []),
            str(publication["x_post_id"]),
            publication["x_url"],
            publication["final_text"],
        )
        if publication["copy_hash"] != hash_json(
            _copy_payload(publication["final_text"], publication.get("thread_segments", []))
        ):
            raise ValueError("publication copy hash mismatch")
        if publication["media_manifest_hash"] != hash_json(
            media_manifest(publication.get("media_manifest"))
        ):
            raise ValueError("publication media manifest hash mismatch")
        approval = self._get_same_environment("approval", publication["approval_id"])
        self._validate_approval(approval)
        if approval["record_digest"] != publication["approval_receipt_digest"]:
            raise ValueError("publication approval receipt digest mismatch")
        for field in (
            "experiment_id",
            "selected_route_id",
            "copy_hash",
            "media_manifest_hash",
            "publication_intent",
            "distribution_action_id",
            "supersedes_publication_id",
        ):
            if approval.get(field) != publication.get(field):
                raise ValueError(f"publication approval mismatch: {field}")
        if publication["creative_digest"] != semantic_digest(publication, "creative_digest"):
            raise ValueError("publication creative digest mismatch")

    def _validate_analytics(self, row: dict[str, Any]) -> None:
        self._validate_common(row)
        require_fields(
            row,
            (
                "publication_id",
                "checkpoint",
                "captured_at",
                "source",
                "quality",
                "window",
                "scope",
                "metrics",
                "observation_key",
                "record_digest",
            ),
        )
        publication = self._get_same_environment("publication", row["publication_id"])
        effective_publication = self.resolve_effective_publication(publication["id"])
        if effective_publication["id"] != publication["id"]:
            raise ValueError("analytics references a superseded publication, not its effective head")
        validate_timestamp(row["captured_at"], "captured_at")
        if row["checkpoint"] not in VALID_CHECKPOINTS:
            raise ValueError("invalid checkpoint")
        if row["source"] not in VALID_ANALYTICS_SOURCES:
            raise ValueError("invalid analytics source")
        if row["quality"] not in VALID_ANALYTICS_QUALITY:
            raise ValueError("invalid analytics quality")
        window = row["window"]
        if not isinstance(window, dict):
            raise ValueError("window must be an object")
        require_fields(window, ("start_at", "end_at"))
        validate_timestamp(window["start_at"], "window.start_at")
        validate_timestamp(window["end_at"], "window.end_at")
        if row["scope"] not in VALID_SCOPES:
            raise ValueError("invalid analytics scope")
        if row["scope"] == "thread_segment":
            segment_ids = {str(item["post_id"]) for item in publication.get("thread_segments", [])}
            if row.get("segment_post_id") not in segment_ids:
                raise ValueError("analytics segment does not belong to publication")
        metrics = row["metrics"]
        if not isinstance(metrics, dict) or set(metrics) != set(ANALYTICS_FIELDS):
            raise ValueError("analytics metrics do not match the canonical field scope")
        for field, value in metrics.items():
            number_or_none(value, field)
        if all(value is None for value in metrics.values()) and row["quality"] not in {
            "unavailable",
            "error",
        }:
            raise ValueError("known-quality analytics cannot have all metrics unknown")
        expected_key = hash_json(
            {
                "publication_id": row["publication_id"],
                "window": row["window"],
                "scope": row["scope"],
                "segment_post_id": row.get("segment_post_id"),
                "source": row["source"],
            }
        )
        if row["observation_key"] != expected_key:
            raise ValueError("analytics observation key mismatch")
        if row["record_digest"] != semantic_digest(row):
            raise ValueError("analytics record digest mismatch")

    def _validate_review(self, review: dict[str, Any]) -> None:
        self._validate_common(review)
        require_fields(
            review,
            (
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
                "record_digest",
            ),
        )
        publication = self.resolve_effective_publication(review["publication_id"])
        if review["experiment_id"] != publication["experiment_id"]:
            raise ValueError("review experiment reference mismatch")
        if not isinstance(review["analytics_ids"], list) or not review["analytics_ids"]:
            raise ValueError("review requires analytics inputs")
        for analytics_id in review["analytics_ids"]:
            analytics = self._get_same_environment("analytics", analytics_id)
            if analytics["publication_id"] != publication["id"]:
                raise ValueError("review analytics reference is broken")
        if "confounders" not in review or not isinstance(review["confounders"], list):
            raise ValueError("review confounders must be a list")
        validate_timestamp(review["reviewed_at"], "reviewed_at")
        if review["record_digest"] != semantic_digest(review):
            raise ValueError("review record digest mismatch")

    def _validate_decision(self, decision: dict[str, Any]) -> None:
        self._validate_common(decision)
        require_fields(
            decision,
            (
                "version",
                "experiment_id",
                "publication_id",
                "outcome_review_id",
                "confidence",
                "confidence_basis",
                "distinct_publication_count",
                "analytics_snapshot_count",
                "deduplicated_observation_count",
                "confidence_rationale",
                "analytics_evidence_ids",
                "analytics_evidence_digests",
                "evidence_ids",
                "record_digest",
            ),
        )
        experiment = self._get_same_environment("experiment", decision["experiment_id"])
        review = self._get_same_environment("outcome_review", decision["outcome_review_id"])
        if experiment.get("outcome_review_id") != review["id"]:
            raise ValueError("decision OutcomeReview reference mismatch")
        expected = self._confidence_basis(review)
        effective_publication = self.resolve_effective_publication(
            experiment["publication_id"]
        )
        if decision["publication_id"] != effective_publication["id"]:
            raise ValueError("decision does not reference the effective publication head")
        if decision["confidence"] != expected["calculated_confidence"]:
            raise ValueError("decision confidence is unsupported")
        for field in (
            "distinct_publication_count",
            "analytics_snapshot_count",
            "deduplicated_observation_count",
        ):
            if decision[field] != expected[field]:
                raise ValueError(f"decision confidence basis mismatch: {field}")
        required_evidence = {
            experiment["source_id"],
            decision["publication_id"],
            review["id"],
            *expected["analytics_evidence_ids"],
        }
        if not required_evidence.issubset(set(decision["evidence_ids"])):
            raise ValueError("decision evidence references are incomplete")
        if decision["analytics_evidence_ids"] != expected["analytics_evidence_ids"]:
            raise ValueError(
                "decision analytics evidence does not exactly close its OutcomeReview"
            )
        if decision["analytics_evidence_digests"] != expected[
            "analytics_evidence_digests"
        ]:
            raise ValueError("decision analytics evidence digest closure is invalid")
        if decision["record_digest"] != semantic_digest(decision):
            raise ValueError("decision record digest mismatch")

    def _audit_histories(self, errors: list[str]) -> None:
        for entity in CANONICAL_ENTITIES:
            grouped: dict[str, list[dict[str, Any]]] = defaultdict(list)
            for row in self.store.history(entity):
                grouped[row.get("id", "<missing-id>")].append(row)
            for record_id, history in grouped.items():
                if entity != "experiment" and len(history) > 1:
                    errors.append(f"{entity} {record_id}: immutable identity has revisions")
                if entity == "experiment" and len(history) > 1:
                    statuses = [row.get("status") for row in history]
                    for index, (old, new) in enumerate(zip(statuses, statuses[1:])):
                        if new == old:
                            before = _clean(history[index])
                            after = _clean(history[index + 1])
                            changed = {
                                key
                                for key in set(before) | set(after)
                                if key != "record_digest" and before.get(key) != after.get(key)
                            }
                            if changed != {"effective_publication_id"}:
                                errors.append(
                                    f"experiment {record_id}: invalid same-state changes "
                                    f"{sorted(changed)}"
                                )
                        elif new not in EXPERIMENT_TRANSITIONS.get(old, set()):
                            errors.append(
                                f"experiment {record_id}: invalid state transition {old} -> {new}"
                            )
                    for field in ("environment_class", "source_id", "source_digest", "routes"):
                        values = [row.get(field) for row in history]
                        if any(value != values[0] for value in values[1:]):
                            errors.append(f"experiment {record_id}: immutable field changed: {field}")

    def _audit_duplicate_publications(
        self, publications: list[dict[str, Any]], errors: list[str]
    ) -> None:
        identities: set[tuple[str, str]] = set()
        intents: dict[tuple[str, str, str], list[dict[str, Any]]] = defaultdict(list)
        for row in publications:
            identity = (str(row.get("x_post_id")), str(row.get("x_url")))
            if identity in identities:
                errors.append(f"publication {row.get('id')}: duplicate confirmed platform identity")
            identities.add(identity)
            intents[
                (
                    str(row.get("experiment_id")),
                    str(row.get("selected_route_id")),
                    str(row.get("publication_intent")),
                )
            ].append(row)
        for key, rows in intents.items():
            if len(rows) < 2:
                continue
            for row in rows[1:]:
                if not row.get("distribution_action_id") and not row.get("supersedes_publication_id"):
                    errors.append(
                        f"publication {row.get('id')}: duplicate intent without approved separation"
                    )
                if row.get("supersedes_publication_id") and not any(
                    prior["id"] == row["supersedes_publication_id"] for prior in rows
                ):
                    errors.append(f"publication {row.get('id')}: superseded publication is missing")
        for row in publications:
            try:
                head = self.resolve_effective_publication(row["id"])
                if head.get("supersedes_publication_id"):
                    root_id = head.get("publication_root_id")
                    expected_root = row.get("publication_root_id") or row["id"]
                    if root_id != expected_root:
                        errors.append(
                            f"publication {head.get('id')}: correction root identity mismatch"
                        )
            except (KeyError, ValueError) as exc:
                errors.append(f"publication {row.get('id')}: {exc}")

    def _audit_duplicate_analytics(self, analytics: list[dict[str, Any]], errors: list[str]) -> None:
        groups: dict[str, list[dict[str, Any]]] = defaultdict(list)
        for row in analytics:
            groups[str(row.get("observation_key"))].append(row)
        for key, rows in groups.items():
            if len(rows) < 2:
                continue
            chain = {row.get("id") for row in rows}
            for row in rows[1:]:
                if row.get("correction_of_id") not in chain:
                    errors.append(
                        f"analytics {row.get('id')}: duplicate observation {key} is not a correction"
                    )

    def _audit_projection_receipts(
        self, experiments: list[dict[str, Any]], errors: list[str]
    ) -> None:
        receipts = self.store.latest_all("projection_receipt")
        terminal_experiments = {row["id"] for row in experiments if row.get("status") == "decided"}
        for experiment_id in terminal_experiments:
            if not any(
                row.get("experiment_id") == experiment_id and row.get("terminal_status") is True
                for row in receipts
            ):
                errors.append(
                    f"projection_receipt {experiment_id}: decided loop requires a terminal receipt"
                )
        for receipt in receipts:
            label = receipt.get("id", "<missing-id>")
            try:
                self._validate_common(receipt)
                require_fields(
                    receipt,
                    (
                        "projection_version",
                        "projection_semantics_version",
                        "experiment_id",
                        "projection_type",
                        "projection_payload",
                        "projection_inputs_digest",
                        "source_entity_hashes",
                        "allowed_fields",
                        "omitted_private_fields",
                        "output_path",
                        "output_hash",
                        "deterministic_timestamp_input",
                        "record_digest",
                    ),
                )
                validate_timestamp(
                    receipt["deterministic_timestamp_input"], "deterministic_timestamp_input"
                )
                validate_sha256(receipt["output_hash"], "output_hash")
                validate_sha256(
                    receipt["projection_inputs_digest"], "projection_inputs_digest"
                )
                path = Path(receipt["output_path"])
                if not path.exists() or hash_text(path.read_text(encoding="utf-8")) != receipt["output_hash"]:
                    raise ValueError("projection output is missing or its hash changed")
                from .dystopia import validate_projection_receipt_semantics

                validate_projection_receipt_semantics(receipt)
                if receipt["record_digest"] != semantic_digest(receipt):
                    raise ValueError("projection receipt digest mismatch")
            except (KeyError, TypeError, ValueError) as exc:
                errors.append(f"projection_receipt {label}: {exc}")
