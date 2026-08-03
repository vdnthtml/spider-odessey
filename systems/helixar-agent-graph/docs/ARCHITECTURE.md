# Helixar Graph Architecture

## The three graphs

1. **Execution graph:** LangGraph nodes, edges, loops, interrupts, and checkpoints.
2. **Authority graph:** Helixar-owned immutable run, event, approval, and learning records in SQLite.
3. **Knowledge graph:** approved human-readable strategy, provenance, decisions, and receipts projected into Dystopia.

They are connected but not interchangeable. A successful LangGraph node is not permission, an approval, an external effect receipt, or business truth.

## Agent contract

Every specialist adapter implements five bounded responsibilities:

1. load evidence and already-approved lessons;
2. create a plan and proposal;
3. evaluate against deterministic gates plus optional independent model evaluators;
4. normalize a real Outcome Review;
5. propose a reversible Learning Update.

The graph runtime owns routing and checkpoint continuity. The authority ledger owns immutable decisions and receipts. An external executor, added only after a separate production gate, must own idempotency, reconciliation, and effect verification.

## Learning rules

- Metrics never directly rewrite prompts or global memory.
- Learning requires an Outcome Review, evidence IDs, and non-zero sample evidence.
- Lessons are scoped to a system by default.
- A lesson is an event, not a destructive overwrite.
- Cross-system/global promotion requires an explicit future approval workflow.
- Later contradictory evidence must create a reversing or superseding lesson.

## Current profiles

- LinkedIn: proof gallery, carousel, image+text, and text routes.
- X: standalone, thread, and reply routes.

Both use the same six-entity learning spine:

```text
Source → Experiment → Publication → Analytics → OutcomeReview → Decision
```

The shared spine allows common orchestration and evaluation while keeping platform metrics and learning isolated.

## Rollout

1. Fixture replay with zero network and zero external writes.
2. Shadow mode using real, authorized read-only evidence.
3. Assisted production: graph prepares an exact packet; human publishes manually.
4. Only after idempotency, reconciliation, rollback, and policy gates: connect a separately approved executor.

The repository intentionally stops at stage 3.
