from __future__ import annotations

import json
from pathlib import Path
from typing import Any

from .models import AgentGraphState, digest
from .profiles import SystemProfile


class AdaptiveContentAdapter:
    """Deterministic reference adapter for LinkedIn and X learning loops.

    Production model/tool adapters can replace these methods. The graph contract,
    safety gates, receipts, approval binding, and learning ledger stay unchanged.
    """

    def __init__(self, profile: SystemProfile):
        self.profile = profile

    def load_context(
        self, state: AgentGraphState, active_lessons: list[dict[str, Any]]
    ) -> dict[str, Any]:
        weights = {name: 0.0 for name in self.profile.formats}
        for lesson in active_lessons:
            dimension = str(lesson.get("dimension", ""))
            if dimension.startswith("format:"):
                name = dimension.split(":", 1)[1]
                if name in weights:
                    weights[name] += float(lesson.get("delta", 0))
        return {
            "format_weights": weights,
            "source_entity_order": list(self.profile.source_entity_order),
            "evidence_ids": list(state.get("inputs", {}).get("evidence_ids", [])),
            "authority_boundary": self.profile.authority_boundary,
            "domain_sources": self._domain_source_summaries(),
        }

    def _domain_source_summaries(self) -> list[dict[str, Any]]:
        summaries = []
        for source in self.profile.context_sources:
            raw_path = Path(source["path"]).expanduser()
            path = (
                raw_path
                if raw_path.is_absolute()
                else (self.profile.profile_path.parent / raw_path).resolve()
            )
            summary: dict[str, Any] = {
                "name": source["name"],
                "path": str(path),
                "format": source["format"],
                "status": "missing",
                "record_count": 0,
                "latest_id": None,
                "latest_digest": None,
            }
            if not path.exists():
                summaries.append(summary)
                continue
            try:
                if source["format"] == "jsonl":
                    records = [
                        json.loads(line)
                        for line in path.read_text(encoding="utf-8").splitlines()
                        if line.strip()
                    ]
                elif source["format"] == "json":
                    value = json.loads(path.read_text(encoding="utf-8"))
                    records = value if isinstance(value, list) else [value]
                else:
                    raise ValueError(f"unsupported context source format: {source['format']}")
                latest = records[-1] if records else None
                summary.update(
                    status="ok",
                    record_count=len(records),
                    latest_id=(latest.get("id") if isinstance(latest, dict) else None),
                    latest_digest=(digest(latest) if latest is not None else None),
                )
            except (OSError, ValueError, json.JSONDecodeError) as exc:
                summary.update(status="invalid", error_type=type(exc).__name__)
            summaries.append(summary)
        return summaries

    def plan(self, state: AgentGraphState) -> dict[str, Any]:
        weights = state["context"]["format_weights"]
        selected = max(self.profile.formats, key=lambda name: weights.get(name, 0.0))
        return {
            "selected_format": selected,
            "ranked_formats": sorted(
                self.profile.formats,
                key=lambda name: (-weights.get(name, 0.0), self.profile.formats.index(name)),
            ),
            "weight_snapshot": weights,
            "objective": state["goal"],
        }

    def propose(self, state: AgentGraphState) -> dict[str, Any]:
        inputs = state.get("inputs", {})
        revision = int(state.get("revision_count", 0))
        scores = list(inputs.get("quality_by_revision", [0.82]))
        score = float(scores[min(revision, len(scores) - 1)]) if scores else 0.0
        selected = state["plan"]["selected_format"]
        feedback = state.get("evaluation", {}).get("reasons", [])
        return {
            "format": selected,
            "draft": f"{state['goal']} [{selected}; revision={revision}]",
            "quality_score": score,
            "revision": revision,
            "evidence_ids": list(state["context"].get("evidence_ids", [])),
            "owner_approved_source": bool(inputs.get("owner_approved_source", False)),
            "requested_external_effect": bool(inputs.get("requested_external_effect", False)),
            "revision_feedback": feedback,
        }

    def evaluate(self, state: AgentGraphState) -> dict[str, Any]:
        proposal = state["proposal"]
        reasons: list[str] = []
        if not proposal["owner_approved_source"]:
            reasons.append("owner_source_not_approved")
        if not proposal["evidence_ids"]:
            reasons.append("evidence_missing")
        if proposal["requested_external_effect"]:
            reasons.append("external_effect_requested_inside_specialist_graph")
        if float(proposal["quality_score"]) < self.profile.quality_threshold:
            reasons.append("quality_below_threshold")
        return {
            "passed": not reasons,
            "score": float(proposal["quality_score"]),
            "threshold": self.profile.quality_threshold,
            "reasons": reasons,
            "judge": "dormamu_deterministic_reference_v1",
        }

    def observe(self, state: AgentGraphState, outcome: dict[str, Any]) -> dict[str, Any]:
        reward = float(outcome.get("reward", 0.0))
        if not -1 <= reward <= 1:
            raise ValueError("outcome reward must be between -1 and 1")
        return {
            "reward": reward,
            "sample_size": int(outcome.get("sample_size", 0)),
            "evidence_ids": list(outcome.get("evidence_ids", [])),
            "metrics": dict(outcome.get("metrics", {})),
            "source": str(outcome.get("source", "human_outcome_review")),
        }

    def learn(self, state: AgentGraphState) -> dict[str, Any]:
        observation = state["observation"]
        sample_size = int(observation["sample_size"])
        evidence_ids = list(observation["evidence_ids"])
        reliability = min(1.0, sample_size / 1000) if sample_size > 0 else 0.0
        delta = round(float(observation["reward"]) * reliability, 6)
        if sample_size >= 1000:
            confidence = "high"
        elif sample_size >= 100:
            confidence = "medium"
        elif sample_size > 0:
            confidence = "low"
        else:
            confidence = "unknown"
        status = "applied" if evidence_ids and sample_size > 0 else "deferred"
        selected = state["proposal"]["format"]
        return {
            "scope": "system",
            "system": state["system"],
            "dimension": f"format:{selected}",
            "hypothesis": f"Prefer or avoid {selected} for comparable {state['system']} work.",
            "delta": delta,
            "confidence": confidence,
            "status": status,
            "evidence_ids": evidence_ids,
            "sample_size": sample_size,
            "reversible": True,
        }
