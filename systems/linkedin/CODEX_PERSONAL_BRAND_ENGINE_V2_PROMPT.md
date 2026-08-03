# Codex Build Prompt — Personal Brand Distribution Engine v2

You are working inside `/Users/vedantswami/Documents/Linkedin-ved`.

Read fully before editing:

1. `AGENTS.md`
2. `docs/PERSONAL_BRAND_DISTRIBUTION_ENGINE_V2.md`
3. `docs/PRODUCT_OPERATING_CONTRACT.md`
4. `docs/DATA_MODEL.md`
5. `docs/DATA_INGESTION.md`
6. `docs/LINKEDIN_ALGORITHM_RESEARCH_AND_30_DAY_OS.md`
7. current `src/domain/types.ts`, persistence/migration, pages, tests and E2E.

Do not redesign the product from scratch. Preserve the established dense dark internal-control-room design and all nine routes. Extend the current system so the personal-brand model is primary and ICP becomes optional context rather than the organizing unit of every post.

No Git commit or push. The repository currently has no initial commit.

## Non-negotiable method

Use strict TDD:

1. Add focused failing domain and UI tests first.
2. Run them and record the RED reason.
3. Implement the minimum coherent behavior.
4. Run the focused tests.
5. Run the full suite and production build.
6. Extend Playwright for one real candidate-batch/champion flow and one analytics-import flow.
7. Update documentation and build receipt with actual counts/output only.

Do not weaken or delete existing tests to make the build pass.

## Core correction

Replace the practical assumption:

```text
one post = one ICP lead-generation object
```

with:

```text
personal-brand portfolio
→ TOFU discovery / MOFU authority / BOFU proof and conversion
→ editable brand pillar
→ optional ICP
→ one reference + explicit Vedant source
→ 5–10 distinct candidate briefs
→ recommended champion
→ human champion choice
→ manual publish
→ official/imported result
→ one next action
```

## Schema and migration

Bump `APP_STATE_VERSION` from 5 to 6.

Migration from v5 must preserve all user-created records and add safe defaults. Do not replace the v5 workspace with fresh demo data.

Add types/entities equivalent to:

```ts
type FunnelStage = 'tofu' | 'mofu' | 'bofu'
type CandidateStatus = 'candidate' | 'champion' | 'published' | 'archived'
type ForecastBand = 'exploratory' | 'directional' | 'account_supported'

interface BrandPillar {
  id: string
  name: string
  promise: string
  topics: string[]
  label: WorkspaceMode
}

interface FunnelStrategy {
  tofuTarget: number
  mofuTarget: number
  bofuTarget: number
}

interface ProfileSurface {
  publicUrl: string
  observedHeadline: string
  observedAbout: string
  observedExperience: string
  observationSource: 'user' | 'indexed_snippet' | 'authenticated_capture' | 'unknown'
  verificationStatus: 'unverified' | 'partial' | 'verified'
  proposedHeadline: string
  proposedAbout: string
  proposedExperience: string
  updatedAt: string
}

interface VoiceQuestion {
  id: string
  dimension: 'worldview' | 'ambition' | 'decision' | 'story' | 'language' | 'evidence' | 'audience' | 'boundary'
  prompt: string
  answer: string
  answeredAt: string | null
  knowledgeItemId: string | null
}

interface CandidateBatch {
  id: string
  title: string
  sourceReferenceIds: string[]
  knowledgeIds: string[]
  brandPillarId: string
  optionalIcpId: string
  targetOutcome: string
  candidateIds: string[]
  recommendedChampionId: string | null
  selectedChampionId: string | null
  selectionReason: string
  status: 'draft' | 'ready' | 'champion_selected' | 'measuring' | 'concluded'
  createdAt: string
  label: WorkspaceMode
}

interface AnalyticsImportReceipt {
  id: string
  fileName: string
  importedAt: string
  kind: 'creator_analytics' | 'audience_analytics' | 'post_registry'
  rowsRead: number
  rowsAccepted: number
  rowsRejected: number
  errors: string[]
  provenance: 'linkedin_xlsx' | 'linkedin_csv' | 'canonical_workbook'
}
```

Extend `ContentPiece` with:

```ts
funnelStage: FunnelStage
brandPillarId: string
candidateBatchId: string | null
candidateAngle: string
candidateStatus: CandidateStatus
championScore: number | null
championReasons: string[]
forecastBand: ForecastBand
```

Existing v5 posts should migrate deterministically:

- default funnel stage `mofu`;
- first available brand pillar;
- no batch;
- published posts → `published`, all other existing posts → `champion` so the old approval/publish lifecycle keeps working;
- no invented account-supported forecast.

ICP field may remain a string for compatibility, but an empty string means optional/unspecified. Approval and candidate generation must not require an ICP. Promised value, brand pillar and funnel job remain required.

Add five editable DEMO brand pillars from the architecture document and a 50/35/15 editable funnel prior.

## Domain behavior

Create a first-class module such as `src/domain/personalBrandEngine.ts`.

It must export and test:

1. `generateCandidateBatch`
2. `scoreCandidate`
3. `derivePortfolioHealth`
4. `recommendChampion`
5. `nextActionForChampion`
6. voice-question coverage helper

### Candidate generation

Input requires:

- 1 reference;
- at least 1 explicit Vedant knowledge source;
- brand pillar;
- count between 5 and 10;
- optional ICP;
- target outcome.

Generate strategically different structured drafts, not paraphrases. Use these eight transformations and truncate to requested count:

1. Contrarian mechanism
2. Firsthand story/scar
3. Artifact-led proof
4. Named framework/checklist
5. Teardown/reverse engineering
6. Market shift/prediction
7. Operator decision rule
8. Identity/belief

Distribute candidates across TOFU/MOFU/BOFU rather than assigning every candidate one stage.

Use source mechanisms and explicit Vedant material, but never reuse the reference's wording as final copy. Mark all generated final copy empty; drafts are system drafts requiring human revision.

### Champion score

Implement the architecture's weighted decision score:

- 20 source integrity
- 20 Vedant coverage
- 15 market/reference evidence
- 15 funnel/pillar fit
- 10 account-history evidence
- 10 format/signal fit
- 5 novelty
- 5 claim/risk clarity

The score is not viral probability. If no real account history exists, account-history evidence must be `insufficient_data`, forecast `exploratory`, and the UI must say so.

Only `candidateStatus === 'champion'` or existing migrated champion/published records may be approved. Selecting a champion sets that candidate to champion and leaves other candidates intact.

### Next-action rules

Implement deterministic rules:

- published without 24h measurement → wait for 24h official/imported analytics;
- low delivery + low resonance → test a new hook/format;
- low delivery + high resonance → repackage the same value;
- high delivery + low resonance → strengthen proof/body/value;
- high delivery + high resonance + weak qualified movement → strengthen profile continuity/next step;
- strong qualified movement → scale an adjacent angle;
- insufficient sample → inconclusive/wait.

Reuse current metrics helpers where possible. Every recommendation must explain the observed condition.

## UI changes

### Command Center

Add a dense **Personal brand portfolio** panel showing:

- TOFU/MOFU/BOFU actual mix versus editable 50/35/15 prior;
- candidate batches awaiting champion;
- selected champion awaiting final edit/approval;
- published champions awaiting 24h measurement;
- one explicit next action;
- analytics source health.

Do not remove the current sprint, contribution graph or source-to-value surfaces.

### Content Studio

Add a primary **Generate candidate batch** action.

Modal inputs:

- batch title;
- one reference;
- at least one explicit Vedant Brain source;
- brand pillar;
- optional ICP;
- target outcome;
- candidate count 5–10.

After generation, show a **Champion Lab** comparison panel:

- candidate angle;
- funnel stage;
- format;
- target outcome;
- champion score;
- reasons/missing evidence;
- forecast band and sample note;
- open candidate;
- select champion.

Recommended champion must be visually distinct but must not automatically become selected. Human selection is required.

Content editor must expose funnel stage and brand pillar. ICP is labeled optional. Existing source/value/distribution/readiness controls remain.

Approval is disabled for a non-champion candidate.

### Resource Graph

Add a `Create candidate set` action on reference cards or the selected-reference inspector. It should navigate/open Content Studio with that reference preselected. If implementing cross-route preselection is too invasive, provide a clear action that opens Content Studio's generation modal with a query parameter.

### Experiments

Show candidate batch/champion lineage when an experiment's content belongs to a batch. Do not create one experiment per rejected candidate.

### Personal Brand & Audience

Keep route `/audience`, but change page title/description emphasis to **Personal Brand & Audience**.

Add:

- editable brand pillars;
- editable TOFU/MOFU/BOFU percentages that must sum to 100;
- optional ICP explanation;
- Profile conversion surface editor.

Seed profile surface with only the verified partial observation:

- public URL `https://www.linkedin.com/in/vedantswami/`;
- observed headline/company `Helixar`;
- observed About snippet `I'm 19. I started Helixar because...`;
- source `indexed_snippet`;
- verification `partial`.

Proposed fields must be clearly editable drafts and must not be applied to LinkedIn automatically. Use the current owner-corrected authority as the initial proposal:

- headline `Co-founder & CEO @ Helixar | Product Strategy, System Architecture`;
- About centered on turning messy business workflows into measurable execution;
- Helixar Experience treated as current owner-authorized company context; partial indexed evidence must not override it.

### Vedant Brain

Add an **Interview Vedant** section above existing source cards.

Seed at least 24 unanswered questions covering all eight dimensions. Provide:

- coverage count and dimension coverage;
- filter answered/unanswered;
- open question;
- answer textarea;
- save/edit answer.

Saving an answer must also create/update one linked real `KnowledgeItem` rather than producing disconnected notes. Preserve record identity when edited.

Do not auto-summarize or claim voice mastery. Show `N answers captured; model incomplete` until broad coverage exists.

### Performance / Settings & Data

Implement analytics import in Settings or Performance.

Support:

1. Canonical CSV post registry.
2. LinkedIn Creator Analytics CSV/XLSX import.

Install `read-excel-file@9.3.2` if needed for browser XLSX parsing. If the package cannot be installed, implement CSV fully and leave XLSX as a visibly blocked adapter with exact setup documentation; do not fake XLSX support.

Canonical registry headers:

```text
post_url,title,published_at,funnel_stage,brand_pillar,reference_url,linkedin_urn
```

Importer requirements:

- preview before commit;
- header normalization;
- unknown values remain null;
- identify rows by public URL or URN;
- update existing matching posts instead of duplicating them;
- import receipt with accepted/rejected rows and errors;
- do not let an aggregate profile row mark every post Measured;
- owner analytics provenance is `linkedin_xlsx`/`linkedin_csv`;
- no scraping/private API/session-cookie fallback.

Add an integration explanation showing two separate official access gates:

- `r_member_postAnalytics` for owner post metrics;
- `r_member_profileAnalytics` for follower/profile metrics.

List the exact post metrics from the v2 architecture document.

Add downloadable canonical CSV template if straightforward.

## Dystopia export

Upgrade generated export to schema version 3 and include:

- brand pillars and funnel strategy;
- profile surface;
- voice questions/answers;
- candidate batches and champion decisions;
- analytics import receipts;
- post registry/URN mapping;
- candidate/champion metadata on posts;
- next-action outputs;
- all existing v2 structures.

Generated Markdown for a champion should include batch, candidate angle, funnel stage, pillar, score reasons, forecast band and next action.

## Exact safeguards

- No LinkedIn scraping or DOM extraction.
- No automatic LinkedIn publishing.
- No automated engagement/DMs/connections.
- No unofficial/private endpoint adapter.
- No follower total inferred from a public URL when blocked.
- No `viral probability` label.
- No claim that 360Brew is the live production feed.
- No automatic profile edits.
- No candidate may silently become champion.
- No candidate wording may copy the reference wording.
- No v5 user state may be discarded during migration.

## Tests to add

At minimum:

1. v5→v6 migration preserves custom records and adds new defaults.
2. generation returns requested 5–10 unique strategic angles.
3. generation requires explicit Vedant source and reference.
4. candidate drafts do not equal/reference-copy source text.
5. recommended champion does not auto-select.
6. only selected champion can approve.
7. account-history score is insufficient without real measurements.
8. portfolio mix derives correctly.
9. next-action matrix covers all key quadrants.
10. saving/editing interview answer preserves linked knowledge ID.
11. CSV registry update is idempotent by URL/URN.
12. profile-level data does not mark posts Measured.
13. invalid funnel percentages are rejected.
14. UI generates a batch and selects champion.
15. UI saves a voice answer and shows coverage.
16. UI previews and commits a canonical registry import.
17. Dystopia schema v3 includes new entities.

## Final verification

Run:

```bash
npm test
npm run build
```

Attempt Playwright. If sandbox port binding blocks it, report the sandbox limitation and leave parent verification instructions. Do not claim browser verification you did not run.

Update:

- `README.md`
- `docs/PRODUCT_OPERATING_CONTRACT.md`
- `docs/DATA_MODEL.md`
- `docs/DATA_INGESTION.md`
- `docs/BUILD_RECEIPT.md`

End with an exact summary of files changed, RED/GREEN evidence, tests/build/E2E results, known access gates, and remaining user inputs.
