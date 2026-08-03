# Personal Brand Distribution Engine v2

Date: 2026-07-19
Status: implementation contract
Owner: Vedant Swami

## 1. Correction to the previous model

The previous path was too linear:

```text
Vedant source → ICP → value → post → analytics
```

Vedant is not building a narrow lead-generation account where every post targets one buyer. He is building a personal brand and distribution asset. The system must manage a **portfolio** of content serving different levels of awareness, authority, proof, relationship and conversion.

The correct loop is:

```text
Vedant model
+ live market/reference intelligence
+ profile and funnel strategy
+ accumulated account outcomes
→ exactly three materially different routes
→ champion selection
→ human revision and approval
→ manual LinkedIn publish
→ 24h/48h/72h measurement
→ delivery / resonance / relationship / conversion decision
→ next action
→ stronger Vedant, market and account memory
```

ICP is optional context. It is not the organizing unit for every post.

## 2. Personal-brand portfolio

Every post has one funnel job:

### TOFU — Discovery

Goal: earn attention and make Vedant legible to a broader professional audience.

Suitable jobs:

- surprising belief;
- sharp market observation;
- identity/ambition story;
- contrarian correction;
- broad operator lesson;
- timely interpretation.

Primary outcomes:

- non-follower distribution;
- impressions and members reached;
- profile views;
- follows;
- broad but relevant conversation.

### MOFU — Authority

Goal: prove how Vedant thinks and works.

Suitable jobs:

- artifact-led build breakdown;
- teardown;
- framework;
- research synthesis;
- system map;
- before/after;
- operating decision.

Primary outcomes:

- dwell/consumption proxies;
- saves and sends;
- substantive comments;
- repeat profile visits;
- artifact/repository requests;
- returning audience.

### BOFU — Proof / Relationship / Conversion

Goal: turn accumulated attention and authority into qualified movement without turning the account into a sales feed.

Suitable jobs:

- case/proof artifact;
- concrete result;
- repository release;
- role/application proof;
- collaboration invitation;
- explicit offer or next step.

Primary outcomes:

- qualified follows;
- founder/operator/recruiter conversations;
- repository visits;
- collaboration requests;
- applications or role signals;
- other explicit conversion events.

Owner-directed starting progression (2026-07-20): **W1 80% TOFU / 0% MOFU / 20% BOFU; W2 60% / 25–28% / 12–15%; W3 50% / 30% / 20%; W4 40% / 30% / 30%**. These are editable, daily-adjustable learning hypotheses—not a LinkedIn algorithm fact, calendar quota or forecast.

## 3. Brand pillars

Posts are organized first by funnel job and brand pillar, then optionally by ICP.

Initial editable pillars based on current verified positioning:

1. AI-native operating systems
2. Founder/operator judgment
3. Inspectable builds and evidence
4. Distribution and demand intelligence
5. Career, ambition and entry into high-agency operating environments

Current positioning source: owner-state authority `owner-state-2026-07-23-v1` — `Co-founder & CEO @ Helixar | Product Strategy, System Architecture`. The older `AI-Native Systems Operator` document is superseded historical context, not operational authority.

Do not reduce Vedant to engineer, marketer or designer. The recurring external promise is whole-system synthesis followed by execution.

## 4. Vedant model

The system must learn through explicit evidence rather than one onboarding form.

### Inputs

- broad interview answers;
- raw thoughts and rants;
- stories and scars;
- decision explanations;
- voice samples;
- final edits to generated drafts;
- accept/reject/champion decisions;
- repeated wording deletions and additions;
- explicit banned phrases and unsafe claims;
- profile positioning revisions.

### Dimensions

- worldview and convictions;
- ambition and desired identity;
- recurring antagonists/problems;
- decision style;
- risk and evidence boundaries;
- story inventory;
- language rhythm;
- humor/aggression level;
- vulnerability boundary;
- technical depth;
- audience relationship;
- proof standards;
- topics Vedant refuses to discuss;
- desired calls to action.

The app stores the questions and answers. It reports coverage. It does not claim to have learned Vedant's voice from a small number of answers.

## 5. Reference-to-candidate engine

One supplied reference generates exactly three materially distinct routes from the current adaptive mix. They must not be paraphrases of the original, and the batch must not force one TOFU, one MOFU and one BOFU route.

Default eight strategic transformations:

1. Contrarian mechanism
2. Firsthand story/scar
3. Artifact-led proof
4. Named framework/checklist
5. Teardown/reverse engineering
6. Market shift/prediction
7. Operator decision rule
8. Identity/belief post

Each candidate records:

- source references;
- explicit Vedant sources;
- brand pillar;
- funnel stage;
- optional audience/ICP;
- angle;
- format;
- target outcome;
- system draft;
- source-integrity state;
- champion score and reasons;
- confidence and sample size;
- status: candidate, champion, published, archived.

The system may create structured drafts. Final copy remains human-editable and requires approval.

## 6. Champion selection

The system recommends a champion; Vedant retains final selection.

Champion score is a decision score, not a probability of virality:

```text
20% source integrity
20% Vedant voice/thought coverage
15% market/reference evidence
15% funnel and pillar fit
10% account-history evidence
10% format/signal fit
5% novelty versus recent posts
5% claim/risk clarity
```

Before enough real account history exists, account-history contribution must be marked `insufficient_data`, not invented.

The system must show:

- score;
- reasons;
- missing evidence;
- overlap risk;
- forecast band: exploratory / directional / account-supported;
- sample size.

Only a champion can enter approval/Posted lifecycle. Other candidates remain available for future iterations; they are not silently deleted.

## 7. Post-outcome decision engine

At 24h and again at 48–72h:

- low delivery + low resonance → change hook/topic/format; do not conclude the core idea is wrong;
- low delivery + high resonance → repackage the same value for stronger retrieval/attention;
- high delivery + low resonance → narrow the promise or strengthen the body/proof;
- high delivery + high resonance + weak relationship movement → add profile/identity continuity or a stronger next step;
- strong qualified movement → scale an adjacent angle, not a duplicate;
- high reach + wrong audience → treat as distribution success and strategic failure;
- sample below threshold → wait or mark inconclusive.

The website must always output one explicit next action.

## 8. Profile and analytics truth

Public profile URL: `https://www.linkedin.com/in/vedantswami/`

Unauthenticated inspection on 2026-07-19 reached LinkedIn's auth wall. Search indexing showed:

- indexed headline/company association: Helixar;
- About snippet beginning: `I'm 19. I started Helixar because...`;
- NIT Karnataka;
- location: Surathkal;
- 500+ connections.

No reliable public follower total was available. The system must not pretend a public URL can always produce owner follower/analytics data.

The current owner authority confirms Helixar as active company context. Profile positioning should be reviewed as a conversion surface, with explicit current and proposed headline/About/Experience fields. Do not automatically edit LinkedIn.

## 9. Analytics acquisition hierarchy

### Tier 1 — official LinkedIn APIs

Preferred automation path after application approval and member OAuth:

- `r_member_postAnalytics`:
  - IMPRESSION
  - MEMBERS_REACHED
  - RESHARE
  - REACTION
  - COMMENT
  - POST_SAVE
  - POST_SEND
  - LINK_CLICKS
  - PREMIUM_CTA_CLICKS
  - FOLLOWER_GAINED_FROM_CONTENT
  - PROFILE_VIEW_FROM_CONTENT
- `r_member_profileAnalytics`:
  - lifetime follower count;
  - daily follower counts;
  - profile viewers/search appearances where supported.

The app must preserve the local-post → LinkedIn `ugcPost`/`share` URN mapping.

Community Management is approval-gated. A LinkedIn developer app and access application are required. OAuth credentials stay server-side and never enter workspace JSON, Dystopia or browser localStorage.

### Tier 2 — official Creator Analytics XLSX

All LinkedIn members can view creator analytics. LinkedIn Help documents XLSX export for:

- combined post analytics;
- audience analytics;
- follower growth and follower demographics.

The website should accept XLSX/CSV imports with provenance, import receipt, deduplication and correction behavior. Imported owner analytics are valid account evidence; they are not “manual fabrication.”

### Tier 3 — canonical post registry workbook

The user-maintained workbook records:

- local post ID;
- public post URL;
- LinkedIn URN when known;
- title;
- published timestamp;
- funnel stage;
- brand pillar;
- optional audience/ICP;
- champion batch;
- source/reference URLs;
- notes.

A public post URL is an identifier, not an analytics API. Owner-only impressions, members reached, saves, sends, profile views and follows are not reliably visible by polling the public URL.

### Prohibited / rejected

- scraping LinkedIn pages;
- session-cookie or private-endpoint unofficial APIs;
- browser extensions that scrape, automate or modify LinkedIn;
- automated comments/reactions/DMs/connections;
- account-risking “stealth” tools;
- fabricating owner-only metrics from public reactions.

An extension is acceptable only if it exports data the user can already lawfully access, does not scrape/automate/modify LinkedIn, and its permissions/data handling have been reviewed. Until then, it is an untrusted source requiring import review.

## 10. Daily market intelligence

The daily research loop can use:

- LinkedIn Engineering/Help/official docs;
- user-supplied market posts and extension exports;
- accessible public/indexed posts without bypassing auth walls;
- reputable creator/marketing studies;
- industry blogs, research, product launches, GitHub, HN and other public sources;
- Vedant's existing Dystopia projects and artifacts.

It must not claim to “scroll LinkedIn every day” if no authenticated compliant source exists. Skipped/gated sources must be visible.

Each daily packet contains:

- movement/thesis;
- evidence sources;
- why now;
- affected audiences;
- personal-brand relevance;
- candidate content wedges;
- recommended funnel stage;
- confidence;
- source/access status;
- expiry/review date.

## 11. Website acceptance contract

The current nine-route design remains. Add the following without replacing the established design system:

### Command Center

- personal-brand portfolio counts and 50/35/15 prior;
- candidate batches awaiting champion;
- champion awaiting publish/measurement;
- next-action engine;
- source/access health.

### Content Studio

- funnel stage;
- brand pillar;
- optional ICP;
- candidate-batch comparison;
- generate exactly three materially different candidate briefs from one reference + explicit Vedant source;
- system-recommended champion with reasons;
- human Select champion action;
- only champion can approve/publish.

### Resource Graph

- one reference can start a candidate batch;
- source wording remains copy-prohibited;
- reference mechanism and market signal remain reusable.

### Experiments

- experiment can test a candidate batch/champion;
- comparison records candidate angle and champion choice;
- outcome produces next action.

### Audience & ICP

- rename the operating emphasis to Personal Brand & Audience;
- add editable brand pillars and funnel strategy;
- ICP remains available but optional;
- add profile conversion surface with public URL, indexed observations, proposed headline/About/Experience and verification state.

### Vedant Brain

- add an interview queue with broad questions and saved answers;
- show coverage by dimension;
- answers become explicit source records;
- edits/feedback remain versioned rather than silently overwritten.

### Settings & Data / Performance

- add XLSX/CSV import for creator analytics and post registry;
- show official scope/access status separately for post and profile analytics;
- import receipts and errors;
- no unofficial/private endpoint fallback.

### Dystopia

Export schema version 4 with restricted owner analytics and comment text excluded from the general graph, plus:

- brand pillars;
- funnel strategy;
- profile surface;
- interview questions/answers;
- candidate batches and champion decisions;
- analytics import receipts;
- post registry mapping;
- next-action decisions;
- existing sources, posts, experiments and measurements.

## 12. Initial interview queue

The website should seed the complete questionnaire and show answers as missing until Vedant responds. Final delivery must also present the questions directly.
