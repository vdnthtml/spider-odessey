# Connected Competitor-to-Agent Build Program

Use this reference when an operator/company teardown must become a shared Obsidian research graph, agent specifications, and parallel coding prompts—not merely a report.

## Deliverable shape

Create one canonical project control center and link all work from it:

```text
<project>/
  00 Control Center.md
  01 Research Rules and Confidence.md
  02 Ecosystem and Business Model.md
  03 Website SEO and Content Architecture.md
  04 Public Agent Architecture Evidence Ledger.md
  05 Shared Brain Infrastructure Blueprint.md
  06 Build Priority and Parallel Plan.md
  07 Coding-Agent Launch Protocol.md
  08 Agent Data Bank Map.md
  Companies/
  Agents/
  Prompts/
  Sources/
```

Put raw crawl/sitemap snapshots in the workspace's data taxonomy rather than mixing observations with interpretation. Add backlinks from the home, project index, agent index, current snapshot, and run log.

## Evidence rules

Use four labels consistently:

- **Observed:** directly visible in a first-party page, docs, repository, sitemap, job post, or transcript.
- **Publicly claimed:** stated by the operator/company but not independently audited.
- **Inferred:** reconstructed from multiple signals.
- **Unknown:** reliable public evidence was not found.

Do not turn “no public price found” into “free,” or marketing claims into audited revenue/performance. Private runtime code, margins, retention, human-review rates, and error rates normally remain unknown.

## Website inventory technique

For XML sitemap audits, count direct page URLs separately from embedded media/image locations:

- page URL: direct `<url><loc>` child;
- child sitemap: direct `<sitemap><loc>` child;
- media: nested `<image:loc>` or other namespaced loc values.

A naive search for every `<loc>` can overstate page count by thousands. Record timestamp, root sitemap, child-sitemap count, direct page count, media count, and interpretation limits. Sitemap volume is not ranking, traffic, quality, or total reachable routes.

## Agent evidence ledger

For each publicly named agent/system record:

- public name and version/rename caveat;
- publicly described job;
- observed inputs/tools;
- output;
- source IDs and exact URLs;
- confidence grade;
- internal agent mapping;
- whether the mapping is direct or adapted.

Public branding is an evidence handle, not the target design.

## Per-agent build brief

Every internal agent needs its own node with:

1. bounded mission;
2. inputs;
3. state/memory policy;
4. execution loop and stop conditions;
5. typed outputs;
6. approval/risk boundary;
7. primary business metrics;
8. fixture-backed MVP acceptance test;
9. exact public source pack;
10. internal data requirements;
11. monetization hypothesis after proof;
12. explicit non-goals.

Create a data-bank routing index mapping each agent to public source IDs, first internal data needed, and first success signal. Agents should receive a task-sized context pack, never the entire vault.

## Shared infrastructure before parallel agents

Build the common substrate first:

- source registry and provenance;
- context-pack builder;
- typed work orders/proposals;
- risk and approval service;
- execution receipts;
- lesson/policy versioning;
- eval/judge harness;
- scheduler with idempotency and cost caps;
- metrics/operator inbox;
- rollback and dead-letter handling.

Recommended state machine:

```text
queued → context_ready → running → judging → awaiting_approval
→ executing → verified → learned
```

Risk defaults:

- R0 read-only research;
- R1 internal draft;
- R2 reversible external action with preview/approval;
- R3 money, public publishing, production, CRM or customer contact—human approval;
- R4 prohibited activity.

## One copy-paste prompt per agent

Generate a separate coding-agent prompt for every build brief. Each prompt should include:

- absolute context and brief coordinates;
- source IDs to read;
- repository-inspection prerequisite;
- dedicated branch/worktree ownership;
- exact mission and executable MVP;
- typed schemas and shared-contract reuse;
- fixture/mocked dry-run default;
- tests, evals, retry/timeout/idempotency/cost requirements;
- no real posting, sending, spend, CRM/CMS mutation, production action, secrets, or customer data;
- mandatory workspace run-log handoff;
- final response schema with exact commands and test results;
- “do not stop at a plan” completion gate.

## Parallel coding allocation

Do not assign all coding agents to shared files simultaneously. Land contracts first, then specialist verticals.

A safe four-worker pattern:

1. strongest worker: orchestration/work-order vertical slice;
2. strongest worker: judgment/permission contracts;
3. bounded worker: specialist fixtures/adapters after contracts merge;
4. bounded worker: evals, receipts, regression tests, and docs through reviewed changes.

Use one branch/worktree and one owner per shared file. Require a short ADR before schema changes.

## Verification checklist

Before returning:

- count build briefs and prompts and assert names match;
- scan for empty files and malformed frontmatter;
- resolve every internal wikilink across the workspace;
- verify every source ID used by a brief is defined;
- check every prompt contains dry-run, mandatory handoff, exact-test-result, and completion-gate language;
- log real tools, outputs, blockers, limitations, and next action;
- report exact absolute coordinates to the user.
