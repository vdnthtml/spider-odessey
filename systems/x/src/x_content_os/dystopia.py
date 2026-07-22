from __future__ import annotations

import hashlib
from datetime import date
from pathlib import Path
from typing import Any

from .engine import XContentEngine


def render_cycle_note(engine: XContentEngine, experiment_id: str) -> str:
    experiment = engine.store.get("experiment", experiment_id)
    source = engine.store.get("source", experiment["source_id"])
    publication = (
        engine.store.get("publication", experiment["publication_id"])
        if experiment.get("publication_id")
        else None
    )
    decision = (
        engine.store.get("decision", experiment["decision_id"])
        if experiment.get("decision_id")
        else None
    )
    lines = [
        "---",
        "tags: [x, run, content-learning, account-local]",
        f"created: {date.today().isoformat()}",
        f"experiment_id: {experiment_id}",
        "---",
        f"# XOS Cycle - {experiment_id}",
        "",
        "Related: [[02_Projects/x-agentic system/00 X Agentic System - Control Center|X Agentic System]] · [[02_Projects/LinkedIn 1M Sprint/12 LinkedIn OS V1 Learning Loop Freeze - 2026-07-20|LinkedIn V1 Learning Loop]]",
        "",
        "## Source",
        "",
        f"- `{source['id']}` — {source['title']}",
        f"- Thesis: {source['thesis']}",
        f"- Evidence IDs: {', '.join(source['evidence_ids']) or 'none supplied'}",
        "",
        "## Experiment",
        "",
        f"- Primary variable: {experiment['primary_variable']}",
        f"- Hypothesis: {experiment['hypothesis']}",
        f"- Champion: {experiment.get('champion_route_id') or 'not selected'}",
        f"- Status: `{experiment['status']}`",
    ]
    if publication:
        lines.extend(
            [
                "",
                "## Publication",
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
                "## Decision",
                "",
                f"- This happened because: {decision['because']}",
                f"- This failed because: {decision['failed_because']}",
                f"- Keep: {decision['keep']}",
                f"- Stop: {decision['stop']}",
                f"- Next experiment: {decision['test_next']}",
                f"- Confidence: `{decision['confidence']}`",
                f"- Boundary: {decision['claim_boundary']}",
            ]
        )
    lines.extend(["", "#x #run #content-learning", ""])
    return "\n".join(lines)


def sync_cycle(engine: XContentEngine, experiment_id: str, vault_root: str | Path) -> dict[str, Any]:
    vault = Path(vault_root).resolve()
    if not (vault / "AGENTS.md").exists():
        raise ValueError(f"Not a Dystopia vault: {vault}")
    content = render_cycle_note(engine, experiment_id)
    output = vault / "04_Logs" / "Runs" / f"XOS Cycle - {experiment_id}.md"
    digest = hashlib.sha256(content.encode("utf-8")).hexdigest()
    output.parent.mkdir(parents=True, exist_ok=True)
    if output.exists():
        existing = hashlib.sha256(output.read_bytes()).hexdigest()
        if existing != digest:
            raise FileExistsError(f"Refusing to overwrite changed Dystopia receipt: {output}")
        return {"path": str(output), "digest": digest, "created": False}
    output.write_text(content, encoding="utf-8")
    return {"path": str(output), "digest": digest, "created": True}

