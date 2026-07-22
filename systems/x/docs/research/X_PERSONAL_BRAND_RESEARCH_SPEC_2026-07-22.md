# X Personal-Brand Learning System — Research-First Specification

**Status:** research specification only; no posting, account connection, scraping, or implementation authorized  
**As of:** 2026-07-22  
**Owner:** Vedant Swami  
**Operating principle:** learn what X appears to reward for this account from first-party disclosures and owner-authorized outcomes; never claim to predict virality.

---

## 1. Outcome and hard boundary

Build a decision system around one canonical loop:

```text
Source
→ account-local Experiment
→ exact human-approved Publication
→ owner-authorized Analytics
→ human Outcome Review
→ evidence-bound Decision
→ next Experiment
```

The product is not a scheduler, engagement bot, feed scraper, or “viral score.” Its output is a better next experiment with an inspectable reason.

### The core distinction

**Understanding X’s recommender** means maintaining a dated, falsifiable model of:

- how X says it retrieves, ranks, filters, and diversifies candidates;
- which viewer actions its disclosed models predict;
- which metrics X exposes to the owner;
- which content treatments repeatedly produce useful account-local outcomes.

**Predicting virality** would mean estimating that a particular unpublished post will cross an arbitrary reach threshold across an unobserved, changing audience and production system. This system must not do that.

Why virality is not a valid target:

1. Ranking is viewer-specific, not one global post score.
2. Candidate eligibility and competition vary by viewer and request.
3. Production weights, model state, distribution interventions, safety filters, and experiments can change.
4. The system cannot observe the counterfactual: what the same audience would have done with another post at the same moment.
5. Public views are not unique people, and owner metrics do not reveal every ranking exposure or reason.
6. External events, network effects, replies from large accounts, news cycles, and stochastic cascades are not controllable.

**Allowed language:** “champion readiness,” “account-local prior,” “expected learning value,” “supported mechanism,” “observed lift,” “confidence: low/medium/high.”  
**Forbidden language:** “viral probability,” “the algorithm will boost this,” “guaranteed reach,” “X rewards threads,” or any universal law unsupported by current first-party evidence plus repeated account-local data.

---

## 2. Current first-party platform model

### 2.1 What X currently discloses

The current xAI open-source repository says the For You feed:

- combines **in-network** candidates from followed accounts (Thunder) and **out-of-network** candidates retrieved from a global corpus (Phoenix Retrieval);
- ranks them with Phoenix, a Grok-based transformer conditioned on user context and engagement history;
- predicts probabilities for multiple actions, including favorite, reply, repost, quote, click, profile click, video quality view, photo expand, share, dwell, follow-author, not-interested, block, mute, and report;
- combines action probabilities through a weighted scorer;
- attenuates repeated authors for author diversity;
- applies filters for duplicates, age, self-posts, blocked/muted accounts, muted keywords, previously seen/served posts, subscription eligibility, and visibility/safety;
- uses a two-stage out-of-network process: retrieval, then ranking.

The repository also states that the released Phoenix is representative but smaller than production and that production is continuously trained. Therefore source code is **architecture evidence**, not a complete executable copy of live ranking.

The older `twitter/the-algorithm` repository remains useful historical context, but the current `xai-org/x-algorithm` repository is the stronger production-shape source as of this review.

### 2.2 What this permits us to infer

Reasonable platform priors:

- Relevance is audience-conditional: the same post can score differently for different viewers.
- Both positive and negative predicted actions matter.
- Deep actions such as profile clicks, follows, shares, dwell, and replies are represented in the disclosed action space; raw likes are not the only modeled behavior.
- Existing follower relationships and out-of-network retrieval are distinct distribution paths.
- Repetition by one author can face within-feed diversity attenuation.
- Content eligibility and safety precede or follow ranking; a strong predicted-engagement score does not guarantee delivery.

### 2.3 What this does **not** permit us to infer

Do not infer:

- current production weights from names or sample code;
- a fixed hierarchy such as “reply = N likes” unless a current, production-verified official source says so;
- that optimizing one action maximizes account value;
- that every disclosed component is deployed identically to the repository at all times;
- that account-local correlations identify causal recommender weights;
- that impressions reveal For You versus Following versus Search distribution unless X supplies that breakdown;
- that a content format has an inherent distribution bonus;
- that the open-source mini model can score draft virality.

---

## 3. Inputs and acquisition authority

| Input | Purpose | Acquisition | Status | Boundary |
|---|---|---|---|---|
| Current X/xAI recommender disclosures | Platform prior | Official docs, official GitHub repos, official Help/Business pages | Needed now | Recapture with date; do not freeze as timeless truth |
| X policies and automation rules | Compliance boundary | Official Help/Developer pages | Needed now | Terms/policy review before any later connector |
| Creator worldview, stories, proof, language, privacy rules | Voice and claim truth | Owner interview, voice notes, owner files | Needed before drafting experiments | Imported does not mean approved for content |
| Existing post registry | Baseline and cohort definitions | Owner export or owner-supplied URLs | Needed now if available | URL/public metrics are not owner analytics |
| Post Activity Dashboard CSV | Post-level owner analytics | Owner manually exports CSV | Preferred V1 analytics input | Preserve raw file and organic/promoted distinction |
| Read-only official X API metrics | Repeatable recent owner metrics | User-context OAuth; official API only | Later, only if worth cost/friction | Private/organic metrics limited to posts within 30 days per current docs |
| Public post metadata/metrics | Publication identity and public observations | Official API or owner-supplied URL inspected normally | Optional | Public views/metrics are not full owner analytics |
| Replies/comments for qualitative learning | Audience questions, objections, proof requests | Owner-pasted or reviewed official export/API | Later | No scraping; no auto-reply; author replies separated |
| Business outcomes | Qualified profile movement, inbound, signups, conversations | Owner report or authorized first-party systems | Needed for brand/business decisions | Do not attribute to one post without explicit evidence |
| Third-party creator studies | Generate hypotheses | Permitted public reports | Optional later | Never elevate to platform fact; population may not match account |
| Competitor/reference posts | Pattern hypotheses | Owner-supplied or legitimately accessible references | Optional | No bulk corpus scraping, imitation, or copyrighted archive building |

### Source governance fields

Every external source record must include acquisition authority, access method, rights/terms status, allowed transformations, retention, attribution, deletion/tombstone key, and last terms review. Public visibility is not blanket permission to scrape, republish, retain forever, or train on the material.

---

## 4. Evidence tiers

Evidence classes are visible and non-interchangeable.

### Tier A — Current first-party production disclosure

Official X/xAI source explicitly describing current platform architecture, metrics, or policy. Examples: current xAI algorithm repository, X API metrics docs, X automation rules.

**Can support:** platform priors, allowed metric definitions, compliance requirements.  
**Cannot support:** Vedant-specific content decisions without account evidence.

### Tier B — First-party historical/contextual disclosure

Older official Twitter/X engineering posts or repositories. Useful for mechanisms and vocabulary but potentially stale.

**Can support:** historical context and experiment ideas.  
**Cannot support:** claims about current production without recertification.

### Tier C — Owner-authorized account evidence

Exact published artifact plus owner export/API/manual evidence with provenance and checkpoints.

**Can support:** account-local repetition, retirement, or retest decisions when cohorts are adequate.  
**Cannot support:** universal claims about X or other accounts.

### Tier D — Public observational evidence

Third-party studies, creator reports, manually reviewed references, public post metrics.

**Can support:** candidate hypotheses and external validity checks.  
**Cannot support:** platform laws or causal claims by itself.

### Tier E — Expert/operator hypothesis

A reasoned mechanism not yet validated on the account.

**Can support:** an experiment proposal.  
**Cannot support:** a recommendation to scale without tests.

### Tier F — Unknown/conflicted

Evidence is inaccessible, contradictory, stale, rights-unclear, or below minimum sample.

**Required behavior:** preserve `unknown`; do not coerce to zero or manufacture confidence.

### Confidence is multidimensional

Track separately:

```text
source_authenticity
production_relevance
recency
specificity
account_relevance
sample_adequacy
causal_identification
rights_clarity
```

No single “truth score.”

---

## 5. Canonical schemas

JSON-like contracts below define semantics, not an implementation mandate.

### 5.1 `EvidenceSource`

```json
{
  "evidence_id": "ev_...",
  "title": "...",
  "url_or_owner_ref": "...",
  "publisher": "X | xAI | owner | third_party",
  "tier": "A|B|C|D|E|F",
  "source_type": "official_repo|official_doc|owner_export|owner_statement|public_observation|study|hypothesis",
  "published_at": null,
  "observed_at": "ISO-8601",
  "last_verified_at": "ISO-8601",
  "exact_evidence": "quoted or field-level evidence",
  "claim_supported": "bounded statement",
  "claim_boundary": "what this does not establish",
  "production_relevance": "current|representative|historical|unknown",
  "counterevidence_ids": [],
  "acquisition_method": "public_web|official_api|owner_export|manual",
  "acquisition_authority": "...",
  "rights_status": "allowed|restricted|unknown",
  "allowed_transformations": [],
  "retention_rule": "...",
  "tombstone_key": "...",
  "confidence_dimensions": {}
}
```

### 5.2 `CreatorSource`

```json
{
  "creator_source_id": "cs_...",
  "source_ref": "voice note/interview/artifact",
  "exact_text": "...",
  "publicity": "public|approval_gated|private",
  "claim_type": "experience|opinion|result|decision_rule|story",
  "proof_state": "verified|proof_required|missing|not_applicable",
  "proof_ids": [],
  "content_approved": false,
  "approval_fingerprint": null,
  "correction_of": null,
  "created_at": "ISO-8601"
}
```

`exists`, `imported`, `visible`, `content_approved`, `proof_ready`, `final_copy_approved`, and `publication_authorized` are distinct states.

### 5.3 `Experiment`

```json
{
  "experiment_id": "xp_...",
  "status": "proposed|approved|running|awaiting_outcome|closed|cancelled",
  "question": "Does treatment X improve outcome Y for this account?",
  "platform_mechanism": "viewer-conditional hypothesis, not algorithm law",
  "evidence_ids": [],
  "account_baseline_query": "cohort definition",
  "unit_of_analysis": "distinct_post",
  "treatment": {
    "variable": "hook|format|proof|topic|conversation_posture|media|CTA|timing|sequence",
    "control_level": "...",
    "treatment_level": "..."
  },
  "held_constant": [],
  "eligibility": {
    "pillar": "...",
    "funnel_job": "discovery|authority|proof_action",
    "format": "text|image|video|poll|article|thread",
    "reply_or_original": "original|reply"
  },
  "primary_metric": "...",
  "guardrail_metrics": [],
  "business_metric": null,
  "checkpoints": ["2h", "24h", "72h"],
  "planned_sample": {"control_posts": 0, "treatment_posts": 0},
  "stopping_rule": "...",
  "confounders_to_record": [],
  "pre_registered_at": "ISO-8601",
  "owner_approved_at": null
}
```

### 5.4 `Candidate`

```json
{
  "candidate_id": "cand_...",
  "experiment_id": "xp_...",
  "creator_source_ids": [],
  "evidence_ids": [],
  "pillar": "...",
  "funnel_job": "...",
  "audience_context": "...",
  "promised_value": "...",
  "mechanism": "...",
  "hook_mechanism": "...",
  "format": "...",
  "proof_ids": [],
  "claim_risks": [],
  "primary_metric": "...",
  "champion_readiness": {
    "source_integrity": 0,
    "voice_fit": 0,
    "reader_value": 0,
    "proof_fit": 0,
    "experiment_clarity": 0,
    "risk_clarity": 0
  },
  "missing_evidence": [],
  "champion_selected_by_owner": false
}
```

Readiness is inspectable prioritization, never predicted reach.

### 5.5 `Publication`

```json
{
  "publication_id": "pub_...",
  "experiment_id": "xp_...",
  "candidate_id": "cand_...",
  "state": "approved_not_posted|owner_reported_identity_pending|published_pending_analytics|complete",
  "platform": "X",
  "account_id": "...",
  "post_id": null,
  "canonical_url": null,
  "published_at_platform": null,
  "owner_reported_at": null,
  "copy_utf8": "exact final copy",
  "copy_sha256": "...",
  "asset_manifest": [],
  "thread_structure": [],
  "reply_parent_id": null,
  "quote_post_id": null,
  "organic_or_promoted": "organic|promoted|mixed|unknown",
  "manual_publication_confirmed": false,
  "immutable_created_at": "ISO-8601",
  "correction_receipts": []
}
```

The first confirmed publication freezes the experiment contract and exact copy/assets. Later draft edits cannot rewrite history.

### 5.6 `AnalyticsSnapshot`

```json
{
  "snapshot_id": "as_...",
  "publication_id": "pub_...",
  "checkpoint": "2h|24h|72h|7d|custom",
  "observed_at": "ISO-8601",
  "window_start": "ISO-8601",
  "window_end": "ISO-8601",
  "source": "owner_csv|official_api_user_context|owner_manual|public_api",
  "source_tier": "C|D",
  "raw_artifact_sha256": null,
  "export_timezone": "UTC|unknown",
  "metrics": {
    "impressions": null,
    "likes": null,
    "replies_audience": null,
    "replies_author": null,
    "reposts": null,
    "quotes": null,
    "bookmarks": null,
    "engagements_platform": null,
    "url_clicks": null,
    "profile_clicks": null,
    "follows_from_post": null,
    "detail_expands": null,
    "media_views": null,
    "video_25": null,
    "video_50": null,
    "video_75": null,
    "video_100": null,
    "video_retention": null
  },
  "field_errors": {},
  "stabilization_state": "provisional|stable|unknown",
  "notes": []
}
```

Missing is `null`, never zero. Separate public counters from private owner metrics. Preserve snapshots; do not overwrite earlier checkpoints.

### 5.7 `OutcomeReview`

```json
{
  "review_id": "or_...",
  "experiment_id": "xp_...",
  "reviewer": "owner",
  "reviewed_publication_ids": [],
  "baseline_publication_ids": [],
  "quantitative_summary": {},
  "qualitative_signals": {
    "questions": [],
    "disagreements": [],
    "proof_requests": [],
    "qualified_inbound": [],
    "unexpected_audience": []
  },
  "confounders": [],
  "owner_judgment": "...",
  "reviewed_at": "ISO-8601"
}
```

### 5.8 `Decision`

```json
{
  "decision_id": "dec_...",
  "experiment_id": "xp_...",
  "action": "repeat|refine|repackage|retire|hold|collect_more_data",
  "because": "bounded account-local interpretation",
  "keep": [],
  "stop": [],
  "test_next": "one next variable",
  "confidence": "low|medium|high",
  "sample_size_distinct_posts": 0,
  "snapshot_count": 0,
  "evidence_ids": [],
  "publication_ids": [],
  "expires_or_recheck_at": null,
  "owner_approved_at": "ISO-8601"
}
```

A dashboard label is not a closed loop. The decision must change the next experiment.

---

## 6. Modules

### M1. First-Party Recommender Map

Maintains a dated architecture map: candidate sources → retrieval → ranking actions → weighted combination → diversity → filters. Every statement carries source tier, capture date, production-relevance qualifier, and recheck date.

**Output:** platform priors and explicit non-claims; never draft scoring.

### M2. Policy and Acquisition Registry

Tracks X Developer Policy, automation rules, authenticity/platform-manipulation rules, API terms, endpoint permissions, data retention, and cost.

**Output:** allowed acquisition matrix and fail-closed connector decisions.

### M3. Creator Truth and Proof Library

Stores owner voice, experiences, opinions, artifacts, proof, privacy, corrections, and approval fingerprints.

**Output:** approved, claim-safe source material. A first-person claim requires an owner source that actually owns the experience.

### M4. Account Baseline Builder

Segments historical distinct posts by comparable cohorts:

- original versus reply;
- text/image/video/thread/article/poll;
- pillar and funnel job;
- account/follower era;
- organic versus promoted;
- with/without external event;
- age/checkpoint window.

Uses medians, interquartile ranges, and cohort sizes. Never mixes repeated snapshots as extra posts.

### M5. Experiment Registry

Pre-registers one primary variable, primary metric, guardrails, comparison cohort, checkpoints, planned sample, and stopping rule before publication.

### M6. Candidate and Claim Gate

Creates materially different mechanisms, binds sources and proof, scores champion readiness, exposes evidence gaps, and blocks unsupported certainty.

### M7. Human Approval Ledger

Records separate approvals for source use, proof/claim, experiment, exact final copy, exact assets/thread order, and manual publication.

### M8. Publication Registry

Captures immutable exact copy/assets, X identity, platform time, reply/quote/thread relationships, and corrections. Publication is manual.

### M9. Analytics Intake and Normalizer

V1: owner CSV/manual evidence. Later: read-only official API. Hash raw files, preserve UTC/date window, retain organic/promoted fields, map field-level errors, and append checkpoints.

### M10. Outcome Review

Combines delivery, resonance, conversion, qualitative audience meaning, confounders, and owner judgment.

### M11. Decision Engine

Applies deterministic rules only after human review, then proposes one next experiment. It cannot approve its own decision.

### M12. Audit and Misinformation Ledger

Records stale algorithm claims, unsupported creator folklore, source corrections, schema changes, and decisions invalidated by new evidence.

---

## 7. Metrics and interpretation

### 7.1 Metric groups

#### Delivery

- impressions/views at each checkpoint;
- impression velocity: delta impressions / delta hours;
- normalized delivery index: post impressions / median impressions of comparable account cohort.

**Caveat:** X says a view counts when a logged-in person views a post across surfaces. Do not treat views as unique reach, For You impressions, or independent people.

#### Resonance

Report per 1,000 impressions where the denominator exists:

```text
like_rate        = likes / impressions
reply_rate       = audience_replies / impressions
repost_rate      = reposts / impressions
quote_rate       = quotes / impressions
bookmark_rate    = bookmarks / impressions
share_proxy_rate = (reposts + quotes) / impressions
```

Do not count author replies as audience replies. Do not sum overlapping platform definitions into a custom “engagement” total unless fields are known disjoint.

#### Depth / intent

```text
profile_click_rate = profile_clicks / impressions
url_click_rate     = url_clicks / impressions
follow_rate_post   = follows_from_post / impressions
bookmark_per_1k    = 1000 * bookmarks / impressions
qualified_reply_rate = replies classified as question, disagreement, experience, proof request, or qualified inbound / impressions
```

#### Video

- view rate using X’s current platform definition;
- 25/50/75/100% playback counts;
- completion rate;
- average retention where owner dashboard supplies it.

Never compare video views directly with text impressions as if identical events.

#### Brand/business

- qualified profile visits where observable;
- relevant follows;
- qualified inbound conversations;
- newsletter/site actions with first-party attribution where available;
- opportunities created;
- owner-rated relationship quality.

These outrank vanity reach when the experiment’s job is authority or conversion.

#### Guardrails

- blocks, mutes, reports, not-interested if ever legitimately exposed;
- unfollows/account health where authorized and interpretable;
- correction requests or claim disputes;
- owner effort/time;
- audience-fit degradation.

Many negative actions are disclosed as recommender targets but are not necessarily available in owner analytics. Preserve them as **unobserved**, not zero.

### 7.2 Baselines

Use a hierarchical baseline:

1. same account;
2. same follower/account era;
3. same original/reply class;
4. same format;
5. same funnel job/pillar;
6. same checkpoint age.

If the exact cohort is too small, widen one level and lower confidence. Show cohort definition and `n` every time.

Prefer median and IQR. A single high-reach post can distort means. Never benchmark Vedant’s raw views against unrelated creators without audience and age controls.

### 7.3 Decision matrix

| Pattern | Interpretation | Next move |
|---|---|---|
| Low normalized delivery + low resonance | Mechanism/audience fit may be weak | Change angle or audience promise |
| High delivery + low resonance | Packaging earned exposure but value/proof underperformed | Keep hook class; change payoff/proof |
| Low delivery + high resonance | Small audience responded well | Repackage hook/format; do not discard substance |
| High delivery + high resonance + weak qualified movement | Attention did not bridge to identity/action | Test profile bridge or CTA job |
| High delivery + high resonance + strong qualified movement | Strong account-local candidate | Test adjacent topic/mechanism, not verbatim repetition |
| Confounded or under-sampled | No defensible conclusion | Hold and collect more comparable observations |

---

## 8. Account-local experiment program

### 8.1 Design rules

1. Pre-register before exact copy approval.
2. Change one primary variable; record unavoidable differences.
3. Compare within matched account-local cohorts.
4. Use blocks or alternating sequences rather than “best post versus average everything.”
5. Avoid changing pillar, format, hook, proof, CTA, and timing simultaneously.
6. Require several comparable posts per condition before medium-confidence repetition; exact minimum depends on variance. No fixed magic `n`.
7. Treat sequential results as observational/quasi-experimental because audience assignment is not randomized.
8. Correct for novelty, news shocks, large-account interactions, paid promotion, and profile changes in the review.
9. Stop for claim risk, audience-quality harm, or owner burden—not only poor reach.
10. Each result expires when account state or platform evidence materially changes.

### 8.2 Initial experiment families

These are hypotheses to test, not platform laws.

#### E1. Hook specificity

- **Control:** broad claim/problem opening.
- **Treatment:** concrete artifact, decision, number, or event in the opening.
- **Primary:** 24h normalized delivery or detail-expand rate if available.
- **Guardrail:** qualified reply rate and claim disputes.

#### E2. Proof density

- **Control:** mechanism stated without an inspectable artifact.
- **Treatment:** same class of mechanism with one owner-authorized receipt/example.
- **Primary:** bookmark + qualified reply rates.
- **Business:** relevant profile/inbound movement.

#### E3. Conversation posture

- **Control:** declarative close.
- **Treatment:** bounded question asking for evidence, experience, or disagreement.
- **Primary:** qualified audience reply rate, not total reply count.
- **Guardrail:** low-information agreement and owner reply burden.

#### E4. Native completeness versus outbound bridge

- **Control:** full value delivered natively, no external link.
- **Treatment:** same class of value with an explicit external resource bridge.
- **Primary:** choose based on job: resonance for control; URL/qualified conversion for treatment.
- **Rule:** do not call lower reach a failure if the conversion objective improves.

#### E5. Original post format

- **Control/treatment:** text versus image, or single post versus thread, while matching topic, proof, and funnel job as tightly as possible.
- **Primary:** value-job-specific metric.
- **Guardrail:** production time and cross-format metric comparability.

#### E6. Account-network activation

- **Control:** standalone original post.
- **Treatment:** a legitimate, manual, context-rich follow-up or quote tied to a real conversation.
- **Primary:** qualified interactions from relevant accounts.
- **Boundary:** no automated replies, engagement pods, mass mentions, or bait.

#### E7. Topic adjacency

- Test the same mechanism across a core pillar and a closely adjacent pillar.
- Primary outcome: audience quality plus normalized delivery.
- Use to learn account-audience embeddings cautiously, not to claim access to Phoenix retrieval state.

#### E8. Cadence/repetition tolerance

- Test sustainable cadence blocks only after content-quality baselines exist.
- Guardrail: per-post quality, audience fit, owner effort, and author-diversity/repetition risk.
- Never infer a universal “posts per day” rule from one short block.

### 8.3 Things not to test early

- minute-level “best time” grids;
- punctuation, hashtag count, or cosmetic variants with no strategic mechanism;
- dozens of variables in a factorial design before enough volume exists;
- deliberate outrage, misleading claims, bait, or negative-action farming;
- exact replication of another creator’s post;
- attempts to reverse-engineer production weights from tiny account samples.

---

## 9. Approval gates

All gates fail closed. Classification and import are not permission.

### G0 — Research scope

Research collection is permitted only from official sources and legitimately accessible material. No account access, posting, scraping, or credentials.

### G1 — Source-use approval

Owner approves each private/first-person source for bounded content use. Approval is bound to the exact current source projection. Edits, proof-state changes, revocation, or deletion invalidate approval.

### G2 — Claim/proof approval

Every factual, numerical, comparative, and first-person claim resolves to current evidence. `content_approved` does not override `proof_required`.

### G3 — Experiment approval

Owner approves question, treatment, primary metric, guardrails, and planned cohort. The system cannot change the success metric after seeing results without a dated amendment.

### G4 — Champion selection

System may recommend; owner selects. Non-champions are blocked from finalization.

### G5 — Exact-copy and asset approval

Owner reviews exact UTF-8 copy, links, mentions, media, alt text, and thread order. Any change invalidates the fingerprint.

### G6 — Publication authorization

Manual-only in this specification. No connector, model, agent, or scheduler may publish. Owner posts in X and confirms identity.

### G7 — Analytics authorization

Owner explicitly supplies an export or authorizes a read-only official connector. Raw evidence is hashed and retained according to policy. Account credentials/tokens are never placed in chat or copied into research artifacts.

### G8 — Outcome and decision approval

System summarizes; owner supplies qualitative judgment and approves `because / keep / stop / test_next / confidence / evidence`.

---

## 10. Automation policy

### Allowed now (research-only)

- retrieve and timestamp official X/xAI public disclosures;
- maintain the evidence and misinformation ledgers;
- compare current versus historical official claims;
- define schemas, metric formulas, experiment designs, and approval contracts;
- validate owner-provided files locally without uploading them elsewhere;
- compute rates, cohorts, medians, IQRs, and confidence labels from owner-authorized data;
- generate research summaries and experiment proposals clearly labeled as hypotheses.

### Allowed later, with explicit owner authorization

- import owner-exported X Analytics CSV files;
- read exact owner-post metrics through official X API user-context OAuth;
- inspect owner-supplied public post URLs or query official public endpoints;
- classify owner-authorized replies/comments for questions, disagreement, experience, proof requests, and qualified inbound;
- draft candidates from approved sources;
- send checkpoint reminders and produce decision proposals.

### Human-controlled only

- final source/privacy decisions;
- proof sufficiency for sensitive claims;
- champion selection;
- exact copy/assets/thread order;
- posting, replies, quotes, likes, reposts, follows, DMs, and deletions;
- qualitative audience and business-outcome review;
- final decision to repeat, stop, or reposition.

### Forbidden by product policy even if some actions could be API-permitted

- auto-posting or scheduled auto-publication;
- automated likes, reposts, replies, quotes, follows/unfollows, DMs, bookmarks, mentions, or engagement loops;
- engagement pods, reciprocal scripts, mass tagging, spammy reposting, or artificial amplification;
- scraping X pages, authenticated feeds, search results, replies, followers, or analytics;
- browser/session-cookie extraction, private endpoint reversal, unofficial APIs, scraping extensions, or CAPTCHA bypass;
- autonomous “warm-up” behavior or simulated human browsing;
- generating controversy, misinformation, harassment, or low-quality replies to trigger engagement;
- silently changing acquisition methods when direct access fails;
- training a model on scraped creator content;
- using public views as a proxy for owner analytics or unique reach;
- representing heuristic scores as viral probability.

X’s official rules prohibit platform manipulation and spam, and its automation guidance specifically warns that aggressive/spammy automated reposting violates rules. This system adopts a stricter boundary: no automated engagement and no auto-publication.

---

## 11. Build sequence

“Build” here means specification and evidence preparation until the owner separately authorizes implementation.

### Phase R0 — Research foundation (**now**)

1. Freeze scope and prohibited actions.
2. Create the first-party source map and capture current X/xAI architecture, metrics, and policy evidence.
3. Create the misinformation/non-claims ledger.
4. Finalize canonical schemas and approval states.
5. Define metric dictionary and cohort rules.
6. Define an account-data request that asks only for an existing owner export/registry—no credentials or connector.
7. Pre-register the first 3–5 high-learning experiment families without drafting or publishing.

**Exit test:** another reviewer can trace every platform claim to a current official source and identify what is inference versus account evidence.

### Phase R1 — Data feasibility (**next, still no posting**)

1. Inspect one real owner X Analytics CSV fixture if the owner supplies it.
2. Hash and preserve raw input.
3. Map actual columns—do not code against imagined fields.
4. Assess historical sample size, missing checkpoints, organic/promoted mixing, and account-era breaks.
5. Produce a baseline feasibility report and the smallest viable experiment plan.

**Exit test:** every normalized field traces to a raw field or explicit manual source; missing values remain null.

### Phase V1 — Manual learning loop (**later, only after explicit authorization**)

Use chat + a local ledger/spreadsheet:

1. approved sources;
2. one pre-registered experiment;
3. owner-selected candidate;
4. manual publication;
5. owner CSV/manual checkpoints;
6. human outcome review;
7. retained decision and next experiment.

Do not build a dashboard first.

**Exit test:** one real publication produces one evidence-bound decision that changes the next planned experiment.

### Phase V1.5 — Repeatability

Run enough comparable loops to estimate account-local variance and retire useless fields. Introduce cohort summaries, decision expiry, correction/tombstone handling, and experiment sequencing.

### Phase V2 — Read-only official connector

Only if manual export is the demonstrated bottleneck:

- owner performs OAuth setup outside chat;
- least-privilege, read-only use where platform scopes permit;
- retrieve owned-post metrics within current API limits;
- encrypted token storage and no token output;
- field-level errors and cost receipts;
- manual export remains fallback.

No write endpoints are included.

### Phase V3 — Optional research expansion

- owner-authorized qualitative reply intake;
- permitted third-party observational reports;
- profile/business outcome joins;
- more formal sequential/Bayesian account-local estimates if sample volume justifies them.

Do not add multi-account prediction, universal benchmarks, or a virality model.

---

## 12. Needed now, later, unnecessary, impossible/unknown

### Needed now

- dated first-party recommender map;
- current policy/automation boundary;
- evidence tiers and non-claims ledger;
- canonical Source → Experiment → Publication → Analytics → Review → Decision schemas;
- metric dictionary with null/provenance rules;
- approval state machine;
- owner-data feasibility request;
- pre-registered account-local experiment backlog;
- explicit no-scraping/no-engagement/no-auto-posting contract.

### Needed later

- one real owner CSV fixture;
- creator source/proof packet and bounded content permissions;
- immutable publication registry;
- enough distinct posts for comparable cohorts;
- qualitative owner review and business outcomes;
- read-only official API only if manual export becomes the bottleneck;
- correction, deletion, retention, and terms-review operations;
- confidence calibration from actual account variance.

### Unnecessary

- a custom web app before one real loop closes;
- a social scheduler;
- write-enabled X API access;
- feed/reply/follower scrapers;
- competitor data warehouse;
- “AI agent swarm” for content volume;
- universal creator benchmarks;
- sentiment scoring as a substitute for reading replies;
- real-time dashboards before the decision ledger works;
- a foundation model fine-tune;
- open-source Phoenix inference to score drafts;
- exact algorithm-weight tracking as an operating target;
- minute-level posting-time optimizer;
- one magical content score.

### Impossible or currently unknown

- guaranteed or calibrated virality prediction;
- exact live production model parameters and all online experiments;
- complete candidate sets and competing scores for each viewer request;
- true counterfactual reach for an unpublished alternative;
- exact causal contribution of hook, format, topic, timing, network, and external events from ordinary observational posting;
- unique humans reached when only view/impression counts are available;
- complete negative-action counts unless X exposes them legitimately to the owner;
- For You versus Following distribution unless an authorized source provides the split;
- why a specific individual viewer was shown or not shown a post;
- future policy/model stability;
- whether every open-source component and sample parameter exactly matches production at capture time.

Unknown is a valid stored value and a required product state.

---

## 13. Acceptance tests for any later implementation

1. No action can post or engage on X.
2. Unapproved or stale creator sources cannot enter candidates.
3. Proof-required claims remain blocked after content approval.
4. Candidate approval is bound to exact source, copy, media, links, mentions, and thread order.
5. Publication identity and exact copy are immutable; corrections append receipts.
6. Raw owner exports are hashed before normalization.
7. Organic and promoted metrics remain distinct.
8. Public, private, and manually reported metrics retain field-level provenance.
9. Missing analytics remain null.
10. Snapshot count is never presented as distinct-post sample size.
11. Author replies never count as audience replies.
12. Every experiment declares one primary metric before publication.
13. Every conclusion shows cohort, checkpoint, `n`, confounders, and confidence.
14. No heuristic is named or presented as viral probability.
15. A decision must retain `because`, `keep`, `stop`, `test_next`, `confidence`, and resolvable evidence.
16. The next experiment must demonstrably change because of the prior decision.
17. Official disclosures carry capture/recheck dates and production-relevance labels.
18. Deleted, corrected, stale, or relicensed evidence invalidates dependent active claims.
19. Read-only connectors cannot call write endpoints and never expose credentials.
20. No scraping or unofficial API fallback exists.

---

## 14. Research receipts and source notes

Captured 2026-07-22 unless noted.

1. **Current For You architecture and action space** — xAI, `xai-org/x-algorithm`, README and Phoenix README. The repository describes Thunder + Phoenix retrieval, Grok-based transformer ranking, multi-action prediction, weighted scoring, author diversity, and filtering. The May 15, 2026 release notes say the included runnable model is a smaller representative system and production uses larger, continuously trained models.  
   https://github.com/xai-org/x-algorithm  
   https://github.com/xai-org/x-algorithm/blob/main/phoenix/README.md

2. **Current source-code details** — weighted scorer includes favorite, reply, repost, photo expand, click, profile click, video-quality view, share, DM share, copy-link share, dwell, quote, quoted click, dwell time, follow-author, not-interested, block, mute, and report predictions. Author diversity attenuates repeated authors; OON scorer distinguishes out-of-network candidates. Source-code presence is not proof of current production weights.  
   https://github.com/xai-org/x-algorithm/blob/main/home-mixer/scorers/weighted_scorer.rs  
   https://github.com/xai-org/x-algorithm/blob/main/home-mixer/scorers/author_diversity_scorer.rs  
   https://github.com/xai-org/x-algorithm/blob/main/home-mixer/scorers/oon_scorer.rs

3. **Historical recommender context** — older official repository describes shared signals, candidate sources, heavy ranking, mixing, and visibility filtering. Latest observed material update was 2025-09-03, but the xAI repository is newer for present production-shape claims.  
   https://github.com/twitter/the-algorithm

4. **X API metrics** — official docs list public post metrics (reposts, quotes, likes, replies, impressions, bookmarks), non-public URL/profile clicks and engagements, and video playback metrics. Private metrics require user-context auth; non-public/organic/promoted metrics are currently limited to posts created within 30 days. Page metadata showed `dateModified` 2026-06-11 during capture.  
   https://docs.x.com/x-api/fundamentals/metrics

5. **Owner analytics dashboard** — X Business says the Post Activity Dashboard supports impressions, engagements, engagement rate, links, reposts, likes, replies, post-detail metrics, organic/promoted breakdown, and CSV export; exports are UTC/GMT, up to 30 days and 3,000 posts per CSV. Metrics can take up to 36 hours to stabilize. Treat these details as subject to recheck because product availability can change.  
   https://business.x.com/en/help/campaign-measurement-and-analytics/tweet-activity-dashboard

6. **View-count meaning** — X Help says a logged-in person viewing a post counts regardless of surface or follow relationship. This does not establish unique reach or For You-only delivery.  
   https://help.x.com/en/using-x/view-counts

7. **Current Help recommender disclosure** — X Help search-indexed copy says For You includes followed and recommended posts and uses a continuously trained neural network based on interactions such as likes, reposts, and replies. Direct page retrieval was blocked by Cloudflare during this review, so the xAI repository is the stronger directly inspected source and the Help statement is retained as partial first-party corroboration.  
   https://help.x.com/en/resources/recommender-systems/for-you-home-timeline-recommendations

8. **Automation/authenticity rules** — official X Help search results state that automated reposting can create negative experiences and bulk/aggressive/spammy reposting violates X Rules; X authenticity rules prohibit artificial amplification/platform manipulation. Direct Help-page retrieval was blocked by Cloudflare during this review. The product’s own policy is stricter: no automated engagement or publication.  
   https://help.x.com/en/rules-and-policies/x-automation  
   https://help.x.com/en/rules-and-policies/authenticity

### Recertification cadence

- Recommender repositories/docs: monthly during active operation and before presenting algorithm claims as current.
- API metrics/scopes/pricing: before connector design and quarterly thereafter.
- Automation/authenticity/Developer Policy: before any integration and monthly if operational.
- Owner baselines: after each completed experiment block or material account/profile change.

---

## 15. Research decision

**Proceed now with research foundation only.** The next useful artifact is not a posting bot or dashboard; it is an owner-data feasibility packet plus a current evidence ledger. Implementation and publication remain unapproved.
