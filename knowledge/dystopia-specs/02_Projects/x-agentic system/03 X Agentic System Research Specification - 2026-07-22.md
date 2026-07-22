---
tags: [x, agentic-system, specification, personal-brand, learning-loop]
created: 2026-07-22
updated: 2026-07-22
status: research-specification
---
# X Agentic System Research Specification - 2026-07-22

Related: [[00 X Agentic System - Control Center]] · [[02 X Recommendation Evidence Map - 2026-07-22]]

## Product statement

An approval-gated X learning system that converts Vedant-owned thinking and permitted evidence into X-native experiments, freezes what was actually published, measures owner-authorized outcomes and makes the next content decision from account-local evidence.

It should understand the **shape** of X's recommender. It should not claim to reproduce X or predict virality.

## The system in one line

```text
owner truth + live evidence + X rules + account outcomes
→ three materially different experiments
→ human champion
→ manual publication
→ analytics + reply meaning
→ keep / stop / test next
```

## Reuse from the LinkedIn core

- Vedant identity and voice sources;
- privacy and claim boundaries;
- evidence/proof ledger;
- source rights and provenance;
- candidate diversity and human champion selection;
- immutable publication identity;
- owner-authorized analytics provenance;
- outcome review and retained decision;
- manual publication default.

## X-specific layers that must be new

1. **X recommendation evidence registry**
   - surface: For You / Following / Conversations / Search / Explore / Trends / Communities / Spaces;
   - source tier, version/date, exact evidence, expiry/recheck;
   - production-current vs representative example vs historical context;
   - misinformation/correction ledger.

2. **X-native strategy model**
   - post / thread / quote-post / reply / image / video / article / poll;
   - audience/network target and likely reader context;
   - in-network retention job vs out-of-network discovery job;
   - single-post payoff and optional conversation extension;
   - profile/follow bridge;
   - primary and negative-signal hypotheses.

3. **Conversation/reply model**
   - original post and reply identity;
   - author relationship, reply position and context;
   - question / disagreement / evidence / experience / artifact request / noise;
   - creator response and whether it deepened the conversation;
   - no automated reply generation or posting without explicit approval.

4. **X publication ledger**
   - exact UTF-8 copy and ordered thread segments;
   - media hashes and alt text;
   - quote/reply parent IDs;
   - canonical post ID/URL and timestamps;
   - owner-report time separate from platform time;
   - edit/deletion/tombstone history;
   - account/persona isolation.

5. **X analytics normalizer**
   - raw owner export/API evidence preserved and hashed;
   - public metrics separated from owner-only metrics;
   - per-post and per-thread aggregation kept distinct;
   - checkpoint time separated from publication time;
   - null preserved instead of zero;
   - follower/profile/inbound outcomes separated from delivery/engagement.

## Canonical entities

### `XEvidence`

```yaml
id:
url:
source_type: x_algorithm | x_help | x_blog | x_transparency | x_api_docs | owner_export | third_party
source_tier: current_production | representative_example | historical_first_party | owner_account | observational
captured_at:
published_or_updated_at:
exact_evidence:
claim_supported:
claim_not_supported:
surface:
version_or_commit:
confidence_dimensions:
expires_or_recheck_at:
```

### `XExperiment`

```yaml
id:
owner_source_ids: []
evidence_ids: []
hypothesis:
audience_job:
surface_job: in_network | out_of_network | conversation | search | profile_conversion
format:
mechanism:
hook:
payoff:
conversation_extension:
proof_ids: []
primary_signal:
secondary_signals: []
negative_signal_risk:
measurement_windows: []
claim_risk:
status:
```

### `XPublication`

```yaml
id:
experiment_id:
account_id:
post_ids: []
canonical_urls: []
published_copy_segments: []
copy_hashes: []
media_hashes: []
parent_or_quote_ids: []
owner_reported_at:
platform_published_at:
source_method:
immutable_version:
```

### `XOutcomeSnapshot`

```yaml
publication_id:
observed_at:
window:
source:
public_metrics:
  views:
  likes:
  replies:
  reposts:
  quotes:
  bookmarks:
owner_metrics:
  impressions:
  engagements:
  profile_clicks:
  url_clicks:
  media_views:
  video_retention:
account_outcomes:
  follower_delta:
  qualified_inbound:
  subscriptions_or_revenue:
reply_quality:
unknown_fields: []
raw_evidence_hash:
```

### `XDecision`

```yaml
publication_ids: []
because:
keep: []
stop: []
test_next: []
confidence:
evidence_ids: []
sample_size_posts:
confounders: []
decided_by:
decided_at:
```

## Candidate generation contract

Generate **exactly three materially different experiments** from the active content/portfolio need. Do not write three paraphrases.

Possible mechanism diversity:

- hard operator observation;
- artifact/proof teardown;
- contrarian causal rule;
- timely market signal connected to Vedant's work;
- short story/scar;
- framework/checklist;
- prediction with falsification condition;
- question only when it selects for useful evidence, not generic engagement bait.

Each route must show:

- why it is X-native;
- in-network vs OON purpose;
- what viewer action is hypothesized and why;
- negative-feedback/claim risk;
- exact proof/source gap;
- what a failed result would teach.

Call the score **experiment readiness**, never viral probability.

## Metrics hierarchy

### Delivery

- impressions/views;
- in-network vs OON split if a legitimate source exposes it;
- unique reach if available;
- time-to-first distribution and checkpoint curve.

### Resonance

- likes;
- replies separated into audience replies and Vedant's replies;
- reposts and quotes;
- bookmarks;
- dwell/media expansion/video retention when legitimately available;
- reply quality and substantive conversation depth.

### Conversion

- profile clicks;
- follows/follower delta;
- link clicks;
- qualified DMs/inbound;
- newsletter/site/product movement;
- revenue only with explicit attribution and denominator.

### Risk/negative signals

- owner-visible negative feedback if legitimately provided;
- policy notices/reach restrictions;
- deleted/hidden replies or content state;
- suspected negative signals remain unknown unless evidenced.

## Account-local experiment backlog

Priority tests—not beliefs:

1. short single post vs compact thread for the same reader payoff;
2. operator proof/artifact vs unsupported opinion;
3. in-network relationship value vs OON topic discovery;
4. native text vs relevant outbound link under matched premise;
5. direct claim vs question-led close;
6. image/diagram vs text-only when the asset adds information;
7. reply strategy: fewer high-context substantive replies vs broad shallow activity;
8. post timing relative to Vedant's actual audience geography;
9. recurring pillar consistency vs opportunistic trend participation;
10. profile bridge strength after a high-delivery post.

Do not run all tests at once. Change one dominant variable where practical, retain confounders and wait for enough posts before turning a result into a rule.

## Human control and automation

### Allowed now

- public first-party research;
- README/code architecture inventory;
- evidence packet creation;
- draft and experiment generation;
- proof/claim checking;
- exact approval packages;
- manual publication handoff;
- owner-supplied export normalization;
- read-only public metric capture where permitted;
- outcome review and next-experiment proposal.

### Built later, gated

- official X API connector through `xurl` or direct supported API;
- owner-authenticated private post analytics;
- canonical publication reconciliation;
- scheduled read-only metric checkpoints;
- profile/follower snapshots;
- permitted market/reference radar;
- dashboard/workbook projection.

### Intentionally absent

- auto-posting without per-publication authorization;
- automated likes, reposts, replies, DMs or follows;
- reply farming and coordinated amplification;
- cookie/session extraction or private API reversal;
- mass scraping of posts/accounts;
- AI-created first-person experiences without Vedant-owned source;
- universal algorithm/virality score.

## Build sequence

### Phase 0 — research freeze

- complete first-party source map and misinformation ledger;
- reconcile Codex's code audit with this README-level map;
- identify the actual local `x-agentic system` implementation path once Vedant's download finishes;
- freeze V1 fields and manual workflow.

### Phase 1 — one manual loop

- select one real Vedant-owned thought;
- create three X-native experiment routes;
- human-select and approve one;
- publish manually;
- bind canonical post identity;
- import one owner-authorized analytics snapshot;
- complete `because / keep / stop / test_next / confidence / evidence`.

### Phase 2 — repeatable local learning

- complete 10–20 real publication loops;
- compare matched mechanisms with confidence/sample-size boundaries;
- stabilize the workbook/ledger before building a large UI;
- prove next decisions improve or at least become better grounded.

### Phase 3 — official connector

- verify `xurl auth status` only—never read token files;
- inspect current API price, metrics endpoints, OAuth scopes and retention terms;
- add read-only publication/analytics capture first;
- keep writes disabled until separately authorized.

### Phase 4 — bounded product

- connect source radar, experiment generator, approval ledger, publication identity, analytics and decision memory;
- provide a simple operator surface only after the manual loop exposes real friction;
- add Instagram only after X closes repeated measured loops.

## Acceptance test for V1

V1 is complete only when one real X post has:

1. a Vedant-owned source;
2. a dated X-specific hypothesis;
3. three materially different candidates;
4. exact human champion approval;
5. immutable published copy/asset identity;
6. canonical post ID/URL;
7. owner-authorized analytics with unknowns preserved;
8. qualitative reply/audience review;
9. an evidence-resolvable decision;
10. a next experiment materially changed by that decision.

A repository, model checkpoint, dashboard or set of drafts does not satisfy this test.

#x #agentic-system #learning-loop #specification
