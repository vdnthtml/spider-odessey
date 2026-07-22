from __future__ import annotations

import hashlib
import json
import re
from pathlib import Path
from typing import Any
from uuid import uuid4

from .store import JsonlStore, now_iso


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

VALID_FORMATS = {"standalone", "thread", "quote_post", "reply"}
VALID_CONFIDENCE = {"low", "medium", "high"}


def canonical_digest(payload: dict[str, Any]) -> str:
    clean = {k: v for k, v in payload.items() if k not in {"digest", "id", "created_at"}}
    raw = json.dumps(clean, ensure_ascii=False, sort_keys=True, separators=(",", ":"))
    return hashlib.sha256(raw.encode("utf-8")).hexdigest()


def _required(payload: dict[str, Any], fields: tuple[str, ...]) -> None:
    missing = [field for field in fields if payload.get(field) in (None, "", [])]
    if missing:
        raise ValueError(f"Missing required fields: {', '.join(missing)}")


def _number_or_none(value: Any, field: str) -> int | float | None:
    if value is None or value == "":
        return None
    if isinstance(value, bool) or not isinstance(value, (int, float)) or value < 0:
        raise ValueError(f"{field} must be a non-negative number or null")
    return value


class XContentEngine:
    """Six-entity learning loop. It does not publish or engage on X."""

    def __init__(self, state_root: str | Path):
        self.store = JsonlStore(state_root)

    def initialize(self) -> None:
        self.store.initialize()

    def add_source(self, payload: dict[str, Any]) -> dict[str, Any]:
        _required(
            payload,
            ("title", "origin", "thesis", "proof", "audience", "pillar", "owner_approved"),
        )
        if payload["owner_approved"] is not True:
            raise ValueError("Source must be explicitly owner-approved for this experiment")
        record = {
            "id": payload.get("id") or f"XS-{uuid4().hex[:10]}",
            "title": payload["title"],
            "origin": payload["origin"],
            "thesis": payload["thesis"],
            "proof": payload["proof"],
            "implication": payload.get("implication", ""),
            "tension": payload.get("tension", payload["thesis"]),
            "question": payload.get("question", "What would change your mind?"),
            "audience": payload["audience"],
            "pillar": payload["pillar"],
            "voice_phrases": payload.get("voice_phrases", []),
            "evidence_ids": payload.get("evidence_ids", []),
            "owner_approved": True,
            "created_at": payload.get("created_at") or now_iso(),
        }
        record["digest"] = canonical_digest(record)
        return self.store.append("source", record)

    def create_experiment(
        self,
        source_id: str,
        primary_variable: str,
        hypothesis: str,
    ) -> dict[str, Any]:
        source = self.store.get("source", source_id)
        if not source["owner_approved"]:
            raise ValueError("Unapproved source cannot create an experiment")
        proof = source["proof"].strip()
        implication = source.get("implication", "").strip()
        route_1 = {
            "id": "route_1",
            "format": "standalone",
            "job": "Earn an intentional stop, then deliver proof and consequence.",
            "expected_actions": ["dwell", "reply", "repost", "profile_click"],
            "draft": f"{source['tension'].strip()}\n\n{proof}\n\n{implication}".strip(),
        }
        route_2 = {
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
        }
        route_3 = {
            "id": "route_3",
            "format": "reply",
            "job": "Add specific value inside an existing relevant conversation.",
            "expected_actions": ["reply", "profile_click", "follow_author"],
            "draft": f"{source['thesis'].strip()}\n\n{proof}\n\n{source['question'].strip()}",
        }
        record = {
            "id": f"XE-{uuid4().hex[:10]}",
            "source_id": source_id,
            "source_digest": source["digest"],
            "routes": [route_1, route_2, route_3],
            "champion_route_id": None,
            "primary_variable": primary_variable,
            "hypothesis": hypothesis,
            "controlled_variables": [],
            "confounders": [],
            "status": "routes_ready",
            "created_at": now_iso(),
        }
        return self.store.append("experiment", record)

    def select_champion(
        self,
        experiment_id: str,
        route_id: str,
        controlled_variables: list[str] | None = None,
        confounders: list[str] | None = None,
    ) -> dict[str, Any]:
        experiment = self.store.get("experiment", experiment_id)
        route_ids = {route["id"] for route in experiment["routes"]}
        if route_id not in route_ids:
            raise ValueError(f"Unknown route {route_id}; choose one of {sorted(route_ids)}")
        updated = {k: v for k, v in experiment.items() if not k.startswith("_")}
        updated.update(
            champion_route_id=route_id,
            controlled_variables=controlled_variables or [],
            confounders=confounders or [],
            status="champion_selected",
        )
        return self.store.append("experiment", updated)

    def record_publication(self, payload: dict[str, Any]) -> dict[str, Any]:
        _required(
            payload,
            ("experiment_id", "x_post_id", "x_url", "published_at", "final_text", "manual_approved"),
        )
        if payload["manual_approved"] is not True:
            raise ValueError("Publication requires explicit final approval")
        if not re.match(r"^https://(x\.com|twitter\.com)/.+/status/\d+", payload["x_url"]):
            raise ValueError("x_url must be a canonical X/Twitter status URL")
        experiment = self.store.get("experiment", payload["experiment_id"])
        if experiment["status"] != "champion_selected":
            raise ValueError("Select one human-approved champion before publication")
        record = {
            "id": payload.get("id") or f"XP-{uuid4().hex[:10]}",
            "experiment_id": payload["experiment_id"],
            "x_post_id": str(payload["x_post_id"]),
            "x_url": payload["x_url"],
            "published_at": payload["published_at"],
            "final_text": payload["final_text"],
            "format": payload.get("format", "standalone"),
            "thread_segments": payload.get("thread_segments", []),
            "media_hash": payload.get("media_hash"),
            "conversation_id": payload.get("conversation_id"),
            "in_reply_to_post_id": payload.get("in_reply_to_post_id"),
            "version": payload.get("version", 1),
            "manual_approved": True,
            "created_at": now_iso(),
        }
        if record["format"] not in VALID_FORMATS:
            raise ValueError(f"Unsupported X format: {record['format']}")
        if record["format"] == "thread":
            segments = record["thread_segments"]
            if not isinstance(segments, list) or len(segments) < 2:
                raise ValueError("Thread publications require at least two ordered thread_segments")
            required_segment_fields = {"position", "post_id", "url", "text"}
            if any(not required_segment_fields.issubset(segment) for segment in segments):
                raise ValueError("Each thread segment requires position, post_id, url, and text")
            positions = [segment["position"] for segment in segments]
            if positions != list(range(1, len(segments) + 1)):
                raise ValueError("Thread segment positions must be ordered from 1 without gaps")
            if str(segments[0]["post_id"]) != record["x_post_id"] or segments[0]["url"] != record["x_url"]:
                raise ValueError("Thread root segment must match x_post_id and x_url")
        record["creative_digest"] = canonical_digest(record)
        publication = self.store.append("publication", record)
        updated = {k: v for k, v in experiment.items() if not k.startswith("_")}
        updated["status"] = "published"
        updated["publication_id"] = publication["id"]
        self.store.append("experiment", updated)
        return publication

    def add_analytics(self, payload: dict[str, Any]) -> dict[str, Any]:
        _required(payload, ("publication_id", "checkpoint", "captured_at", "source", "quality"))
        self.store.get("publication", payload["publication_id"])
        metrics = {field: _number_or_none(payload.get(field), field) for field in ANALYTICS_FIELDS}
        if all(value is None for value in metrics.values()):
            raise ValueError("At least one analytics metric must be known")
        record = {
            "id": payload.get("id") or f"XA-{uuid4().hex[:10]}",
            "publication_id": payload["publication_id"],
            "checkpoint": payload["checkpoint"],
            "captured_at": payload["captured_at"],
            "source": payload["source"],
            "quality": payload["quality"],
            "window": payload.get("window"),
            "scope": payload.get("scope", "root_post"),
            "segment_post_id": payload.get("segment_post_id"),
            "organic_only": payload.get("organic_only"),
            "metrics": metrics,
            "evidence_note": payload.get("evidence_note", ""),
            "negative_feedback_visibility": "not exposed in standard creator analytics; remain unknown",
        }
        if record["scope"] not in {"root_post", "thread_segment", "thread_total"}:
            raise ValueError("Analytics scope must be root_post, thread_segment, or thread_total")
        if record["scope"] == "thread_segment" and not record["segment_post_id"]:
            raise ValueError("thread_segment analytics require segment_post_id")
        return self.store.append("analytics", record)

    def add_outcome_review(self, payload: dict[str, Any]) -> dict[str, Any]:
        _required(
            payload,
            ("publication_id", "worked", "failed", "unexpected", "audience_fit", "reviewed_by"),
        )
        publication = self.store.get("publication", payload["publication_id"])
        record = {
            "id": payload.get("id") or f"XR-{uuid4().hex[:10]}",
            "publication_id": payload["publication_id"],
            "experiment_id": publication["experiment_id"],
            "worked": payload["worked"],
            "failed": payload["failed"],
            "unexpected": payload["unexpected"],
            "reply_quality": payload.get("reply_quality", "unknown"),
            "audience_fit": payload["audience_fit"],
            "pain_discovered": payload.get("pain_discovered", ""),
            "proof_discovered": payload.get("proof_discovered", ""),
            "business_outcomes": payload.get("business_outcomes", {}),
            "reviewed_at": payload.get("reviewed_at") or now_iso(),
            "reviewed_by": payload["reviewed_by"],
        }
        review = self.store.append("outcome_review", record)
        experiment = self.store.get("experiment", publication["experiment_id"])
        updated = {k: v for k, v in experiment.items() if not k.startswith("_")}
        updated["status"] = "reviewed"
        updated["outcome_review_id"] = review["id"]
        self.store.append("experiment", updated)
        return review

    def create_decision(self, experiment_id: str) -> dict[str, Any]:
        experiment = self.store.get("experiment", experiment_id)
        publication_id = experiment.get("publication_id")
        review_id = experiment.get("outcome_review_id")
        if not publication_id or not review_id:
            raise ValueError("Decision requires a publication and human Outcome Review")
        analytics = [
            row for row in self.store.latest_all("analytics") if row["publication_id"] == publication_id
        ]
        if not analytics:
            raise ValueError("Decision requires publication-linked analytics")
        analytics.sort(key=lambda row: row["captured_at"])
        latest = analytics[-1]
        metrics = latest["metrics"]
        review = self.store.get("outcome_review", review_id)
        impressions = metrics.get("impressions")
        meaningful = sum(
            metrics.get(name) or 0
            for name in ("replies", "reposts", "quotes", "bookmarks", "follows")
        )
        rate = (meaningful / impressions) if impressions else None
        confidence = "medium" if len(analytics) >= 2 and (impressions or 0) >= 1000 else "low"
        metric_sentence = (
            f"Latest checkpoint has {impressions} impressions and {meaningful} observable meaningful actions"
            if impressions is not None
            else f"Latest checkpoint has {meaningful} observable meaningful actions; impressions are unknown"
        )
        if rate is not None:
            metric_sentence += f" ({rate:.2%} diagnostic rate, not an algorithm score)"
        record = {
            "id": f"XD-{uuid4().hex[:10]}",
            "experiment_id": experiment_id,
            "publication_id": publication_id,
            "because": f"{review['worked']} {metric_sentence}.",
            "failed_because": review["failed"],
            "keep": review["worked"],
            "stop": review["failed"],
            "test_next": (
                f"Run one new experiment changing only '{experiment['primary_variable']}' while retaining the proven source and approval controls."
            ),
            "confidence": confidence,
            "evidence_ids": [
                experiment["source_id"],
                publication_id,
                *[row["id"] for row in analytics],
                review_id,
            ],
            "claim_boundary": (
                "Account-local correlation only. This decision does not establish an X-wide weight, threshold, or causal algorithm rule."
            ),
            "created_at": now_iso(),
        }
        decision = self.store.append("decision", record)
        updated = {k: v for k, v in experiment.items() if not k.startswith("_")}
        updated["status"] = "decided"
        updated["decision_id"] = decision["id"]
        self.store.append("experiment", updated)
        return decision

    def audit(self) -> dict[str, Any]:
        errors: list[str] = []
        counts = {entity: len(self.store.latest_all(entity)) for entity in (
            "source", "experiment", "publication", "analytics", "outcome_review", "decision"
        )}
        for experiment in self.store.latest_all("experiment"):
            if len(experiment.get("routes", [])) != 3:
                errors.append(f"{experiment['id']}: expected exactly three routes")
            if experiment.get("source_id"):
                try:
                    source = self.store.get("source", experiment["source_id"])
                    if experiment.get("source_digest") != source.get("digest"):
                        errors.append(f"{experiment['id']}: source digest mismatch")
                except KeyError:
                    errors.append(f"{experiment['id']}: source missing")
        return {"ok": not errors, "counts": counts, "errors": errors}
