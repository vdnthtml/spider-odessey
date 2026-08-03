# X Algorithmic Content OS

A local, evidence-bound learning loop for X content. It connects current first-party recommendation evidence, Vedant's approved source material, manual publication, owner-authorized analytics, human review, and the next account-local experiment.

```text
Source
→ exactly three X-native routes
→ human champion and hash-bound P02 approval
→ manual X publication
→ canonical post identity
→ analytics checkpoints
→ human Outcome Review
→ evidence-bound Decision
→ Dystopia receipt
```

This is not a viral-score calculator. The public repositories expose the recommendation architecture and modeled actions, but not stable live weights, a universal engagement threshold, or a guaranteed creator formula.

## What is installed

- `references/xai-x-algorithm` — current first-party repository pinned at `0bfc2795d308f90032544322747caacd535f75ae`.
- `references/twitter-the-algorithm` — historical/lineage repository pinned at `c54bec0d4e029fe34926ef3258a86ccacc0d0182` using a partial sparse clone.
- `references/xai-x-algorithm/phoenix/.venv` — JAX/Haiku runtime; upstream Phoenix tests pass without the 2.9 GB frozen checkpoint.
- `.venv` — this XOS CLI, installed editable, plus its test runner.

## Run

```bash
cd /Users/vedantswami/Projects/X-agenticsystem
.venv/bin/xos --state data/state init
.venv/bin/xos --state data/state add-source examples/source.json
```

Use the returned Source ID:

```bash
.venv/bin/xos --state data/state create-experiment XS_ID \
  --variable "route format" \
  --hypothesis "A proof thread will create more intentional continuation than a standalone claim."

.venv/bin/xos --state data/state select-champion XE_ID route_2
```

Create an exact P02 approval for the selected route before manual publication. The approval binds the full copy, explicit no-media or media manifest, approver, policy version, timestamp, Experiment, route, environment, and publication intent:

```bash
.venv/bin/xos --state data/state --environment demo create-approval examples/approval.json
```

After Vedant manually publishes, record the immutable publication package, import analytics, add the human review, create the Decision, then sync it with an explicit deterministic timestamp:

```bash
.venv/bin/xos --state data/state --environment demo record-publication examples/publication.json
.venv/bin/xos --state data/state --environment demo add-analytics examples/analytics.json
.venv/bin/xos --state data/state --environment demo add-review examples/review.json
.venv/bin/xos --state data/state --environment demo decide XE_ID
.venv/bin/xos --state data/state --environment demo sync-dystopia XE_ID \
  --vault /Users/vedantswami/Projects/Dystopia/Dystopia \
  --timestamp 2026-07-23T10:05:00+05:30
```

Use `xos --state data/state --environment demo status` to display the actual lineage and capability state. A REAL engine sees only REAL records; legacy records without explicit lineage are isolated as DEMO and fail strict schema audit until migrated.

## Safety and evidence boundaries

- Manual publication by default.
- No automated likes, replies, DMs, follow/unfollow, or trend hijacking.
- No browser/session scraping or private endpoint reversal.
- Unknown analytics stay `null`, never `0`.
- Missing evidence produces `unknown` confidence; Decisions close over the exact Analytics IDs and record digests selected by their OutcomeReview.
- Confirmed URL, platform ID, exact copy, media manifest, timestamp, and approval identity are immutable; corrections append and supersede.
- A correction becomes the effective publication head for new Analytics, OutcomeReview, Decision, and projection records.
- Media state is mandatory: callers must provide either a canonical `no_media` manifest or a non-empty hashed media manifest.
- Three routes are fixed P00 templates, not proven semantic strategic differentiation.
- Every Decision is explicitly account-local and non-causal.
- A live X API connector remains a separately approved production step.
- `AutomataX-main` is quarantined and prohibited from builds, imports, services, credentials, adapters, and tests.

See [Algorithm Findings](docs/ALGORITHM_FINDINGS.md), [System Architecture](docs/SYSTEM_ARCHITECTURE.md), [LinkedIn Map](docs/LINKEDIN_TO_X_MAP.md), [Operating Playbook](docs/OPERATING_PLAYBOOK.md), and the [frozen research library](docs/research/README.md).

The research library contains the complete 9-repository/43-README inventory, current X Help disclosure map, historical-to-current feed mechanism map, 955-line research specification, and the official 2025 DSA report text extract.
