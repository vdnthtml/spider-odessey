---
tags: [project/linkedin, personal-brand, experiments, audience-growth, active]
created: 2026-07-18
updated: 2026-07-19
status: active
---
# LinkedIn 1M Impression Sprint — Control Center

## Objective

Run a 30-day, evidence-led LinkedIn growth sprint targeting:

- at least **1,000,000 post impressions**;
- at least **10,000 total followers**;
- a strategically correct audience, not only raw reach.

Broader owner target: **100,000 combined followers across Instagram, LinkedIn, TikTok and YouTube**. That is not the 30-day LinkedIn sprint denominator and must be tracked separately.

Seed period: 2026-07-18 through 2026-08-17. Dates, baseline followers and targets remain editable in the internal UI.

This sprint is Vedant's active personal proof and distribution program and the first current product/proof layer in the reforming Helixar path. The intended sequence is LinkedIn → X → Instagram → internal agent fleet → bounded company deployments. It may support the broader [[02_Projects/Eric Siu Orbit Mission/00 Eric Siu Orbit Mission - Control Center|Eric Siu Orbit Mission]], but that program is not a settled identity. Govern current positioning and company claims through [[09 Vedant Public Identity and Helixar Reconciliation - 2026-07-19]].

## Implementation root

`/Users/vedantswami/Documents/Linkedin-ved`

The repository was empty at intake except for `.git`. Vedant asked to keep implementation files there for now and said moving it into Projects can happen later.

Primary artifacts:

- Research and operating system: `/Users/vedantswami/Documents/Linkedin-ved/docs/LINKEDIN_ALGORITHM_RESEARCH_AND_30_DAY_OS.md`
- Codex build prompt: `/Users/vedantswami/Documents/Linkedin-ved/CODEX_BUILD_PROMPT.md`
- App/build receipt: `/Users/vedantswami/Documents/Linkedin-ved/docs/BUILD_RECEIPT.md`
- Complete current website and behavior map: [[01 Vedant OS Website - Current Product and Behavior Map|Vedant OS Website — Current Product and Behavior Map]]
- 2026 Feed Reward Map, content segmentation and external-source architecture: [[05 LinkedIn 2026 Feed Reward Map Content Segmentation and External Source Architecture]]
- Machine-readable source registry: `05_Data/LinkedIn 1M Sprint/external-source-registry.json`
- Historical easy architecture/gap map: [[06 Vedant OS Current Architecture and Missing Points - Easy Map]]
- Current live existence, endpoint, integration, change and compute audit: [[11 LinkedIn OS Existence Data Endpoints and Change Consequence Audit - 2026-07-20]]
- Voice-note intake bank: [[07 Vedant 44 Voice Questions - Answer Sheet]]
- Structured owner voice source: [[08 Vedant Voice Source Packet - Ambition Identity Bank - 2026-07-19]]
- Identity/company reconciliation: [[09 Vedant Public Identity and Helixar Reconciliation - 2026-07-19]]
- Proof-to-product roadmap: [[10 Helixar Proof-to-Product Compounding Roadmap - 2026-07-19]]
- Current integration/endpoints/change audit: [[11 LinkedIn OS Existence Data Endpoints and Change Consequence Audit - 2026-07-20]]
- Canonical V1 freeze: [[12 LinkedIn OS V1 Learning Loop Freeze - 2026-07-20]]
- Current adaptive cadence, funnel and format directive: [[13 LinkedIn Adaptive Demand-Learning Policy - 2026-07-20]]
- Manual V1 workbook: `06_Artifacts/LinkedIn 1M Sprint/LinkedIn V1 Manual Learning Loop.xlsx`
- Extension/native CSV inbox: [[06_Artifacts/LinkedIn 1M Sprint/CSV Inbox/README]]
- Machine-readable owner packet: `05_Data/LinkedIn 1M Sprint/vedant-voice-source-packet-2026-07-19.json`
- Verified owner-packet website handoff: [[04_Logs/Runs/LinkedIn 44 Answer Website Handoff - 2026-07-20]]

### Verified implementation receipt — 2026-07-18

- React + TypeScript + Vite local-first prototype built across all nine required screens.
- Versioned localStorage workspace, deterministic DEMO labels, JSON backup/restore, atomic CSV import/export, and gated official-API interface implemented.
- Historical v1 supported manual cumulative snapshots; the current product removed manual performance editing and accepts live updates only through approved read-only analytics. Retained checkpoints still deduplicate to the latest snapshot per post.
- Independent verification: **31/31 Vitest tests**, production build, and **1/1 Chromium Playwright flow** passed.
- Browser inspection covered Command Center, Experiments, Content Studio, Performance, Settings & Data, responsive navigation, persistence, and zero JavaScript/console errors.
- npm package-lock generated offline; 290 packages audited with 0 vulnerabilities.
- Local run: `cd /Users/vedantswami/Documents/Linkedin-ved && npm run dev`

### Resource Graph product correction — 2026-07-19

- Replaced the large manual Working Content editor with compact provenance-locked reference intake.
- Intake now uses human-supplied URL, author, original post text, date, format and optional media. The former server-side LinkedIn HTML/OpenGraph/JSON-LD fetch path was removed to enforce the no-scraping boundary.
- Locked supplied source facts and performance; analytics are never user-editable.
- Added unique `people reached` alongside impressions, reactions, comments, reposts, saves and video views.
- Rebuilt resource cards in LinkedIn reading order and added attention, resonance, reusable-value and downstream-value lenses.
- Aligned website-to-vault sync with the Dystopia taxonomy across `02_Projects`, `05_Data` and `06_Artifacts`.
- Verification: **37/37 tests**, production build, and full Chromium desktop/mobile flow passed.
- Durable run receipt: [[04_Logs/Runs/LinkedIn Resource Graph Product Simplification - 2026-07-19|LinkedIn Resource Graph Product Simplification — 2026-07-19]].

### Posted + automatic tracking correction — 2026-07-19

- Content Studio now limits editing to draft/final post text and images.
- One **Posted** action records publication, advances the experiment to measurement and schedules daily tracking.
- Performance entry/edit controls were removed; headline analytics prefer the latest official profile snapshot.
- A local server adapter now checks the LinkedIn access gate and syncs approved member post analytics once every 24 hours without exposing the token to the browser.
- The product explicitly waits when Community Management approval is absent. It does not scrape or pretend demo data is a live connection.
- Exact per-post analytics after a manual LinkedIn publish remain gated on an official post-URN mapping; the user is not asked to type technical identifiers.
- Verification: **37/37 tests**, production build, and full Chromium desktop/mobile flow passed.

### Desktop Content OS redesign — 2026-07-19

- Reframed the app around one operating rule: the system prepares and measures; Vedant changes only persona, audience, narrative, final words, images, approval and **Posted**.
- Rebuilt Command Center as a post tracker with lifecycle steps, publishing cadence, a post ledger and timestamped activity log.
- Rebuilt Schedule as a 30-day publishing map with strategy windows instead of a generic work calendar.
- Added a Dystopia/Obsidian lineage canvas from references through derived patterns to generated and published posts.
- Removed manual audience-observation entry; Performance and response signals are read-only system state.
- Added three original preview post visuals and a version 4 local-state migration for older placeholder sessions.
- Verification: **37/37 tests**, production build, **1/1** Chromium end-to-end flow and managed-browser visual QA across desktop, laptop, compact and small-screen sizes.
- Local instance: `http://127.0.0.1:5188/`.
- Durable receipt: [[04_Logs/Runs/LinkedIn Content OS Desktop Redesign - 2026-07-19|LinkedIn Content OS Desktop Redesign — 2026-07-19]].

## Algorithm conclusion

> [!important] 360Brew claim boundary
> Do not state as fact that LinkedIn’s current Feed is powered by 360Brew. The 360Brew arXiv record describes a 150B-parameter pre-production research model across 30+ tasks and was removed over license-authority issues. LinkedIn’s official 2026-03-12 Feed rollout instead discloses a fine-tuned-LLM dual-encoder retrieval layer plus a transformer-based Generative Recommender; that article does not name 360Brew.

Evidence-safe model:

```text
policy / spam eligibility
→ semantic LLM retrieval using member, author, post, recency, affinity and popularity context
→ sequential transformer ranking across 1,000+ historical interactions
→ predicted passive and active behavior: skip, click, long dwell, like, comment, share
→ near-real-time prompt/embedding/popularity refresh
```

No official source publishes exact signal weights, universal first-hour thresholds, fixed save-to-like multipliers or a universal format winner.

## Operating loop

```text
algorithm evidence
+ working content supplied by Vedant
+ explicit Vedant source material/thinking
+ editable ICP and value map
→ research packet
→ experiment and content draft
→ human edit/approve
→ manual publish
→ click Posted once
→ daily official profile snapshot when approved + post-level measurement only when officially mapped
→ algorithm reaction + audience reaction + ICP-quality reaction
→ scale / iterate / hold / kill
→ next experiment
```

## 30-day phases

1. **Wide Map — Days 1–3:** baseline, import working examples, test multiple formats.
2. **Segment — Days 4–9:** define ICP/problem/value experiment cells.
3. **Niche — Days 10–18:** direct-reference proof and deep specialist content.
4. **Piece Together — Days 19–25:** compare patterns, forecast, allocate toward winners.
5. **Wide Conquest — Days 26–30:** connect validated niche proof to wider professional movement and define the next territory.

## Measurement model

### Goal math

- Required original pace: **33,333 impressions/day**.
- 30 posts: **33,333 impressions/post**.
- 45 posts: **22,222 impressions/post**.
- 60 posts: **16,667 impressions/post**.
- The follower requirement depends on Vedant’s real starting baseline, which must not be invented.

### Algorithm reaction

- 1h/6h/24h/72h/7d impression snapshots;
- members reached;
- impression velocity and tail ratio;
- non-follower reach when available;
- reach outside the current network;
- delivery decay or re-acceleration.

### Audience reaction

- reactions, comments, substantive comments and reposts;
- saves and sends;
- profile views and followers gained from content;
- link clicks;
- video plays/viewers/watch time;
- classified reaction quality.

### Audience correctness

- ICP role/function, seniority, industry, company size and target-account fit from aggregate analytics or public interaction evidence;
- target-person conversations, follows, DMs, repository visits, recruiter/application signals and collaboration requests;
- unknown data must remain unknown.

## Format priors

Third-party studies make native documents and multi-image/image-led content the strongest initial test priors. Native video, text-only, long-form/newsletter and controlled link tests remain valid arms. Most benchmark studies cover company pages, so Vedant’s personal-profile data must decide the actual winner.

## Data acquisition decision

Immediate:

- one Posted action after manual publishing;
- JSON backup/restore;
- automatic once-daily analytics when the approved connector is active.

Implemented but access-gated:

- LinkedIn’s official member analytics API documents profile/post metrics through `r_member_postAnalytics` in the vetted Community Management program.
- The local server adapter keeps credentials out of the frontend. It must not claim a connection until approved access is actually configured.

Prohibited:

- scraping;
- DOM extraction/browser extensions;
- engagement automation;
- automatic comments/reactions/DMs/connections;
- fake engagement or algorithm manipulation.

## Internal UI requirements

The local control room must contain:

- 30-day Command Center and countdown;
- ordered algorithm → Vedant source → evidence → ICP/value → ship → learn path with one best next action;
- Working Content library with image references and visible metrics;
- Experiments pipeline;
- Content Studio with editable final copy, images, explicit source ledger, promised value, locked system draft/claims, per-post distribution/measurement contract, approval and Posted lifecycle;
- editable Schedule independent of Hermes;
- Performance analysis separated into algorithm/audience/ICP views;
- Audience & ICP editor;
- Knowledge / Vedant Brain sourced only from explicit input;
- Settings & Data with JSON recovery and official-API-gated connection status.

The app does not auto-publish. **Posted** is a local confirmation after the user has published on LinkedIn.

## Primary evidence

- [LinkedIn Engineering — Engineering the next generation of LinkedIn’s Feed](https://www.linkedin.com/blog/engineering/feed/engineering-the-next-generation-of-linkedins-feed)
- [360Brew arXiv record](https://arxiv.org/abs/2501.16450)
- [LinkedIn Help — View post analytics](https://www.linkedin.com/help/linkedin/answer/a525196/view-post-analytics-for-your-content)
- [LinkedIn Help — Prohibited software and extensions](https://www.linkedin.com/help/linkedin/answer/a1341387/prohibited-software-and-extensions)
- [Microsoft Learn — Member Post Statistics](https://learn.microsoft.com/en-us/linkedin/marketing/community-management/members/post-statistics?view=li-lms-2026-06)
- [Microsoft Learn — Member Follower Statistics](https://learn.microsoft.com/en-us/linkedin/marketing/community-management/members/follower-statistics?view=li-lms-2026-06)
- [Microsoft Learn — Member Video Statistics](https://learn.microsoft.com/en-us/linkedin/marketing/community-management/members/video-statistics?view=li-lms-2026-06)
- [Sprout Social — LinkedIn Algorithm 2026](https://sproutsocial.com/insights/linkedin-algorithm/)
- [Buffer — Posting-frequency study, 2M+ posts](https://buffer.com/resources/how-often-to-post-on-linkedin/)
- [Metricool — 577,180-post 2025 study](https://metricool.com/linkedin-trends-study-2025/)
- [Socialinsider — LinkedIn Organic Benchmarks 2026](https://www.socialinsider.io/social-media-benchmarks/linkedin)

## Current status

- [x] Existing repository inspected.
- [x] Current Feed architecture researched from official and benchmark sources.
- [x] 360Brew fact boundary recorded.
- [x] Thirty-day operating and measurement system specified.
- [x] Complete Codex build prompt written.
- [x] Codex build executed and independently verified.
- [x] Algorithm research, explicit Vedant sources, external evidence, audience/value, post lifecycle, analytics learning and Dystopia export connected into one executable website path.
- [x] Canonical Posted identity, exact idempotent account checkpoints, reviewed reaction outcomes and Measure Today queue implemented.
- [x] Candidate decision budget reduced to exactly three routes and source governance made executable for the active allowlist.
- [ ] Vedant follower baseline entered.
- [x] Vedant's 44 answers converted into privacy-tagged, proof-linked human and machine-readable source packets and connected to the website as 44 visible, stable, unapproved-by-default Sources; the separate in-app interview remains separate because the answered bank differs.
- [ ] First real working-content examples logged from human-supplied source facts.
- [ ] First real experiment approved and published manually.
- [ ] First 1h/6h/24h/72h/7d measurement cycle completed.
- [ ] One final studio asset rendered, QA-checked and attached from a real proof artifact.

## Connection intelligence correction — 2026-07-19

The control room now treats the canvas as an operating graph rather than a visual summary:

- references → strategic common points → posts → latest results → Dystopia memory;
- node selection and lineage highlighting;
- decision inspector with evidence, measured value and next move;
- one-click creation of a new source-linked draft from a connection;
- connection-first Content Studio composer;
- 84-day GitHub-style publishing contribution graph;
- version-5 local state and richer deterministic preview data.

The previous canvas claim was too generous because generic tags could outrank useful ideas and connection lines did not yet drive post creation. Receipt: [[04_Logs/Runs/LinkedIn Connection Intelligence Correction - 2026-07-19|LinkedIn Connection Intelligence Correction — 2026-07-19]].

## Source-to-value connection — 2026-07-19

The current website now enforces:

```text
verified feed model
→ explicit Vedant source
→ external or verified first-party evidence
→ persona + ICP + promised value
→ format/signal hypothesis
→ human edit and approval
→ manual publish + Posted
→ approved read-only analytics
→ delivery / resonance / ICP decision
→ next experiment + Dystopia receipt
```

Command Center exposes the six ordered stages and one best next action. Content Studio exposes a manageable source ledger and read-only distribution/measurement contract. Performance reports account-specific delivery, useful resonance and ICP movement separately with sample-size and non-causality warnings. REAL posts cannot be approved from DEMO sources. Profile-level sync can update sprint totals but cannot mark every post Measured; that requires an approved post-level `Measurement` mapping.

Final verification: **50/50 Vitest tests**, TypeScript/Vite production build with **1,736 modules**, **1/1 Chromium E2E**, all nine mobile routes, zero document overflow and zero JavaScript errors.

Receipt: [[04_Logs/Runs/LinkedIn Source-to-Value Connection - 2026-07-19|LinkedIn Source-to-Value Connection — 2026-07-19]].

## Personal Brand Distribution Engine v2 — 2026-07-19

Vedant corrected the product premise: the personal brand cannot be modeled as a sequence of posts defined by one ICP. The system must own research, portfolio design, candidate creation, measurement interpretation and next-action selection while Vedant supplies explicit thought/proof, final edits, champion choice and manual publishing.

Shipped:

- profile URL and partial-evidence conversion audit;
- editable profile repositioning from obsolete Helixar framing toward AI-Native Systems Operator;
- editable brand pillars and 50/35/15 TOFU/MOFU/BOFU operating prior;
- 44-question Vedant interview saved as explicit source memory;
- one reference + explicit Vedant source → exactly three materially distinct routes;
- one human-selected champion; challengers cannot be approved;
- XLSX/CSV post-registry and owner-analytics import with receipts;
- delivery/resonance/qualified-movement next-action rules;
- v5 → v6 migration preserving custom records;
- Dystopia schema-v3 export;
- daily non-scraping market radar job `068eb6ea9568` at 07:30 Asia/Kolkata.

Verification: **59/59 Vitest tests**, **11/11 files**, TypeScript/Vite build (**1,782 modules**), **2/2 Chromium E2E flows**, browser QA of Candidate Batch, Vedant Brain, Personal Brand & Audience and Settings/Data, and **0 production dependency vulnerabilities**.

Operating notes:

- [[02 Personal Brand Distribution Engine - Operating Model|Personal Brand Distribution Engine — Operating Model]]
- [[03 LinkedIn Analytics and Access Decision|LinkedIn Analytics and Access Decision]]
- [[04 Vedant Voice and Thinking Interview|Vedant Voice and Thinking Interview]]
- [[04_Logs/Runs/LinkedIn Personal Brand Distribution Engine v2 - 2026-07-19|LinkedIn Personal Brand Distribution Engine v2 — 2026-07-19]]

## Local production-loop hardening — 2026-07-19

The tomorrow-ready local scope is now intentionally narrow:

```text
approved Vedant source + proof
→ 3 routes
→ human champion/final
→ studio proof contract
→ Posted URL/time/optional URN
→ exact owner checkpoint
→ reviewed comments/outcomes
→ one next decision
```

The implementation adds canonical/idempotent snapshot imports, due-post API wiring, a Measure Today queue, reviewed qualitative outcomes, a proof-bounded Asset Director, hardened Radar validation, an executable five-source automated allowlist, Dystopia graph redaction and an analytics-redacted default JSON export.

Verified: **99/99 tests**, source registry **5 active / 13 gated / 18 registered**, **1,785-module** TypeScript/Vite build, **3/3 Chromium** lifecycle flows, `git diff --check` and **0 production dependency vulnerabilities**.

Still truthful gaps: real 44-answer packets, real Creator XLSX fixture, final image/PDF/MP4 rendering, a general Hermes return importer, encrypted restricted storage and approved LinkedIn scopes/URNs.

Receipt: [[04_Logs/Runs/LinkedIn Local Production Loop Hardening - 2026-07-19|LinkedIn Local Production Loop Hardening — 2026-07-19]].

## Related

- [[000_HOME]]
- [[01 Vedant OS Website - Current Product and Behavior Map|Vedant OS Website — Current Product and Behavior Map]]
- [[05_Data/Current State/Dystopia Current Snapshot|Dystopia Current Snapshot]]
- [[02_Projects/Eric Siu Orbit Mission/00 Eric Siu Orbit Mission - Control Center|Eric Siu Orbit Mission]]
- [[02_Projects/Eric Siu Orbit Mission/01 Vedant Positioning - AI-Native Systems Operator|Vedant Positioning — AI-Native Systems Operator]]
- [[Daily Log - 2026-07-18]]
- [[Daily Log - 2026-07-19]]
- [[04_Logs/Runs/LinkedIn Source-to-Value Connection - 2026-07-19|LinkedIn Source-to-Value Connection — 2026-07-19]]

#project/linkedin #personal-brand #experiments #audience-growth
