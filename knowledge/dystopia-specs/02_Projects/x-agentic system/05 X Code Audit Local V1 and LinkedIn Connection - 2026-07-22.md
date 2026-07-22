---
tags: [x, algorithm, code-audit, local-v1, linkedin, agentic-system]
created: 2026-07-22
updated: 2026-07-22
status: verified-local-v1-live-actions-gated
implementation_root: /Users/vedantswami/Projects/X-agenticsystem
---
# X Code Audit, Local V1 and LinkedIn Connection - 2026-07-22

Related: [[00 X Agentic System - Control Center]] · [[02 X Recommendation Evidence Map - 2026-07-22]] · [[03 X Agentic System Research Specification - 2026-07-22]] · [[02_Projects/LinkedIn 1M Sprint/12 LinkedIn OS V1 Learning Loop Freeze - 2026-07-20|LinkedIn V1 Learning Loop]]

## Outcome

The X system now exists as a verified local learning engine, not only a research plan:

```text
Vedant-approved Source
→ exactly three X-native routes
→ human champion
→ explicit final approval
→ manual publication identity
→ owner-authorized analytics
→ human Outcome Review
→ evidence-bound account-local Decision
→ immutable Dystopia receipt
```

Implementation: `/Users/vedantswami/Projects/X-agenticsystem`.

No live X action occurred. Publishing, replies, likes, reposts, follows, DMs, credentials and a production API connector remain gated.

## Exact source intake

| Source | Pinned revision | Local form | Use |
|---|---|---|---|
| [xai-org/x-algorithm](https://github.com/xai-org/x-algorithm/tree/0bfc2795d308f90032544322747caacd535f75ae) | `0bfc2795d308f90032544322747caacd535f75ae` · 2026-05-15 | Full shallow clone at `references/xai-x-algorithm` | Current production-oriented architecture and representative Phoenix code |
| [twitter/the-algorithm](https://github.com/twitter/the-algorithm/tree/c54bec0d4e029fe34926ef3258a86ccacc0d0182) | `c54bec0d4e029fe34926ef3258a86ccacc0d0182` · 2025-09-03 | Blob-filtered sparse clone at `references/twitter-the-algorithm` | Historical/mechanism lineage; not current weights |

The 2.9 GB Phoenix Git-LFS checkpoint was intentionally not downloaded. It is unnecessary for the content learning loop and the published corpus is a bounded sports demo, not a live virality simulator.

## Deeper code reconciliation

The README-level evidence map remains correct. The code adds these decision-grade details:

1. **Candidate sources are broader than the simplified diagram.** The current `PhoenixCandidatePipeline` wires Thunder, Tweet Mixer, Phoenix retrieval, Phoenix Topics, Phoenix mixture-of-experts and cached candidates.
2. **Viewer context is an action sequence plus graph/topic/session state.** Query hydration includes scoring/retrieval histories, followed/muted/blocked/subscribed users, mutual follows, topics, starter packs, impressions/served history and other context.
3. **The released runner names 19 outputs.** These cover favorite, reply, repost, photo expand, click, profile click, video-quality view, shares, dwell, quote, follow-author and four negative actions. The production-oriented scorer adds fields including quoted-video view, click-dwell time and not-dwelled.
4. **Weights are runtime parameters.** `RankingScorer` obtains action weights from feature switches. The repository exposes the weighted form, not reliable live numeric weights.
5. **Author diversity is real and integrated.** Repeated candidates from the same author receive a decaying multiplier within the ranked candidate set.
6. **Out-of-network adjustment is contextual.** It can differ for topic requests and eligible new users; it is not a universal creator-side penalty.
7. **Optional value-model reranking exists.** `VMRanker` receives Phoenix scores, network state, follower/following context and optional diversity selection parameters. This does not reveal a creator tactic or follower-count multiplier.
8. **Conversation branches are deduplicated.** The best-scoring candidate per conversation survives the post-selection conversation filter.
9. **Grox contains content/reply/spam screens, not a viral formula.** A `banger` classifier uses a `0.4` internal screen threshold, but the governing prompt and downstream creator interpretation are not present. It must not be presented as a public quality or virality threshold.
10. **The open repository is not a complete standalone production build.** Internal clients, feature-switch values, prompts and services are absent. Public architecture can constrain experiments but cannot reproduce the live feed.

## How it relates to LinkedIn

The X engine reuses LinkedIn's product spine, not LinkedIn's channel behavior:

| Shared contract | LinkedIn | X adaptation |
|---|---|---|
| Source | Owner thought, proof, privacy, digest | Same gate; account state isolated |
| Experiment | Exactly three routes, one champion | Standalone, proof thread and high-value reply routes |
| Publication | URL, optional URN, immutable creative | X post ID/URL, thread/conversation/reply identity, immutable creative |
| Analytics | Delivery/resonance/business with provenance | X fields: impressions, replies, reposts, quotes, bookmarks, clicks, follows and media retention |
| Outcome Review | Human audience/ICP/value judgment | Adds reply quality and conversation fit |
| Decision | Because/failed/keep/stop/next/confidence/evidence | Same language with an explicit account-local/non-causal boundary |

Inherited assets:

- the 24 YES / 3 NO owner decision ledger and final-post approval distinction;
- Vedant voice/source packets;
- proof and claim gates;
- hook/value/humanity judgment;
- LP-001's retained outcome review and LP-002's immutable publication identity;
- Dystopia provenance, exact analytics mapping and `null ≠ 0` discipline.

Not inherited:

- LinkedIn's carousel/document format prior;
- LinkedIn cadence, checkpoints or audience behavior as X facts;
- LinkedIn metrics as X training labels;
- the LinkedIn UI as a required operating surface.

## Agentic connection

```text
Sherlock: what is moving?
→ Moriarty: where is the painful gap?
→ Vedant/Dystopia: what can we truthfully say?
→ Athena: three X-native routes
→ Dormamu: proof, policy, repetition and regret gate
→ Vedant: champion, final edit and approval
→ Narayan: manual X publication package and conversation plan
→ Janus: publication/analytics attribution
→ Decidus: one-variable next experiment
→ Dystopia: retained Decision and receipt
```

The local engine is the contract/receipt layer. It does not replace the agent roles or grant them live action authority.

## Operating baseline

This is a calibration hypothesis, not an X ranking rule:

- one evidence-backed primary original per day;
- a second original on at most three days during week one when it tests a distinct variable cleanly;
- one proof thread during the week;
- up to five manual substantive replies per day only where Vedant adds evidence, mechanism, useful disagreement or a real artifact;
- no follow quota—follow only genuinely relevant people; never use churn or indiscriminate follows;
- 1h, 6h, 24h, 72h and 7d capture windows where available, treated as analysis windows rather than thresholds;
- one major variable changed per experiment.

The system should increase or reduce cadence from account evidence, source quality and review capacity. More posts do not imply linearly more feed slots because freshness, seen/served state, competing candidates and author diversity all matter.

## Data and execution surfaces

| Input | Current path | Status |
|---|---|---|
| Current algorithm evidence registry | `/Users/vedantswami/Projects/X-agenticsystem/config/algorithm_evidence.json` | Verified, commit-pinned |
| Frozen research library | `/Users/vedantswami/Projects/X-agenticsystem/docs/research/README.md` | 9-repository/43-README inventory, Help disclosure map, mechanism map, 955-line specification and official 2025 DSA extract |
| Vedant source example | `/Users/vedantswami/Projects/X-agenticsystem/examples/source.json` | Template only; real source still requires bounded approval |
| Local state | `/Users/vedantswami/Projects/X-agenticsystem/data/state` | Created on first real run; intentionally gitignored |
| Dystopia receipt adapter | `src/x_content_os/dystopia.py` | Verified against a test vault |
| Live X API | None | Separately approval-, price-, scope- and credential-gated |

## Verification and known warning

- XOS unit tests: **6/6 passed**.
- XOS CLI smoke: init → Source → three-route Experiment → audit passed.
- Phoenix upstream tests: **34/34 passed** with 500 dependency deprecation warnings.
- Phoenix static check: **12 errors remain** after using the correct environment, mainly upstream JAX/NumPy typing plus three concrete annotations/return mismatches. Upstream code was not modified; runtime tests pass.
- Old Twitter monorepo states it lacks a complete top-level build/workspace. It is a source reference, not an installed runtime dependency.

## Next real acceptance step

V1 becomes outcome-complete only after Vedant supplies:

1. the canonical X account/profile baseline;
2. one owner-approved real Source;
3. champion and final approval;
4. manual publication URL/ID/time;
5. one owner-authorized analytics snapshot and reply review;
6. the first retained Decision that materially changes the next test.

#x #algorithm #local-v1 #linkedin #agentic-system
