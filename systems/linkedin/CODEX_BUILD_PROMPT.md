# Codex Build Prompt — LinkedIn 1M Sprint Internal Control Room

You are working in this repository:

`/Users/vedantswami/Documents/Linkedin-ved`

The repository is intentionally empty except for Git metadata and the research/specification in:

`docs/LINKEDIN_ALGORITHM_RESEARCH_AND_30_DAY_OS.md`

Read that document completely before coding.

## Mission

Build and verify a working internal-only frontend prototype called **LinkedIn 1M Sprint**. It is a local control room for a 30-day attempt to reach at least 1,000,000 LinkedIn impressions and at least 10,000 total followers while monitoring whether the audience is strategically correct.

The product loop is:

```text
understand algorithm evidence
→ ingest working-content examples
→ ingest Vedant's explicit thinking/source material
→ create controlled experiments
→ human edit and approve
→ manually publish outside this app
→ capture analytics
→ separate algorithm, audience, and ICP reactions
→ learn and create the next experiment
```

This is not a posting bot. It is not a scraper. It is not an autonomous persona simulator.

## Hard boundaries

- No LinkedIn scraping or DOM extraction.
- No browser extension.
- No auto-posting, auto-commenting, reactions, DMs, connection automation, or engagement automation.
- No LinkedIn credentials, client secrets, tokens, or secrets in frontend code or localStorage.
- Do not claim official LinkedIn API access exists.
- Do not show generated demo data as live. Every seed record must be visibly labeled `DEMO`.
- No backend for v0.
- Local-first persistence only.
- Do not move the repository; the user said that can happen later.
- Do not copy wording from reference posts. Store references and patterns only.
- Do not generate or assume Vedant's thoughts. Draft generation is represented as a workflow/data surface; all source thinking is user-entered.

## Engineering approach: strict TDD

Use test-driven development for logic and core interactions.

1. Scaffold the test runner first.
2. Write failing tests for the state model, derived metrics, persistence, import validation, and critical UI flows.
3. Run each focused test and verify it fails for the expected reason.
4. Implement the minimum code to pass.
5. Run the full suite after each group.
6. Refactor only when green.

Keep a short TDD receipt in `docs/BUILD_RECEIPT.md` listing representative RED and GREEN commands/results. Do not fabricate the receipt.

## Stack

Use:

- React
- TypeScript
- Vite
- React Router if routing materially improves structure
- Vitest + React Testing Library
- Playwright for at least one end-to-end browser flow
- Recharts for charts if useful
- Lucide React for icons
- browser localStorage for persistence

Keep dependencies lean. Do not add a state-management framework unless necessary.

## Visual direction for v0

The user will give exact image context later, so design this as a strong but replaceable functional shell.

Use a Linear-inspired dark, dense internal operations UI:

- page background `#08090a`;
- panels around `#0f1011` and elevated surfaces around `#191a1b`;
- primary text `#f7f8f8`;
- muted text `#8a8f98`;
- subtle borders `rgba(255,255,255,0.08)`;
- restrained indigo accent `#5e6ad2` / `#7170ff`;
- status colors only for ahead/on-pace/at-risk/blocked;
- Inter/system sans with compact data-dense hierarchy;
- no gradients, giant marketing headings, fake testimonials, glassmorphism, or decorative AI slop;
- desktop-first but fully usable on mobile;
- keyboard-visible focus states and accessible labels.

Think “private founder war room,” not SaaS landing page.

## Product architecture

Create a persistent, versioned `AppState` with migration support. At minimum include:

### Goal configuration

- sprint name;
- start date;
- deadline;
- impression target;
- starting follower count;
- target total follower count;
- current follower count;
- timezone;
- posting-capacity setting.

Seed dates: start `2026-07-18`, deadline `2026-08-17`. Targets: 1,000,000 impressions and 10,000 total followers. Starting/current followers must be explicitly marked `needs_input`, not invented.

### Editable strategic entities

- Vedant personas / positioning contexts;
- ICPs and subsegments;
- user touchpoints;
- value propositions;
- source material / raw thinking;
- proof and lived evidence;
- claims allowed;
- claims banned or requiring proof;
- voice principles;
- feedback decisions.

### Working-content examples

Fields:

- id;
- URL;
- author label;
- captured date;
- source type;
- post copy or notes;
- image/screenshot reference path or URL;
- visible impressions/reactions/comments/reposts if supplied;
- format;
- hook pattern;
- mechanism;
- proof type;
- ICP;
- value delivered;
- CTA;
- why it appears to work;
- reusable pattern;
- wording-copy prohibition acknowledgement;
- provenance and confidence;
- `DEMO`/real label.

### Research packets

One research packet can support up to three content days. Fields:

- question;
- audience/problem;
- sources;
- claims and evidence;
- confidence;
- expiry/review date;
- connected content pieces;
- status.

### Experiments

- hypothesis;
- primary variable;
- controlled variables;
- confounders;
- ICP;
- use case;
- value delivered;
- format;
- source/reference IDs;
- research packet IDs;
- asset/image reference or generation brief;
- content piece ID;
- schedule;
- metric checkpoints;
- success threshold;
- stop/continue rule;
- stage: backlog, planned, drafting, approved, published, measuring, concluded;
- decision: undecided, scale, iterate, hold, kill;
- algorithm outcome;
- audience outcome;
- audience-quality outcome;
- learning and next experiment.

### Content pieces

- title/internal label;
- editable draft;
- editable final copy;
- source-material links;
- ICP/value mapping;
- format;
- image references and image-generation brief;
- claim/evidence checklist;
- feedback;
- approval status;
- scheduled/published timestamp;
- public post URL when manually entered;
- copy-to-clipboard action;
- no publish button.

### Measurements

Store snapshots, not only latest totals:

- post/content/experiment ID;
- captured timestamp;
- checkpoint label: 1h, 6h, 24h, 72h, 7d, manual;
- impressions;
- members reached;
- reactions;
- comments;
- substantive comments;
- reposts;
- saves;
- sends;
- link clicks;
- profile views from content;
- followers gained from content;
- video plays;
- video viewers;
- video watch milliseconds;
- optional non-follower reach when manually available;
- provenance: manual, CSV, screenshot, official API;
- evidence note/reference;
- quality flag;
- unknown values represented as null, never zero.

### Audience reaction and conversion events

- public interaction URL or note;
- reaction type: agrees, disagrees, asks, shares-experience, requests-artifact, converts, irrelevant;
- ICP match: yes/no/unknown;
- public role/company/context note;
- conversion event: profile view, follow, DM, repository visit, application/recruiter signal, founder/operator conversation, collaboration request, other;
- user-entered value;
- no private-data inference.

### Integration status

- Manual entry: active;
- CSV import: active;
- JSON backup: active;
- LinkedIn member analytics API: gated;
- scraping/automation: prohibited.

Create TypeScript adapter interfaces for a future official API integration, but do not make network calls and do not add OAuth/token inputs to the frontend.

## Derived-metric library

Implement tested pure functions for:

- cumulative impressions;
- follower delta;
- elapsed days and days remaining;
- expected progress by current time;
- required daily impressions from now;
- required daily follower growth from now;
- trailing 3-day and 7-day velocity;
- simple end-of-sprint forecast;
- pace ratio;
- risk status: ahead, on pace, at risk, no data;
- engagement rate;
- save rate;
- send rate;
- comment rate;
- repost rate;
- profile-view rate;
- follow conversion;
- profile-to-follow conversion;
- reach frequency;
- tail ratio;
- qualified reaction rate;
- format/ICP/topic/hook rollups.

Rules:

- divide-by-zero returns null, not Infinity or zero;
- missing data remains null;
- multiple snapshots for one post use the latest cumulative snapshot for current totals;
- cumulative sprint totals must not double-count snapshot checkpoints;
- show formulas/denominators in tooltips or metric details.

## Required screens

### 1. Command Center

Show:

- live countdown;
- impression progress and follower progress;
- actual vs expected pace;
- required daily pace from today;
- trailing velocity and forecast;
- status cards: ahead/on pace/at risk/no data;
- daily cumulative chart with goal line;
- algorithm delivery vs audience resonance vs ICP quality summary;
- today’s scheduled work and blocked items;
- prominent “Enter baseline” task when follower baseline is missing.

### 2. Working Content

- searchable/filterable table or card list;
- create/edit/delete example;
- URL, visible metrics, post notes/copy, format and classifications;
- image reference with preview when URL is valid;
- tag evidence confidence and provenance;
- compare selected examples;
- clear “pattern, do not copy wording” warning.

### 3. Experiments

- kanban or grouped list by experiment stage;
- create/edit experiment in a usable form/drawer;
- show hypothesis, primary variable, ICP, value, schedule, result;
- decision buttons scale/iterate/hold/kill;
- link to content, research, metrics, and next experiment;
- distinguish algorithm, audience, and ICP outcomes.

### 4. Content Studio

- split or tabbed editor for draft, final copy, feedback, sources, claims, and asset brief;
- all fields editable;
- approval state with audit note;
- copy final copy to clipboard;
- no publishing action;
- block approval visually when source material is empty or an unverified claim is flagged.

### 5. Schedule

- 30-day calendar/list;
- editable schedule entirely through the UI;
- no Hermes interaction required to change dates/status;
- map research packets across up to three content days;
- per-item production checklist;
- phase markers: Wide Map, Segment, Niche, Piece Together, Wide Conquest.

### 6. Performance

- import/manual-entry action;
- post table with latest totals and checkpoint deltas;
- charts by day, format, ICP, hook, proof type;
- normalized-rate views rather than only raw counts;
- explicit algorithm/audience/ICP tabs;
- winner and failure cards;
- leaderboards must show sample size and warn on tiny samples.

### 7. Audience & ICP

- editable ICPs, subsegments, touchpoints, and value propositions;
- audience-quality observations;
- classified interactions/conversions;
- ICP-match summary;
- show “unknown” prominently rather than inventing demographics.

### 8. Knowledge / Vedant Brain

- raw thoughts/source material;
- voice principles;
- proof/evidence;
- safe and banned claims;
- feedback/approval memory;
- source records must be linkable from content and experiments;
- no fake AI-generated persona understanding.

### 9. Settings & Data

- edit sprint dates, targets, timezone, follower baseline, current followers;
- reset DEMO data;
- export complete versioned JSON;
- restore JSON after schema validation and confirmation;
- export a documented measurements CSV;
- import measurements CSV with row-level validation and an error preview;
- download a CSV template;
- show integration status and compliance boundaries.

## Seed data

Seed only enough deterministic DEMO data to make every screen legible. Include:

- 3 working-content examples across text, image, and document formats;
- 3 ICPs;
- 2 research packets;
- 6 experiments across different stages;
- 4 content pieces;
- several measurement snapshots demonstrating checkpoint behavior;
- audience reactions including yes/no/unknown ICP matches;
- no real follower baseline;
- a clear global `DEMO WORKSPACE` badge.

Make it easy to reset demo data and then replace it with real data.

## CSV schema

Support these exact headers for measurement import/export:

```csv
post_id,experiment_id,captured_at,checkpoint,impressions,members_reached,reactions,comments,substantive_comments,reposts,saves,sends,link_clicks,profile_views_from_content,followers_gained_from_content,video_plays,video_viewers,video_watch_ms,non_follower_reach,provenance,evidence_note
```

Validation requirements:

- required: `post_id`, `captured_at`, `checkpoint`, `provenance`;
- timestamps must parse;
- numeric fields must be blank or non-negative integers;
- unknown is blank/null, never coerced to zero;
- checkpoint must be one of `1h`, `6h`, `24h`, `72h`, `7d`, `manual`;
- provenance must be one of `manual`, `csv`, `screenshot`, `official_api`;
- reject invalid rows without mutating state;
- show row numbers and human-readable errors;
- deduplicate exact `(post_id, captured_at, checkpoint)` collisions or require explicit replacement.

## Required tests

At minimum, cover:

1. Goal pace math with no data, ahead, on pace, and at risk cases.
2. Latest-snapshot aggregation does not double-count 1h/24h/72h cumulative values.
3. Divide-by-zero and missing metrics return null.
4. JSON state migration/validation and corrupted localStorage fallback.
5. CSV parser accepts blanks as null and rejects negative/invalid values.
6. CSV import is atomic on validation failure.
7. User can change sprint targets/baseline in Settings and Command Center updates.
8. User can add/edit a working-content example.
9. User can create an experiment and move it to another stage.
10. User can edit final copy, approve it when checks pass, and copy it.
11. Approval is visibly blocked when source material is missing or claims are unverified.
12. User can enter a measurement snapshot and see updated post/sprint metrics.
13. User can edit ICP/value/touchpoint terms from the UI.
14. JSON export/restore round trip.
15. At least one Playwright flow: set follower baseline → create/edit experiment → add 24h metrics → verify Command Center progress changes → export data.

## Documentation

Create:

- `README.md` with install/run/test/build commands and product boundaries;
- `docs/BUILD_RECEIPT.md` with actual commands and results;
- `docs/DATA_MODEL.md` with schemas and metric formulas;
- `docs/DATA_INGESTION.md` explaining manual, CSV, JSON, and future official API paths;
- `docs/LINKEDIN_API_ADAPTER.md` describing the gated official endpoints/scopes from the research note, with no secrets or implementation claims.

## Definition of done

Do not stop at scaffolding.

The task is done only when:

- the app installs;
- unit/component tests pass;
- the production build passes;
- Playwright passes;
- the app starts locally;
- the main flows have been exercised in a browser;
- no console errors appear during the verified flow;
- persistence survives refresh;
- DEMO vs real-data status is obvious;
- all requested screens and editable entities exist;
- the repo contains the actual build receipt.

When finished, print a concise summary of files changed, exact test/build results, local run command, and any boundary not implemented.
