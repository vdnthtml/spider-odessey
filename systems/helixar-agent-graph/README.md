# Helixar Agent Graph

This repository adds a real LangGraph execution layer to Helixar's agent systems without making LangGraph the business authority.

The runtime provides:

- typed graph state and explicit nodes/edges;
- bounded revise/evaluate loops;
- Dormamu-style deterministic hard gates;
- SQLite checkpoints for pause/resume across process restarts;
- exact-hash human approval interrupts;
- a separate append-only Helixar authority ledger;
- reversible, evidence-bound learning updates;
- system-scoped memory so LinkedIn lessons do not silently change X;
- manual action packets with zero automatic external effects;
- graph topology and Mermaid export for inspection.
- explicit Dystopia receipt rendering without treating a vault write as a graph transaction.

## Why this boundary

Dystopia remains the human knowledge and provenance graph. LinkedIn/X records remain their platform evidence. LangGraph owns only in-process specialist flow. It cannot grant permission, publish, mutate a platform, or declare a lesson canonical by itself.

## Graph

```mermaid
flowchart LR
  A[Load context + lessons] --> B[Plan]
  B --> C[Propose]
  C --> D{Dormamu quality gate}
  D -->|revise| E[Revise]
  E --> C
  D -->|exhausted| X[Blocked]
  D -->|pass| F{Exact human approval}
  F -->|reject| Z[Finalize]
  F -->|approve| G[Prepare manual action packet]
  G --> H{Outcome available?}
  H -->|wait/resume| H
  H -->|yes| I[Record reversible lesson]
  I --> Z
  X --> Z
```

## Local use

```bash
python3 -m venv .venv
.venv/bin/pip install -e '.[test]'
.venv/bin/pytest

.venv/bin/hgraph \
  --profile profiles/linkedin.json \
  --db-root .hgraph \
  inspect
```

Start a run with a JSON object or file. The first call pauses at exact approval. A second resume either rejects or prepares a manual action packet. If outcome data was not part of the initial input, the graph pauses again until an Outcome Review is supplied.

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the operating contract and rollout rules.
Exact open-source selection and license evidence is recorded in [docs/DEPENDENCY_EVIDENCE.md](docs/DEPENDENCY_EVIDENCE.md).
