from __future__ import annotations

from typing import Any

from .ledger import AuthorityLedger


def dystopia_receipt(run_id: str, ledger: AuthorityLedger, snapshot: dict[str, Any]) -> str:
    """Render a privacy-minimal, human-readable Dystopia run receipt.

    Projection is explicit. The runtime never treats an Obsidian write as part of
    the graph transaction and never reruns agent work because a note write fails.
    """

    run = ledger.run(run_id)
    events = ledger.events(run_id)
    lessons = [item for item in ledger.lessons(run["system"]) if item["run_id"] == run_id]
    state = snapshot.get("state", {})
    proposal_hash = state.get("proposal_hash", "none")
    approval_id = state.get("approval", {}).get("approval_id", "none")
    external_effects = state.get("output", {}).get("external_effects", [])
    lesson_lines = (
        "\n".join(
            f"- `{item['lesson_id']}` — {item['dimension']} / {item['status']} / "
            f"delta `{item['delta']}` / confidence `{item['confidence']}`"
            for item in lessons
        )
        or "- No learning update recorded."
    )
    return f"""---
tags: [run, agent-graph, {run['system']}]
status: {run['status']}
run_id: {run_id}
graph_version: {run['graph_version']}
---
# Agent Graph Run — {run_id}

Related: [[02_Projects/Helixar Agent Graph/00 Helixar Agent Graph - Control Center|Helixar Agent Graph]] · [[Dystopia Home]]

## Result

- System: `{run['system']}`
- Workflow: `{run['workflow']}`
- Status: `{run['status']}`
- Proposal SHA-256: `{proposal_hash}`
- Approval: `{approval_id}`
- Graph events: `{len(events)}`
- External effects recorded by specialist graph: `{len(external_effects)}`

## Learning

{lesson_lines}

## Provenance

- Authority ledger input SHA-256: `{run['input_hash']}`
- Runtime: `/Users/vedantswami/Projects/helixar-agent-graph`
- Checkpoint state is held outside Dystopia in the runtime SQLite store.
- This note is a projection, not transactional runtime state or an external-effect receipt.

#run #agent-graph #{run['system']}
"""
