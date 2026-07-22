# Handoff: how to absorb these systems

## 1. Current system truth

### Working now

- LinkedIn local application code, domain model, tests, source/proof gates, candidate/champion flow, publication identity, analytics import, and decision logic.
- X local append-only engine, exactly-three-route generation, human gates, X analytics schema, audit, and Dystopia receipt adapter.
- Ved Viral OS local signal/packaging/approval workflows and persona isolation logic.
- Four Helixar field workbenches with deterministic fixture tests and operator surfaces.

### Built but gated

- Official social/API adapters whose production use requires credentials, approved scopes, explicit owner authorization, secure secret storage, and live validation.
- Content/distribution, organic-authority, demand, and revenue mechanics beyond fixture mode.
- Owner analytics and private voice/proof packets supplied in the separate private handoff only.

### Missing

- One canonical cross-engine contract package and event bus.
- Shared identity/IAM, tenant isolation, scheduler/queue, observability, kill switch, and rollback layer.
- A verified two-way DM adapter with idempotent sends, suppression handling, and reply/outcome ingestion.
- Production calibration from enough real cycles.

### Intentionally absent

- Auto-publishing and automated engagement.
- Session/cookie scraping and private endpoint reversal.
- Unapproved DMs, follow/unfollow loops, fake engagement, or inferred private intent.

## 2. Architecture rule

Keep one control plane and multiple bounded engines:

```text
Dystopia / evidence registry / owner decisions
                    ↓
shared versioned contracts + approval authority
                    ↓
Demand | LinkedIn | X | DM | Content | Authority | Revenue
                    ↓
immutable receipts + analytics/outcomes
                    ↓
evidence-bound decisions returned to the control plane
```

Each engine may consume a shared immutable object, but it must own its channel state and permissions. Do not create one table that mixes LinkedIn posts, X threads, DMs, and pipeline events without typed channel-specific identities.

## 3. Recommended adoption sequence

1. Freeze `contracts/v1` before UI work.
2. Map the existing DM system to the shared objects; do not rewrite it yet.
3. Add a read-only Demand Bet import.
4. Add DM approval packets and immutable send receipts.
5. Add idempotency, suppression, rate limits, and kill switch tests.
6. Close one real manual campaign loop.
7. Connect its Decision back to demand/content planning.
8. Only then add LinkedIn/X execution adapters.

## 4. How to read source snapshots

- Preserve each source's README, local rules, and tests.
- Treat absolute paths as provenance from Vedant's machine, not portable defaults.
- Do not commit runtime `data/state`, databases, build output, dependencies, or credentials.
- The LinkedIn snapshot came from a dirty working tree and includes current uncommitted work; see `SOURCE_PROVENANCE.json`.
- Some older notes contain superseded identity/strategy language. Current owner corrections outrank historical drafts.

## 5. Handoff questions for the co-founder

Before implementation, answer:

1. What exact DM channels and accounts does the current system control?
2. What is its canonical campaign, target, message, send, reply, suppression, and outcome schema?
3. What prevents a retry from sending twice?
4. Where are account credentials stored and who can authorize use?
5. How are opt-outs, do-not-contact, legal basis, and rate limits enforced?
6. Can it run in shadow/dry-run mode and emit receipts without sending?
7. Which analytics are observed versus inferred?
8. How is a campaign killed and rolled back?

## 6. Acceptance gate

Do not call the integration complete until one real approved campaign produces:

```text
DemandBet → TargetSet → approved MessageExperiment → SendReceipts
→ ReplyObservations → OutcomeReview → Decision → next experiment
```

The final Decision must change what the next campaign does.
