from __future__ import annotations

import json
import os
from datetime import datetime, timezone
from pathlib import Path
from typing import Any


ENTITY_FILES = {
    "source": "sources.jsonl",
    "experiment": "experiments.jsonl",
    "publication": "publications.jsonl",
    "analytics": "analytics.jsonl",
    "outcome_review": "outcome_reviews.jsonl",
    "decision": "decisions.jsonl",
}


def now_iso() -> str:
    return datetime.now(timezone.utc).replace(microsecond=0).isoformat()


class JsonlStore:
    """Append-only record store. Updates create revisions; history is never rewritten."""

    def __init__(self, root: str | Path):
        self.root = Path(root)

    def initialize(self) -> None:
        self.root.mkdir(parents=True, exist_ok=True)
        for filename in ENTITY_FILES.values():
            path = self.root / filename
            path.touch(exist_ok=True)

    def _path(self, entity: str) -> Path:
        if entity not in ENTITY_FILES:
            raise ValueError(f"Unknown entity: {entity}")
        return self.root / ENTITY_FILES[entity]

    def history(self, entity: str) -> list[dict[str, Any]]:
        path = self._path(entity)
        if not path.exists():
            return []
        records: list[dict[str, Any]] = []
        for line_number, line in enumerate(path.read_text(encoding="utf-8").splitlines(), 1):
            if not line.strip():
                continue
            try:
                records.append(json.loads(line))
            except json.JSONDecodeError as exc:
                raise ValueError(f"Invalid JSON in {path}:{line_number}") from exc
        return records

    def latest_all(self, entity: str) -> list[dict[str, Any]]:
        latest: dict[str, dict[str, Any]] = {}
        for record in self.history(entity):
            latest[record["id"]] = record
        return list(latest.values())

    def get(self, entity: str, record_id: str) -> dict[str, Any]:
        matches = [r for r in self.history(entity) if r.get("id") == record_id]
        if not matches:
            raise KeyError(f"{entity} not found: {record_id}")
        return matches[-1]

    def append(self, entity: str, record: dict[str, Any]) -> dict[str, Any]:
        self.initialize()
        if not record.get("id"):
            raise ValueError(f"{entity} record requires id")
        prior = [r for r in self.history(entity) if r.get("id") == record["id"]]
        stamped = dict(record)
        stamped["_revision"] = len(prior) + 1
        stamped["_recorded_at"] = now_iso()
        path = self._path(entity)
        with path.open("a", encoding="utf-8") as handle:
            handle.write(json.dumps(stamped, ensure_ascii=False, sort_keys=True) + "\n")
            handle.flush()
            os.fsync(handle.fileno())
        return stamped

