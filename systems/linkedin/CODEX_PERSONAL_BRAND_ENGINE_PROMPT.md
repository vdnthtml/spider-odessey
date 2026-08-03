# Codex Implementation Brief — Personal-Brand Distribution Engine

Read this file completely, then read:

- `AGENTS.md`
- `docs/PERSONAL_BRAND_DISTRIBUTION_ENGINE.md`
- `docs/PRODUCT_OPERATING_CONTRACT.md`
- `docs/DATA_MODEL.md`
- `docs/DATA_INGESTION.md`
- `src/domain/types.ts`
- `src/domain/persistence.ts`
- all current tests and E2E

Implement the requested product in `/Users/vedantswami/Documents/Linkedin-ved`.

## Execution rules

1. Use TDD. Add focused failing domain/component tests before implementation.
2. Preserve the existing nine routes, dense dark Linear-like design system, responsive behavior and local-first persistence.
3. Do not rebuild the app or remove existing working functionality.
4. Do not scrape LinkedIn, automate a logged-in feed, add auto-posting or install an unofficial LinkedIn API.
5. Do not invent profile facts, follower counts, analytics or Vedant stories.
6. Keep unknown metrics as `null`, never zero.
7. Preserve existing v5 user data through a lossless migration to schema v6.
8. Generated variants are source-bound drafts. Only a human-selected champion may become approvable.
9. A score is champion readiness, not viral probability. Show reasons, confidence and missing evidence.
10. Update docs and `docs/BUILD_RECEIPT.md` with actual verification. If sandbox prevents browser binding, state that precisely; the parent Hermes session will independently run Playwright.

## Scope

### A. Domain and migration

Add at minimum:

```ts
type FunnelStage = 'tofu' | 'mofu' | 'bofu'
type CandidateArchetype =
  | 'contrarian_mechanism'
  | 'first_person_scar'
  | 'artifact_proof'
  | 'framework'
  | 'market_teardown'
  | 'prediction'
  | 'operator_rule'
  | 'identity_belief'
  | 'before_after'
  | 'evidence_invitation'
type CandidateStatus = 'standalone' | 'candidate' | 'champion' | 'challenger' | 'archived'
```

Add entities/interfaces for:

- `ProfileAccountConfig`
- `ProfileConversionAudit`
- `BrandPillar`
- `VoiceInterviewQuestion`
- `CandidateBatch`
- `ChampionScoreBreakdown`
- `AnalyticsImportReceipt`
- optional `MarketRadarItem` if the existing research/working-content entities cannot represent the required provenance cleanly.

Extend `ContentPiece` with funnel stage, brand pillar, distribution goal, candidate batch, archetype, candidate status, and champion score/rationale fields. Existing content migrates to `standalone` without data loss.

App state version becomes 6. Migration must preserve every v5 array and field and add deterministic defaults. Validate all new arrays/config objects.

### B. Personal-brand portfolio

On Command Center, add a compact **Personal Brand Portfolio** panel showing:

- TOFU/MOFU/BOFU actual published counts;
- editable target mix from Settings (default 50/35/15, labeled operating prior);
- brand-pillar coverage;
- current portfolio gap and direct next action;
- explicit statement that ICP is optional context, not the definition of the personal brand.

On Audience & ICP, add:

- editable brand pillars;
- funnel jobs and value assets;
- profile conversion surface with canonical URL;
- indexed-observation boundary;
- current-vs-proposed headline/About/Experience/Featured/CTA fields;
- authority boundary showing that indexed profile evidence is partial while the current owner-corrected authority is `Co-founder & CEO @ Helixar | Product Strategy, System Architecture`.

Do not claim the full profile was fetched.

### C. Candidate Lab

Inside Content Studio, add a **Candidate Lab** that can create a batch from:

- exactly one working-content reference;
- at least one explicit Vedant Brain source or answered interview question;
- brand pillar;
- promised value;
- optional ICP;
- candidate count 5–10;
- desired funnel mix.

Generate strategically distinct candidates using the archetypes in the product contract. Do not produce superficial paraphrases. Each candidate must have:

- distinct title, angle, archetype and funnel stage;
- source-bound system draft;
- source IDs;
- candidate readiness score with component breakdown;
- confidence and missing evidence;
- format and distribution rationale;
- no invented firsthand detail.

Display batch cards for comparison. Allow one explicit **Select champion** action. Selection must:

- mark the chosen post `champion`;
- mark other batch members `challenger`;
- persist and survive refresh;
- move/open the champion in the writing surface;
- keep all candidates retained for learning.

Approval blockers must include:

- batch candidate is not the selected champion;
- no explicit Vedant source;
- no external reference or verified first-party proof;
- REAL post depends on DEMO source;
- unverified claims;
- empty final copy.

A standalone sourced post remains approvable without belonging to a batch.

### D. Next-action engine

Create pure domain functions that classify a champion after measurements:

- unknown data → repair analytics path;
- low delivery + low resonance → change mechanism;
- high delivery + low resonance → keep topic, change value/voice/structure;
- low delivery + high resonance → repackage hook/format;
- high delivery + high resonance + low qualified movement → improve audience bridge/profile conversion;
- high across all three → scale adjacent angle.

Comparisons must use account-local cohorts by funnel stage and format. Return sample size, checkpoint, cohort, deltas, caveat and action. Do not claim causality or viral certainty.

Show this next action on Command Center, Performance and the champion's Content Studio rail.

### E. Vedant interview model

On Vedant Brain, add an **Interview Vedant** panel:

- show at most three unanswered questions at once;
- show coverage by dimension;
- save answers as explicit, REAL/DEMO-labeled source records;
- preserve question/answer provenance;
- allow answer correction;
- allow answered items to be selected as candidate sources.

Seed at least 30 questions across worldview, decisions, stories, ambition, technical proof, voice/rhythm, boundaries, brand pillars, audience/relationships and funnel/value assets. Use questions from `docs/PERSONAL_BRAND_DISTRIBUTION_ENGINE.md`; add concrete prompts where necessary.

Do not summarize or infer a hidden personality model from unanswered questions. Coverage must mean explicit answers only.

### F. Analytics and workbook ingestion

In Settings & Data, add:

1. Profile identity/capability card:
   - profile URL defaults to `https://www.linkedin.com/in/vedantswami/` in DEMO preview;
   - states `identity_configured`, `authwall`, `export_available`, `api_approval_required`, or `connected` as appropriate;
   - does not claim follower count from URL.

2. Exact official access explanation:
   - `r_member_postAnalytics` for `memberCreatorPostAnalytics`;
   - `r_member_profileAnalytics` for `memberFollowersCount` and profile analytics;
   - Community Management approval and member OAuth required.

3. Workbook import:
   - accept `.xlsx` and `.csv`;
   - use a browser-compatible parser such as current `read-excel-file` if needed;
   - support a canonical workbook template and flexible LinkedIn export header aliases;
   - present file name, sheet, mapped columns, row count and errors before commit;
   - atomic import;
   - deterministic dedupe by post URL/URN + capturedAt + checkpoint;
   - older workbook data cannot overwrite newer official-API snapshots;
   - create import receipts with provenance;
   - unknown fields remain null.

4. Downloadable canonical CSV template.

A workbook row with only a public URL is a registry row, not proof of impressions. Do not fetch its public page automatically.

### G. Performance

Add breakdowns by:

- funnel stage;
- brand pillar;
- candidate archetype;
- candidate batch/champion status.

Display 24h and 48h checkpoint verdicts when available. Keep existing delivery/resonance/qualified-movement separation and sample warnings.

### H. Dystopia sync

Upgrade exported graph to schema v3 and include:

- account/profile config;
- profile audit;
- brand pillars and funnel targets;
- interview questions/answers;
- candidate batches and champion scores;
- market radar/research records;
- analytics import receipts;
- next-action decisions.

Create Markdown outputs for candidate batches/champions and interview answers. Update Hermes inbox with:

- unanswered high-value interview tasks;
- candidate batches awaiting champion selection;
- champions awaiting analytics;
- next experiments/actions.

The system may ask and route; it may not invent Vedant answers.

## Tests required

Add domain tests for:

1. v5→v6 migration preserving all existing records.
2. candidate count constrained to 5–10.
3. candidates use distinct archetypes/angles.
4. no candidate generation without explicit Vedant source and reference.
5. source IDs retained on every candidate.
6. readiness score components sum correctly and missing evidence lowers score.
7. selecting one champion persists one champion and challengers.
8. non-champion candidate approval blocker.
9. standalone sourced post remains approvable.
10. funnel portfolio gap calculation.
11. next-action decision matrix, including unknown data.
12. interview answer creates explicit source and coverage.
13. CSV/XLSX row normalization and null handling.
14. import collision is atomic.
15. official data precedence over workbook data.
16. graph v3 export includes all new entities.

Add component tests for:

- generate 5–10 candidate batch from one reference and one Vedant source;
- compare candidates and select champion;
- champion opens in writing surface and remains after refresh/state restore;
- answer and correct an interview question;
- profile URL card does not claim public analytics;
- CSV preview/import receipt;
- portfolio and next-action panels.

Extend Playwright E2E to exercise candidate generation, champion selection, answer persistence, the analytics capability boundary, all nine mobile routes and zero console/page errors.

## Verification

Run:

```bash
npm test
npm run build
PLAYWRIGHT_CHROMIUM_EXECUTABLE=/Users/vedantswami/Library/Caches/ms-playwright/chromium_headless_shell-1228/chrome-headless-shell-mac-arm64/chrome-headless-shell npm run test:e2e
```

Do not stop at a plan. Implement, run and record actual results.
