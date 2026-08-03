# Helixar Agent Graph repository rules

## Scope

This repository implements the shared, bounded LangGraph specialist runtime used by Helixar agent systems. It owns graph mechanics and adapter contracts, not domain truth or live execution authority.

## Hard boundaries

- LangGraph checkpoints execution continuity only. The Helixar authority ledger owns run, approval, event and learning receipts.
- Do not add live platform, CMS, CRM, email, ad, billing or account connectors here.
- Do not publish, send, schedule, spend, mutate an external system or read credentials.
- Specialist output is a proposal or manual action packet. `external_effects` must remain empty until a separately approved executor repository and production gate exist.
- Every approval binds to the exact proposal hash. Interrupt before any future effect boundary.
- All loops are bounded and all failure paths terminate fail-closed.
- Metrics do not directly rewrite prompts or memory. Learning requires evidence IDs, an Outcome Review, scope, confidence and an append-only reversible update.
- System learning is isolated by default. Cross-system/global promotion requires a new explicit approval workflow.
- Keep SQLite databases, virtual environments, caches and raw checkpoints outside Dystopia.

## Quality

Use test-first changes. Run `.venv/bin/pytest -q`, `.venv/bin/pip check`, CLI profile E2E, and `git diff --check`. Preserve the LinkedIn and X P02/manual-publication boundaries.
