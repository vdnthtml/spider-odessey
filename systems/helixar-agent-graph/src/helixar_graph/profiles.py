from __future__ import annotations

import json
from dataclasses import dataclass
from pathlib import Path
from typing import Any


@dataclass(frozen=True)
class SystemProfile:
    system: str
    workflow: str
    graph_version: str
    formats: tuple[str, ...]
    quality_threshold: float
    approval_required: bool
    max_revisions: int
    authority_boundary: str
    source_entity_order: tuple[str, ...]
    context_sources: tuple[dict[str, str], ...]
    profile_path: Path

    @classmethod
    def from_dict(cls, payload: dict[str, Any], profile_path: Path) -> "SystemProfile":
        required = {
            "system",
            "workflow",
            "graph_version",
            "formats",
            "quality_threshold",
            "approval_required",
            "max_revisions",
            "authority_boundary",
            "source_entity_order",
        }
        missing = sorted(required - payload.keys())
        if missing:
            raise ValueError(f"Profile missing fields: {missing}")
        formats = tuple(str(item).strip() for item in payload["formats"] if str(item).strip())
        if not formats:
            raise ValueError("Profile requires at least one format/route")
        threshold = float(payload["quality_threshold"])
        if not 0 <= threshold <= 1:
            raise ValueError("quality_threshold must be between 0 and 1")
        max_revisions = int(payload["max_revisions"])
        if not 0 <= max_revisions <= 10:
            raise ValueError("max_revisions must be between 0 and 10")
        return cls(
            system=str(payload["system"]),
            workflow=str(payload["workflow"]),
            graph_version=str(payload["graph_version"]),
            formats=formats,
            quality_threshold=threshold,
            approval_required=bool(payload["approval_required"]),
            max_revisions=max_revisions,
            authority_boundary=str(payload["authority_boundary"]),
            source_entity_order=tuple(str(item) for item in payload["source_entity_order"]),
            context_sources=tuple(
                {
                    "name": str(item["name"]),
                    "path": str(item["path"]),
                    "format": str(item.get("format", "json")),
                }
                for item in payload.get("context_sources", [])
            ),
            profile_path=profile_path,
        )


def load_profile(path: str | Path) -> SystemProfile:
    profile_path = Path(path).expanduser().resolve()
    payload = json.loads(profile_path.read_text(encoding="utf-8"))
    if not isinstance(payload, dict):
        raise ValueError("Profile root must be a JSON object")
    return SystemProfile.from_dict(payload, profile_path)
