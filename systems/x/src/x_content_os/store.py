from __future__ import annotations

import fcntl
import json
import os
from datetime import datetime, timezone
from pathlib import Path
from typing import Any


ENVIRONMENT_CLASSES = {"demo", "real"}

ENTITY_FILES = {
    "source": "sources.jsonl",
    "experiment": "experiments.jsonl",
    "publication": "publications.jsonl",
    "analytics": "analytics.jsonl",
    "outcome_review": "outcome_reviews.jsonl",
    "decision": "decisions.jsonl",
    "approval": "approvals.jsonl",
    "projection_receipt": "projection_receipts.jsonl",
    "audit_run": "audit_runs.jsonl",
}

IMMUTABLE_ENTITIES = {
    "source",
    "publication",
    "analytics",
    "outcome_review",
    "decision",
    "approval",
    "projection_receipt",
    "audit_run",
}

EXPERIMENT_TRANSITIONS = {
    "routes_ready": {"champion_selected"},
    "champion_selected": {"published"},
    "published": {"measuring"},
    "measuring": {"measuring", "review_ready"},
    "review_ready": {"decided"},
    "decided": set(),
}


def now_iso() -> str:
    return datetime.now(timezone.utc).replace(microsecond=0).isoformat()


def effective_environment(record: dict[str, Any]) -> str:
    """Legacy records are DEMO for isolation only; validation still flags the missing field."""
    value = record.get("environment_class", "demo")
    return value if value in ENVIRONMENT_CLASSES else "invalid"


class JsonlStore:
    """Append-only, environment-partitioned record store with locked writes."""

    def __init__(self, root: str | Path, environment_class: str = "demo"):
        if environment_class not in ENVIRONMENT_CLASSES:
            raise ValueError("environment_class must be demo or real")
        self.root = Path(root)
        self.environment_class = environment_class

    def initialize(self) -> None:
        self.root.mkdir(parents=True, exist_ok=True)
        for filename in ENTITY_FILES.values():
            path = self.root / filename
            path.touch(exist_ok=True)

    def _path(self, entity: str) -> Path:
        if entity not in ENTITY_FILES:
            raise ValueError(f"Unknown entity: {entity}")
        return self.root / ENTITY_FILES[entity]

    def history(self, entity: str, *, all_environments: bool = False) -> list[dict[str, Any]]:
        path = self._path(entity)
        if not path.exists():
            return []
        records: list[dict[str, Any]] = []
        for line_number, line in enumerate(path.read_text(encoding="utf-8").splitlines(), 1):
            if not line.strip():
                continue
            try:
                record = json.loads(line)
            except json.JSONDecodeError as exc:
                raise ValueError(f"Invalid JSON in {path}:{line_number}") from exc
            if all_environments or effective_environment(record) == self.environment_class:
                records.append(record)
        return records

    def latest_all(self, entity: str, *, all_environments: bool = False) -> list[dict[str, Any]]:
        latest: dict[str, dict[str, Any]] = {}
        for record in self.history(entity, all_environments=all_environments):
            if not record.get("id"):
                raise ValueError(f"{entity} record missing id")
            latest[record["id"]] = record
        return list(latest.values())

    def get(self, entity: str, record_id: str) -> dict[str, Any]:
        matches = [r for r in self.history(entity) if r.get("id") == record_id]
        if not matches:
            all_matches = [
                r for r in self.history(entity, all_environments=True) if r.get("id") == record_id
            ]
            if all_matches:
                raise ValueError(
                    f"Cross-environment reference denied: {entity} {record_id} is not "
                    f"{self.environment_class}"
                )
            raise KeyError(f"{entity} not found: {record_id}")
        return matches[-1]

    def append(self, entity: str, record: dict[str, Any]) -> dict[str, Any]:
        self.initialize()
        if not record.get("id"):
            raise ValueError(f"{entity} record requires id")
        if record.get("environment_class") != self.environment_class:
            raise ValueError(
                f"{entity} environment_class must be immutable {self.environment_class}"
            )
        path = self._path(entity)
        with path.open("a+", encoding="utf-8") as handle:
            fcntl.flock(handle.fileno(), fcntl.LOCK_EX)
            handle.seek(0)
            prior = []
            for line_number, line in enumerate(handle.read().splitlines(), 1):
                if not line.strip():
                    continue
                try:
                    existing = json.loads(line)
                except json.JSONDecodeError as exc:
                    raise ValueError(f"Invalid JSON in {path}:{line_number}") from exc
                if existing.get("id") == record["id"]:
                    prior.append(existing)
            if prior:
                previous = prior[-1]
                if effective_environment(previous) != self.environment_class:
                    raise ValueError("environment_class cannot change across revisions")
                if entity in IMMUTABLE_ENTITIES:
                    raise ValueError(f"{entity} identity is immutable: {record['id']}")
                if entity == "experiment":
                    old_status = previous.get("status")
                    new_status = record.get("status")
                    if new_status == old_status:
                        previous_public = {
                            key: value for key, value in previous.items() if not key.startswith("_")
                        }
                        changed = {
                            key
                            for key in set(previous_public) | set(record)
                            if key != "record_digest"
                            and previous_public.get(key) != record.get(key)
                        }
                        if changed != {"effective_publication_id"} or not record.get(
                            "effective_publication_id"
                        ):
                            raise ValueError(
                                "Same-state experiment update may only advance "
                                "effective_publication_id"
                            )
                    elif new_status not in EXPERIMENT_TRANSITIONS.get(old_status, set()):
                        raise ValueError(
                            f"Invalid experiment transition: {old_status} -> {new_status}"
                        )
                    for field in ("environment_class", "source_id", "source_digest", "routes"):
                        if previous.get(field) != record.get(field):
                            raise ValueError(f"Experiment field is immutable: {field}")
            stamped = dict(record)
            stamped["_revision"] = len(prior) + 1
            stamped["_recorded_at"] = now_iso()
            handle.seek(0, os.SEEK_END)
            handle.write(json.dumps(stamped, ensure_ascii=False, sort_keys=True) + "\n")
            handle.flush()
            os.fsync(handle.fileno())
            fcntl.flock(handle.fileno(), fcntl.LOCK_UN)
        return stamped
