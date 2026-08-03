# Vedant Personal-Brand Distribution Engine

**Date:** 2026-07-19  
**Status:** implementation contract  
**Repository:** `/Users/vedantswami/Documents/Linkedin-ved`

## Product correction

The system is not a linear form that asks Vedant to manually describe himself, select one ICP, and write a post.

It is a personal-brand distribution engine:

```text
account identity + explicit Vedant model + live reference market + research
→ funnel/pillar portfolio
→ exactly three materially distinct routes
→ inspectable champion selection
→ Vedant correction and approval
→ manual publish
→ 24h/48h owner analytics
→ next-action decision
→ retained voice, market and account learning
```

## What a LinkedIn profile URL can and cannot do

`https://www.linkedin.com/in/vedantswami/` is the canonical account identifier.

It can seed:

- profile identity and canonical URL;
- the target of an OAuth connection;
- provenance for profile exports;
- profile-conversion audit records;
- post-to-account attribution.

It does **not** by itself authorize or reliably expose:

- owner-only impressions;
- profile views, search appearances or follower history;
- saves, sends, post-attributed followers or post-attributed profile views;
- an unrestricted archive of profile posts;
- a stable public follower count from an unauthenticated environment.

The unauthenticated browser used on 2026-07-19 received LinkedIn's auth wall. Search-index evidence exposed only partial profile snippets. Unknown values must stay `null`.

## Analytics access hierarchy

### 1. Official APIs — long-term automatic path

Microsoft Learn documents the following current member analytics surfaces:

- `memberCreatorPostAnalytics` with `r_member_postAnalytics`
  - `IMPRESSION`
  - `MEMBERS_REACHED`
  - `RESHARE`
  - `REACTION`
  - `COMMENT`
  - `POST_SAVE`
  - `POST_SEND`
  - `LINK_CLICKS`
  - `PREMIUM_CTA_CLICKS`
  - `FOLLOWER_GAINED_FROM_CONTENT`
  - `PROFILE_VIEW_FROM_CONTENT`
- `memberFollowersCount` with `r_member_profileAnalytics`
  - lifetime follower count;
  - daily time-bound follower counts.

These scopes are access-controlled. The application must obtain LinkedIn Community Management approval and complete member OAuth. Credentials remain server-side.

### 2. LinkedIn Creator Analytics XLSX — immediate owner-authorized path

LinkedIn Help states that all members have creator analytics and may export both combined-post analytics and audience analytics to `.XLSX`.

The website must support an atomic XLSX/CSV import with:

- source file hash/receipt;
- import timestamp;
- sheet and row provenance;
- column mapping preview;
- explicit unknowns;
- deterministic deduplication;
- no replacement of newer official snapshots by older workbook rows.

### 3. Canonical workbook registry

A workbook may register posts and their owner-authorized checkpoints. A public URL alone is not an analytics source.

Canonical columns:

```text
post_url
linkedin_post_urn
local_post_id
title
published_at
checkpoint
captured_at
impressions
members_reached
reactions
comments
reposts
saves
sends
link_clicks
profile_views_from_content
followers_gained_from_content
funnel_stage
brand_pillar
reference_url
source
```

At minimum `post_url`, `captured_at`, and one measured metric must exist for an analytics row. Unknown metrics remain blank/`null`.

### 4. Prohibited fallback

Do not use:

- private LinkedIn endpoints through session cookies;
- residential-proxy or unofficial LinkedIn APIs;
- extensions that scrape, automate, or modify LinkedIn;
- automated feed scrolling;
- automated engagement, comments, DMs, connections or posting;
- public-page polling presented as owner analytics.

A user may deliberately copy a post URL/text or export owner analytics and import it. The system may analyze supplied material.

## Personal-brand portfolio

ICP is one optional audience constraint. It is not the definition of the brand.

Every candidate belongs to:

- one **brand pillar**;
- one **funnel stage**;
- one **distribution goal**;
- one **value delivered**;
- zero or one ICP focus;
- one **content archetype**;
- one market/reference source;
- at least one explicit Vedant source before approval.

### Funnel stages

| Stage | Job | Typical assets | Primary account signal |
|---|---|---|---|
| TOFU | Earn broad professional attention and identity recognition | beliefs, sharp observations, stories, market shifts | reach, member reach, profile views |
| MOFU | Demonstrate mechanisms and earn trust | teardowns, frameworks, artifacts, build logs | saves, sends, substantive comments |
| BOFU | Convert trust into a qualified action | proof, case evidence, offers, role/value artifacts | post-attributed followers, profile views, qualified conversations |

Owner-directed starting progression (2026-07-20): **W1 80% TOFU / 0% MOFU / 20% BOFU; W2 60% / 25–28% / 12–15%; W3 50% / 30% / 20%; W4 40% / 30% / 30%**. These are daily-adjustable learning hypotheses—not a LinkedIn fact, calendar quota or forecast. Start by building desire/audience; shift weight back to TOFU whenever audience/trust is not actually building.

### Initial brand pillars

1. AI-native systems and agent operations.
2. Founder/operator decisions, scars and corrections.
3. Inspectable builds, repositories and proof of work.
4. Distribution, demand and marketing intelligence.
5. Ambition, career positioning and entering elite operator orbits.

These are editable hypotheses pending Vedant's interview answers.

## Candidate generation

A candidate batch starts from:

- one market/reference record;
- one or more explicit Vedant records or interview answers;
- one brand pillar;
- a funnel mix;
- a promised value;
- optional ICP;
- desired candidate count from 5 to 10.

Candidates must vary in strategic mechanism, not merely wording. The available archetypes are:

1. Contrarian mechanism correction.
2. First-person scar/story.
3. Artifact-first proof.
4. Framework/checklist.
5. Market teardown or reverse engineering.
6. Prediction/market shift.
7. Operator decision rule.
8. Identity/belief statement.
9. Before/after transformation.
10. Evidence-backed invitation or offer.

Generated copy is a draft. It must preserve source lineage and may not invent Vedant's experience.

## Champion selection

The system computes a **champion readiness score**, not a viral probability.

```text
source integrity        20
Vedant voice coverage   15
market evidence         15
funnel/pillar fit       15
value clarity           10
novelty from reference  10
format/proof fit        10
risk/claim clarity       5
                       ---
                       100
```

The interface must display every component, missing evidence, confidence, and sample size. Vedant selects the champion. Only the champion may move to approval; non-champions remain retained challengers or are archived.

## Post-result decision engine

At the 24h/48h checkpoint, compare the post against Vedant's own recent normalized baseline by funnel stage and format. Never use universal benchmark claims as a hard verdict.

| Delivery | Resonance | Qualified movement | Next action |
|---|---|---|---|
| Low | Low | Low | Kill the mechanism; generate a materially different batch |
| High | Low | Low | Keep topic, replace value/voice/structure |
| Low | High | Medium/high | Repackage hook/format; preserve underlying value |
| High | High | Low | Keep mechanism, change audience bridge/profile conversion surface |
| High | High | High | Scale to adjacent angle and preserve as validated account pattern |
| Unknown | Unknown | Unknown | Do not conclude; repair analytics path |

Every verdict must state:

- checkpoint and provenance;
- comparison cohort;
- sample size;
- observed deltas;
- confounders;
- next action;
- what remains unknown.

## Vedant model

The system must learn from explicit answers, corrections, approved edits and rejected drafts. It may not infer private traits or fabricate stories.

Interview dimensions:

- worldview and contrarian beliefs;
- operator judgment;
- lived stories and scars;
- ambition and desired doors;
- technical and commercial competence;
- language, rhythm and emotional range;
- boundaries and phrases to avoid;
- brand pillars and recurring themes;
- audience and relationship goals;
- funnel assets and desired conversions.

The website should show an interview queue, ask at most three high-value questions at a time, retain every answer as explicit source material, and display coverage by dimension. Corrections to generated posts become voice evidence.

## Market radar

The daily system may research:

- LinkedIn Engineering and Help;
- accessible public web results and creator posts supplied by Vedant;
- creator analytics exports;
- user-supplied reference URLs/text/media;
- industry research, product launches, repositories and blogs;
- previous account-specific post results.

It must not bypass authwalls or automate a logged-in LinkedIn feed. A third-party extension may only be used if its behavior and terms are reviewed and it does not scrape or automate LinkedIn. Default: do not install.

Each radar item records source, captured time, evidence tier, observed mechanism, novelty, brand-pillar fit, suggested funnel use, expiry/review date and rights/provenance.

## Profile conversion surface

The profile is part of the funnel. The system should track an editable audit for:

- canonical profile URL;
- headline;
- About section;
- Experience descriptions;
- Featured assets;
- call to action;
- proof density;
- consistency with current positioning.

Current indexed evidence on 2026-07-19 is partial. Owner-state authority `owner-state-2026-07-23-v1` confirms **Co-founder & CEO @ Helixar | Product Strategy, System Architecture**. The UI must distinguish partial indexed evidence from owner-corrected authority without pretending the full current profile was read.

## Runtime boundaries

### System-owned

- research and reference analysis;
- portfolio-gap detection;
- candidate batch creation;
- readiness scoring;
- source and claim gates;
- analytics import/sync;
- normalized comparisons;
- next-action recommendations;
- Dystopia/Hermes receipts.

### Vedant-owned

- authentic answers and stories;
- corrections to meaning and voice;
- final champion decision;
- final copy/media approval;
- manual publish confirmation;
- OAuth and export authorization;
- private conversion/context notes.

## Required implementation

1. Schema v6 with lossless v5 migration.
2. Profile/account configuration and capability state.
3. Brand pillars and editable TOFU/MOFU/BOFU portfolio targets.
4. Candidate batches with exactly three distinct routes and one human-selected champion.
5. Inspectable champion scoring and human champion selection.
6. Approval gate for non-champions and source-incomplete drafts.
7. 24h/48h next-action engine.
8. Vedant interview queue and coverage view.
9. CSV/XLSX workbook import with receipts and dedupe.
10. Performance breakdowns by funnel, pillar and archetype.
11. Dystopia graph schema v3 with profile, interview, batch, champion and import receipts.
12. Updated tests, E2E, docs and build receipt.
