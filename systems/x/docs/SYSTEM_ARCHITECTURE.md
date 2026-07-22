# System architecture

## One shared brain, channel-specific execution

Dystopia supplies identity, owner voice, proof, permissions, prior decisions, and cross-channel lineage. The X system owns X format, cadence, conversation identity, analytics, policy, and account-local outcomes. LinkedIn analytics never train X decisions directly; they may supply a source or hypothesis with explicit provenance.

```text
Dystopia owner memory + proof
            │
Sherlock movement + Moriarty pain
            │
            ▼
      Source contract
            │
Athena: three X-native routes
            │
Dormamu: truth / proof / policy / repetition gate
            │
Vedant: champion + final approval
            │
Narayan: manual publication package and conversation plan
            │
            ▼
Publication identity → X analytics → human Outcome Review
                                  │
                     Janus + Decidus: interpretation
                                  │
                                  ▼
                         account-local Decision
                                  │
                                  ▼
                           Dystopia receipt
```

## Six canonical entities

1. **Source** — owner-approved thought, evidence, audience, voice, and digest.
2. **Experiment** — exactly three routes, one human champion, one primary variable, hypothesis, controls, and confounders.
3. **Publication** — immutable X post ID/URL/time/text/media digest and optional conversation/reply identity.
4. **Analytics** — timestamped X fields with provenance; unknown remains null.
5. **Outcome Review** — human judgment about audience fit, reply quality, pain, proof, surprise, and business movement.
6. **Decision** — because, failed because, keep, stop, next test, confidence, evidence, and explicit account-local boundary.

The append-only JSONL store retains each revision. Dystopia sync creates a deterministic run receipt and refuses to overwrite a changed note.

## Data sources

| Source | Owner | Use | Gate |
|---|---|---|---|
| Dystopia owner voice packet and permissions | Vedant | What can be said and in what voice | Explicit source approval |
| Dystopia proof artifacts and LinkedIn decisions | Vedant/Dystopia | Evidence and cross-channel hypotheses | Provenance; no metric mixing |
| Sherlock and Moriarty packets | Demand Intelligence | Movement, pain, language, and demand | Evidence links and confidence |
| Current X open-source code and official X pages | X/xAI | Mechanism, policy, fields, and constraints | Commit/date pinning |
| X owner analytics export or approved API | Vedant/X | Account-local outcomes | Canonical post mapping |
| Human reply/outcome review | Vedant | Meaning, audience correctness, business movement | Owner-authored actions separated |

## Action boundary

The current build can intake, generate structured routes, retain approval, ingest evidence, decide, audit, and sync. It cannot publish, reply, follow, DM, or manipulate engagement. Any later live connector must use the official X API, explicit credentials outside Dystopia, least privilege, dry-run previews, per-action approval, idempotency, rate-limit handling, and receipts.

