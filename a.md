# A — Co-founder handoff

## What you are receiving

You are not receiving one giant autonomous marketing bot. You are receiving several bounded engines that share a learning-loop pattern:

- **Demand Intelligence:** Sherlock finds movement; Moriarty validates repeated pain and workarounds.
- **LinkedIn:** turns approved owner truth and proof into three materially different candidates, then records a human-approved publication and learns from owner analytics.
- **X:** reuses the same integrity spine but has X-native formats, identities, analytics, reply quality, and eligibility boundaries.
- **Ved Viral OS:** turns permitted public signals into channel packages while preserving Ved's voice, negative memory, persona isolation, and approval gates.
- **Content + Distribution:** models Athena/Narayan production and repurposing mechanics in fixture mode.
- **Organic Authority:** models evidence-led authority work; it is not yet the canonical SEO/GEO migration.
- **Revenue + Pipeline:** models pipeline, attribution, and economics without live CRM or outbound.

## What you should fork

Fork the **contracts and learning loop**, not the entire UI and not a single shared database.

Your DM system should add a bounded channel adapter:

```text
DemandBet
→ TargetSet
→ MessageExperiment
→ ApprovalPacket
→ SendReceipt
→ ReplyObservation
→ OutcomeReview
→ Decision
```

Reuse:

- source/evidence IDs and digests;
- explicit approvals;
- immutable publication/send receipts;
- `null ≠ 0` analytics;
- persona/tenant isolation;
- append-only decisions;
- one-variable experiments;
- stop/rollback rules.

Do not reuse blindly:

- LinkedIn carousel rules for X or DMs;
- one channel's analytics as another channel's labels;
- Ved's voice for another founder/persona;
- fixture scores as real-world predictions;
- live credentials, browser sessions, cookies, or local runtime state;
- an approval for content as approval to DM, publish, spend, or mutate CRM.

## First implementation target

Prove one closed loop with one manually approved campaign:

1. import one approved Demand Bet;
2. bind one target cohort with consent/legal basis and source provenance;
3. generate three genuinely different message hypotheses;
4. have the human choose one and approve the exact message + audience + rate + account;
5. send through the existing DM system under a capped dry-run/shadow gate first;
6. record immutable send receipts;
7. import replies and outcomes without inventing intent;
8. write one `Decision` containing `because`, `keep`, `stop`, `test_next`, `confidence`, and resolvable evidence IDs.

Do not add more channels until this loop closes.

## Definition of done

- one canonical shared contract version exists;
- each engine owns its own channel state;
- DM execution is least-privileged and separately approved;
- duplicate retries cannot double-send;
- every send can be traced to evidence, exact copy, approval, account, target, and timestamp;
- opt-outs/suppression lists override campaign logic;
- no secrets or private owner packets enter Git history;
- tests and a real bounded dry run pass;
- rollback and kill switch are documented and exercised.
