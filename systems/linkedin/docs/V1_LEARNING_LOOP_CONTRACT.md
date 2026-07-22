# V1 Learning Loop Contract

**Status:** frozen product objective  
**Owner:** Vedant Swami  
**Adopted:** 2026-07-20

## Product definition

The product is not a content dashboard, collector framework, autonomous studio, CRM, publishing bot, or multi-platform system.

> **The product is a complete local learning loop that improves the next LinkedIn experiment after every real post.**

Everything else is infrastructure.

## Phase-0 freeze

Until one complete real loop passes the V1 acceptance gate, do not add:

- X/Twitter;
- Reddit;
- Product Hunt;
- CRM;
- multiple users;
- authentication;
- background workers;
- deployment;
- more dashboards;
- more AI agents;
- new source collectors;
- automatic LinkedIn publishing, comments, reactions, DMs, or connection requests.

Bug fixes, deletion of complexity, migration safety, tests, and the six-entity learning path are allowed.

## V1 complete means one real record completes this path

```text
Idea
→ Source selected
→ Proof attached
→ exactly 3 materially different routes generated from the current adaptive funnel mix
→ Champion selected
→ Final edit
→ Asset specification
→ Manual LinkedIn publish
→ canonical URL/time/optional confirmed URN recorded
→ Analytics imported
→ Comments reviewed
→ Business outcome logged
→ Decision retained:
   "This happened because..."
   "This failed because..."
   "Keep..."
   "Stop..."
   "Next experiment..."
   "Confidence..."
   "Evidence..."
```

If the system cannot explain and retain the next experiment, V1 is unfinished.

# Canonical product model

The operator-facing product revolves around six entities only:

```text
Source
→ Experiment
→ Publication
→ Analytics
→ Outcome Review
→ Decision
```

Supporting implementation records may exist for migration, receipts, media storage, and provenance. They must not become additional operator workflows or parallel truth stores.

## 1. Source

Minimum canonical fields:

```text
id
title
origin
story
proof
belief
icp
pillar
approved
digest
created_at
```

Rules:

- `origin` identifies owner interview, owner artifact, external reference, research packet, or manual idea.
- `approved` means eligible for this bounded experiment, not globally public forever.
- `digest` binds the source material used by the experiment.
- Private material never becomes approved by inference.
- Proof may be missing, but the experiment cannot advance to publication when a proof-gated claim depends on missing proof.

Current structures that project into Source:

- `KnowledgeItem`;
- `VoiceInterviewQuestion` answer and source identity;
- bounded parts of `WorkingContentExample`;
- bounded parts of `ResearchPacket`.

V1 should expose one Sources screen, not four competing source concepts.

## 2. Experiment

Minimum canonical fields:

```text
experiment_id
source_id
route_1
route_2
route_3
champion
hypothesis
hook
proof_type
cta
status
```

Rules:

- Exactly three materially different routes. Their stages are drawn from the current adaptive funnel mix; never force one TOFU, one MOFU and one BOFU route.
- Champion is human-selected.
- Hypothesis states what should happen and why.
- One primary learning variable must be identifiable.
- Status reflects the actual lifecycle, not optimistic intent.

Recommended V1 statuses:

```text
draft
routes_ready
champion_selected
final_ready
published
measured
reviewed
decided
```

Current structures that project into Experiment:

- `Experiment`;
- `CandidateBatch`;
- candidate/champion fields on `ContentPiece`.

V1 should make them appear as one experiment, not separate boards and candidate systems.

## 3. Publication

Minimum immutable fields:

```text
publication_id
linkedin_url
linkedin_urn_or_null
published_at
final_text
media_hash_or_null
version
experiment_id
```

Rules:

- Created only after manual LinkedIn publication.
- URL and publication time are required.
- URN is optional unless officially confirmed.
- Final text and media hash are immutable.
- Corrections create a new version/superseding publication record; they do not rewrite historical truth.
- Publication does not imply measurement.

Current `publishedCreativeSnapshot` and Posted identity are close to this contract, but Publication is still embedded inside `ContentPiece` rather than being a first-class entity.

## 4. Analytics

The operator interface shows three groups.

### Delivery

```text
impressions
reach
followers
profile_views
```

### Engagement

```text
comments
reactions
reposts
saves
shares_or_sends
```

### Business

```text
meetings
dms
applications
qualified_leads
customers
```

Required provenance fields:

```text
analytics_id
publication_id
checkpoint
captured_at
source
window
quality
```

Rules:

- Unknown is `null`, not zero.
- Confirmed zero is `0`.
- Raw source-reported fields remain available under the grouped projection; grouping must not erase saves, sends, watch time, non-follower reach, or other evidence that may improve later decisions.
- One analytics record must map to one publication identity.
- Profile aggregates cannot mark every publication measured.

Current `Measurement` is sufficiently detailed, but the UI must collapse it into Delivery / Engagement / Business.

## 5. Outcome Review

Minimum canonical fields:

```text
outcome_review_id
publication_id
worked
failed
unexpected
comments_summary
icp_quality
pain_discovered
proof_discovered
business_outcomes
reviewed_at
reviewed_by
```

Rules:

- Human judgment is explicit.
- Comments can inform the review but do not automatically decide it.
- Owner-authored replies are excluded from audience interpretation.
- Business outcomes distinguish unknown, confirmed zero, and observed count.
- The review can say “insufficient evidence.”

Current `AudienceReaction` plus outcome strings on `Experiment` do not yet form one complete first-class review.

## 6. Decision

This is the product output.

Minimum canonical fields:

```text
decision_id
experiment_id
publication_id
because
keep
stop
test_next
confidence
evidence_ids
created_at
supersedes_decision_id_or_null
```

Required operator language:

```text
This happened because...
This failed because...
Keep...
Stop...
Next experiment...
Confidence...
Evidence...
```

Rules:

- No decision without publication-linked analytics and an Outcome Review.
- Evidence IDs must resolve to Source, Publication, Analytics, or Outcome Review records.
- Confidence must reflect sample size and missing evidence.
- Correlation cannot be promoted to LinkedIn algorithm fact.
- The decision must produce a testable next experiment or explicitly say that more evidence is required.
- A changed decision creates a superseding record; it does not rewrite the original.

Current `Experiment.decision`, outcome strings, `learning`, and deterministic `nextAction` are insufficient. They are fragments of the required Decision entity.

# Seven operator questions — not seven mandatory UI screens

V1 uses chat plus one workbook as the primary operating interface. The website may mirror these states and remain useful for inspection, but Vedant should not have to click through it or re-enter extension/export data merely to close the loop.

```text
Chat         → yes/no permissions, champion/final approval, human Outcome Review
Excel / CSV  → canonical handoff ledger, publication data, imports, outcomes, decisions
Website      → optional local view/debugging surface fed from the same normalized records
LinkedIn     → manual publication only
```

UI simplification is deferred unless a real cycle proves the workbook/chat path is itself blocking the loop.

## 1. Dashboard question — “Where am I?”

Show only:

- current experiment;
- waiting action;
- published/measurement status;
- latest retained learning;
- follower trend.

Remove or demote anything that does not change the next operator action.

## 2. Sources — “What can I say?”

Unify:

- 44 answers;
- stories;
- proof;
- beliefs/ideas;
- approved external references.

The screen selects source truth; it does not become a graph exploration product during V1.

## 3. Experiment — “What should I post?”

One flow:

```text
select Source
→ attach proof
→ generate exactly 3 routes from the current adaptive mix
→ compare
→ select Champion
→ final edit
```

## 4. Asset — “What should it look like?”

Show:

- visual treatment;
- dimensions;
- production prompt;
- proof/fabrication boundary;
- alt text;
- checklist.

Rendering remains manual in V1.

## 5. Publish — “Did it go live?”

Capture:

- canonical URL;
- publication time;
- optional confirmed URN;
- final immutable text;
- media hash/version.

## 6. Analytics — “What happened?”

One flow:

```text
import checkpoint
→ view Delivery / Engagement / Business
→ review comments
→ record human Outcome Review
```

The 24-hour import should take under two minutes.

## 7. Decision — “What do I do next?”

Show:

```text
Experiment #
Result
Evidence
Because
Keep
Stop
Next test
Confidence
```

The Decision screen is the highest-value screen and the V1 completion gate.

# Current application gap map

## Already strong enough to retain

- explicit source and proof gates;
- exactly three route generation;
- human champion selection;
- final edit and approval;
- Asset Director specification;
- canonical Posted identity;
- immutable published creative snapshot;
- atomic analytics import;
- null preservation;
- post-linked comment review;
- grouped performance ingredients;
- Dystopia export and receipts;
- 99-test and 3-flow verification baseline.

## Must be consolidated

- `Knowledge`, `Resource Graph`, interview answers, and research records → one Sources workflow;
- Candidate Batch, Experiment, and Content Piece lifecycle → one Experiment workflow;
- Settings workbook import, Performance queue, and comment review → one Analytics workflow;
- Schedule becomes a Dashboard/Experiment detail unless proven necessary as a top-level screen;
- Audience/ICP becomes Source/Experiment configuration, not a top-level V1 destination;
- Resource Graph remains an internal projection/Dystopia artifact, not a core V1 screen.

## Must be made first-class in the operating ledger

1. Canonical Source projection.
2. Immutable Publication record.
3. Human Outcome Review record.
4. Evidence-bound Decision record.
5. Explicit business outcomes: meetings, DMs, applications, qualified leads, customers.
6. Decision evidence binding and supersession.
7. One complete real-cycle fixture using the actual extension/native CSV format.

The workbook now supplies the interim V1 record surface. A dedicated Decision screen and broad navigation cleanup are not V1 blockers.

# Acceptance tests

## Test 1 — idea to live record

Can Vedant go from idea to publication record without leaving the app except to press Publish on LinkedIn?

Pass requires:

- approved Source;
- proof state explicit;
- exactly three routes;
- Champion selected;
- final edit retained;
- Asset Spec available;
- immutable Publication created from URL/time.

## Test 2 — 24-hour return

Can Vedant return after 24 hours, import analytics in under two minutes, review outcomes, and receive an evidence-bound explanation?

Pass requires:

- publication identity match;
- atomic import;
- grouped Analytics;
- Outcome Review;
- Decision with because/failed/keep/stop/test/confidence/evidence.

## Test 3 — evidence-only next experiment

Can the app recommend the next experiment using only retained evidence from previous real posts?

Pass requires:

- no DEMO evidence;
- no generic LinkedIn prior masquerading as account-local proof;
- evidence IDs resolve;
- confidence and sample-size caveat;
- testable change versus retained control.

## Test 4 — learning improvement over 20 posts

After 20 real publications:

- decisions should cite more account-local evidence;
- repeated failed variables should stop being proposed without a stated reason;
- retained successful mechanisms should inform controlled adjacent tests;
- confidence should improve only where evidence supports it;
- recommendation quality should be reviewed by Vedant, not inferred from posting volume.

This is the product-validation milestone, not a unit-test-only claim.

# Implementation order

## Milestone 1 — close one manual core loop

1. Ask and retain owner yes/no permissions.
2. Use chat to produce exactly three materially different routes from the current adaptive mix and recommend one Champion.
3. Return final text and Asset Spec for exact owner approval.
4. Publish manually and retain URL/time/optional URN in the workbook.
5. Process one real native/extension CSV fixture into the `POST_LOOP` row.
6. Retain the human Outcome Review and `because / keep / stop / test_next / confidence / evidence` Decision.
7. Change the next post through that Decision.
8. Only then implement the fixed normalized-JSON projection that updates the website without duplicate entry.

No UI consolidation is required before this milestone passes.

## Milestone 2 — validate learning

1. Run 10–20 real posts.
2. Review whether decisions actually improve.
3. Remove unused fields/screens/workflows based on observed operator friction.
4. Tune rules using account-local outcomes.

## Milestone 3 — automate inputs

Only after the real loop works:

1. 44-packet importer.
2. Asset rendering.
3. LinkedIn OAuth.
4. Analytics sync.
5. Comment sync.
6. Background scheduler.
7. Deployment.
8. CRM.

# Enforcement rule

Any proposed feature must answer:

> Does this make the next experiment more accurate after a real LinkedIn post?

If not, it is deferred.
