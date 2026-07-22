---
tags: [linkedin, v1, freeze, learning-loop, product-contract]
created: 2026-07-20
updated: 2026-07-20
status: canonical-v1-freeze
repository_contract: /Users/vedantswami/Documents/Linkedin-ved/docs/V1_LEARNING_LOOP_CONTRACT.md
---
# LinkedIn OS V1 Learning Loop Freeze - 2026-07-20

## Owner directive

> The reliable learning loop is the product. Everything else is infrastructure.

V1 is complete only when one real LinkedIn post travels through:

```text
Source
→ Experiment
→ Publication
→ Analytics
→ Outcome Review
→ Decision
→ next test
```

The final system output must say:

```text
This happened because...
This failed because...
Keep...
Stop...
Next experiment...
Confidence...
Evidence...
```

If it cannot produce an evidence-bound next experiment, it is unfinished.

## Freeze

Until that real loop passes:

- no X/Twitter;
- no Reddit;
- no Product Hunt;
- no CRM;
- no multiple users;
- no authentication;
- no background workers;
- no deployment;
- no more dashboards;
- no more AI agents;
- no new collectors.

## Six entities

1. Source.
2. Experiment.
3. Publication.
4. Analytics.
5. Outcome Review.
6. Decision.

Supporting receipts and migration records may exist, but they are not product concepts.

## Seven operator questions, not seven mandatory screens

V1 operates through chat plus one Excel/CSV ledger. The website may mirror the state, but Vedant should not have to click through it or manually duplicate extension/export data.

```text
Chat         → yes/no permissions, champion/final approval, Outcome Review
Excel / CSV  → source-to-decision ledger and import handoff
Website      → optional local mirror/debug view
LinkedIn     → manual publication
```

| Question | Current operating surface |
|---|---|
| Where am I? | Workbook status + chat | 
| What can I say? | Yes/no permissions + Sources data |
| What should I post? | Chat-generated three routes + workbook |
| What should it look like? | Chat Asset Spec + workbook |
| Did it go live? | URL/time/URN row or extension CSV |
| What happened? | Analytics/comment CSV import + review |
| What do I do next? | Evidence-bound Decision returned in chat and retained in workbook |

## Current truth

### Strong enough to retain

- source and proof gates;
- exactly three materially different routes drawn from the current adaptive funnel mix (not a forced TOFU/MOFU/BOFU trio);
- human champion selection;
- final editing and approval;
- Asset Director specification;
- canonical Posted URL/time/optional URN;
- immutable published creative;
- atomic analytics import;
- comment review;
- local-first persistence;
- Dystopia receipts;
- verified 99-test / 3-browser-flow baseline.

### Immediate V1 blockers

- Owner yes/no permissions have not yet been answered.
- No first final post has been approved and published through this path.
- No real Jay/native extension CSV fixture has been supplied and mapped.
- No real post has produced a retained `because / keep / stop / next test / confidence / evidence` Decision.
- The website does not yet auto-project normalized workbook/CSV state; build that adapter only after the real fixture defines the columns.

The workbook now provides the interim Source, Experiment, Publication, Analytics, Outcome Review and Decision record surface. A dedicated Decision screen and broad UI cleanup are not V1 blockers.

## Implementation rule

Any proposed work must answer:

> Does this make the next experiment more accurate after a real LinkedIn post?

If no, defer it.

## Canonical implementation contract

`/Users/vedantswami/Documents/Linkedin-ved/docs/V1_LEARNING_LOOP_CONTRACT.md`

## Current manual operating artifacts

- Workbook: `06_Artifacts/LinkedIn 1M Sprint/LinkedIn V1 Manual Learning Loop.xlsx`
- CSV inbox and handoff: [[06_Artifacts/LinkedIn 1M Sprint/CSV Inbox/README]]

## Related

- [[00 LinkedIn 1M Impression Sprint - Control Center]]
- [[11 LinkedIn OS Existence Data Endpoints and Change Consequence Audit - 2026-07-20]]
- [[10 Helixar Proof-to-Product Compounding Roadmap - 2026-07-19]]
- [[06_Artifacts/LinkedIn 1M Sprint/Hermes/OPERATING CONTRACT]]

#linkedin #v1 #freeze #learning-loop
