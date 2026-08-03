# Agent Graph Integration

XOS now has an executable graph profile at `config/agent_graph.json`. The shared runtime is `/Users/vedantswami/Projects/helixar-agent-graph`.

The graph wraps the existing six-entity learning spine; it does not replace it:

```text
Source → Experiment → Publication → Analytics → OutcomeReview → Decision
```

XOS JSONL records remain canonical platform evidence. The LangGraph runtime supplies context loading, plan/proposal nodes, bounded quality-revision loops, exact approval interrupts, delayed Outcome Review resume, and reversible system-scoped learning. It emits only a manual action packet. X publication and every other platform mutation remain disabled and P02-gated.

Inspect the executable topology:

```bash
/Users/vedantswami/Projects/helixar-agent-graph/.venv/bin/hgraph \
  --profile config/agent_graph.json \
  --db-root /private/tmp/x-hgraph-inspect \
  inspect
```

The graph authority boundary is deliberate: LangGraph checkpoints flow continuity; the Helixar ledger owns approval and learning receipts; XOS owns X evidence.
