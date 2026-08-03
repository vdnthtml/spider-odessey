# Spider Odessey — Content, Demand, and Distribution Handoff

This repository is a sanitized handoff of Vedant Swami's current content and demand systems. It is designed so a co-founder can fork the architecture into a DMing system **without collapsing every engine into one unsafe automation bot**.

## What is here

| Directory | Role | Current truth |
|---|---|---|
| `systems/linkedin` | Local LinkedIn Source → Experiment → Publication → Analytics → Decision product | Working local code; manual publishing and owner approval remain required |
| `systems/x` | X-native six-entity learning loop | Working local CLI/tests; no live connector or posting |
| `systems/ved-viral-os` | Cross-platform signal, packaging, approval, and memory workflows | Local pipeline; no auto-posting or auto-engagement |
| `systems/helixar-agents/demand-intelligence` | Sherlock trend radar + Moriarty pain/arbitrage radar | Fixture-only verified MVP; not live market prediction |
| `systems/helixar-agents/content-distribution` | Athena + Narayan content/distribution workbench | Fixture-only verified; no live send/post/schedule |
| `systems/helixar-agents/organic-authority` | Organic authority workbench | Fixture-only; not an Ultron/Oracle migration |
| `systems/helixar-agents/revenue-pipeline` | Kuber + Janus + Dhan pipeline/attribution/economics | Fixture-only; no CRM/outbound/customer data |
| `systems/helixar-agent-graph` | Bounded LangGraph execution, exact approvals, checkpoints, and reversible learning | Working local runtime; manual action packets only, zero live effects |
| `systems/roi-agent-os` | Revenue Leak Recovery control plane, contracts, API, UI, and buyer demo | Accepted synthetic fixture demo; no customer data, live connector, deployment, or revenue claim |
| `knowledge/dystopia-specs` | Sanitized operating specs and research | Context, not runtime state |
| `knowledge/hermes-skills` | Reusable procedural contracts | Prompts/guardrails, not credentials or Hermes runtime |
| `prompts` | Exact implementation prompts for each workstream | Start here when assigning branches |

## The shared spine

```text
market signal
→ validated pain / demand bet
→ owner-approved source and proof
→ channel-specific experiment
→ human-selected champion
→ exact final approval
→ manual or separately authorized execution
→ owner-authorized analytics
→ human outcome review
→ evidence-bound decision
→ next experiment
```

The DMing system should join this spine at **Demand Bet → Target/Message Experiment → Approval → Send Receipt → Reply/Outcome → Decision**. It should not inherit content publishing authority, cookies, sessions, or persona data by default.

## Start in this order

1. Read [`a.md`](a.md).
2. Read [`docs/HANDOFF.md`](docs/HANDOFF.md).
3. Read [`docs/SYSTEM_MAP.md`](docs/SYSTEM_MAP.md).
4. Read [`docs/INTEGRATION_CONTRACT.md`](docs/INTEGRATION_CONTRACT.md).
5. Choose a workstream from [`docs/FORKING_AND_BRANCHES.md`](docs/FORKING_AND_BRANCHES.md).
6. Use the matching prompt in [`prompts/`](prompts/).
7. Run the source system's own tests before changing contracts.

## Run it

The repository root has one command surface. Start with the dependency-free integrity gate:

```bash
make verify
make help
```

Run the accepted synthetic Revenue Leak Recovery demo:

```bash
make setup-roi
make test-roi
make run-roi
```

It binds to localhost and remains `FIXTURE`-only. It has no customer-data path, provider credentials, live connector, outbound action, deployment authority, or revenue claim.

Other local systems have explicit setup/test/run targets in the root `Makefile`. Dependencies stay inside each system rather than creating an unsafe shared runtime.

## Non-negotiable boundaries

- No automatic LinkedIn/X publishing or engagement.
- No cookie/session scraping, private endpoint reversal, or DOM automation.
- No DM send without explicit account, audience, message, rate, and campaign approval.
- Never merge owner/persona data across Ved, Jay, Anish, clients, or channels.
- Unknown analytics stay `null`, never `0`.
- Fixture success is not production readiness or predictive accuracy.
- Credentials belong in environment variables or secret stores, never Git.

## Public vs private handoff

This GitHub repository is public and therefore intentionally sanitized. A separate local private ZIP contains additional owner-authorized project data and artifacts but still excludes credentials, cookies, tokens, auth stores, runtime databases, dependencies, and caches. See [`docs/DATA_AND_PRIVACY.md`](docs/DATA_AND_PRIVACY.md).
