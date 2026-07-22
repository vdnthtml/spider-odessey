# Data Model and Metric Contract

The source of truth is [`src/domain/types.ts`](../src/domain/types.ts). `AppState.version` is currently `7`; persistence migrates supported older state before validation and falls back to a deterministic DEMO workspace when stored JSON is corrupt or incompatible. Version-6 custom records are preserved while the v7 Radar import-receipt collection is added non-destructively; older migrations still preserve their prior profile, portfolio, interview, candidate-batch and analytics-receipt behavior.

## Root state

`AppState` contains:

- `version`, `workspaceMode`, `updatedAt`, and recovery `notices`;
- `goal`;
- `personas`, `icps`, `touchpoints`, and `valuePropositions`;
- `profileAccount`, `profileAudit`, `brandPillars`, `funnelTargets`, and `interviewQuestions`;
- `candidateBatches`, `analyticsImportReceipts`, and `radarImportReceipts`;
- `knowledge`, `workingContent`, and `researchPackets`;
- `experiments`, `contentPieces`, and `schedule`;
- `measurements` and `audienceReactions`.

All seed entities with a `label` are explicitly `demo`. New records inherit `workspaceMode` (`demo` or `real`).

## Entity schemas

### Goal configuration

`sprintName`, `startDate`, `deadline`, `impressionTarget`, `startingFollowerCount`, `startingFollowerStatus`, `targetTotalFollowerCount`, `currentFollowerCount`, `currentFollowerStatus`, `timezone`, and `postingCapacity`.

Follower counts are `number | null`; both begin with status `needs_input`.

### Strategy entities

- Persona: `id`, `name`, `positioningContext`, `label`.
- ICP: `id`, `name`, `subsegments[]`, `description`, `targetSignals[]`, `label`.
- Touchpoint: `id`, `name`, `description`, `icpId`, `label`.
- Value proposition: `id`, `name`, `promise`, `icpId`, `label`.

### Personal-brand engine entities

- Profile account: canonical public URL, capability/authwall state, nullable observed counts, observation source and verification status.
- Profile conversion audit: partial indexed observation plus current/proposed headline, About, Experience, Featured and CTA fields.
- Brand pillar: editable identity territory independent of a narrow ICP.
- Funnel target: editable TOFU/MOFU/BOFU percentages that must total 100; this is an operating prior, not an algorithm fact.
- Interview question: dimension, prompt, editable answer, linked Vedant Brain source ID and correction timestamp. The seeded bank contains 44 broad questions.
- Candidate batch: exactly one reference, one or more explicit Vedant sources, pillar, promised value, optional ICP, funnel mix, exactly three candidate IDs and one nullable champion ID.
- Candidate fields on content: funnel stage, pillar, distribution goal, batch ID, archetype, candidate/champion/challenger state, readiness-score breakdown and format rationale.
- Analytics import receipt: file/sheet, mapped columns, row and accepted/rejected counts, provenance, timestamp and errors.

### Evidence Radar inbox

`RadarImportReceipt` records `packetDate`, source `generatedAt`, local `importedAt`, accepted/updated/skipped counts, the fixed source path, errors and `provenance: local_radar_inbox`.

`src/domain/radarImport.ts` validates `daily_market_radar` packets atomically and maps each candidate wedge to a deterministic `ResearchPacket` ID prefixed with `radar-inbox:`. Imported packets retain exact source URLs, separate verified facts/observations/hypotheses/boundaries in `claimsEvidence`, map bounded confidence, use the supplied review date, preserve downstream content links on update, and are always labeled `real`. Repeat imports update or skip the same deterministic record; unrelated manual research survives unchanged. Invalid packets return errors and mutate no state.

The local endpoint is fixed to `data/inbox/latest-market-radar.json`. It does not accept a path, perform source collection, create content or trigger publication.

### Knowledge item

`id`, `kind`, `title`, `body`, `sourceUrl`, `proofStatus`, and `label`.

Kinds are `raw_thought`, `proof`, `claim_allowed`, `claim_banned`, `voice_principle`, and `feedback_decision`. Proof status is `not_applicable`, `verified`, or `requires_proof`.

### Working-content example

`id`, `url`, `authorLabel`, `capturedDate`, `sourceType`, `postNotes`, `imageReference`, four optional visible public metrics, `format`, `hookPattern`, `mechanism`, `proofType`, `icpId`, `valueDelivered`, `cta`, `whyItWorks`, `reusablePattern`, `wordingCopyProhibited`, `provenance`, `confidence`, and `label`.

The application stores patterns and user analysis. It does not treat reference wording as reusable copy.

### Research packet

`id`, `question`, `audienceProblem`, `sources[]`, `claimsEvidence`, `confidence`, `reviewDate`, `connectedContentIds[]`, `status`, and `label`.

The UI limits connected content to three records and prevents one packet from being assigned to more than three schedule days.

### Experiment

`id`, `title`, `hypothesis`, `primaryVariable`, `controlledVariables[]`, `confounders[]`, `icpId`, `useCase`, `valueDelivered`, `format`, source/reference IDs, research-packet IDs, `assetBrief`, optional content link, optional schedule, checkpoint plan, `successThreshold`, `stopContinueRule`, `stage`, `decision`, separate algorithm/audience/audience-quality outcomes, `learning`, optional next-experiment link, and `label`.

Stages: `backlog`, `planned`, `drafting`, `approved`, `published`, `measuring`, `concluded`.

Decisions: `undecided`, `scale`, `iterate`, `hold`, `kill`.

### Content piece

`id`, `title`, optional `personaId`, editable `narrative`, system `draft`, editable `finalCopy`, source-material IDs, optional `patternIds`, ICP/value mapping, `format`, editable image references, locked claim checks, `approvalStatus`, schedule/publish timestamps, automatic tracking status/timestamps, optional official post URN, and `label`.

Approval is blocked when an explicit Vedant source is missing, external evidence or verified first-party proof is missing, a REAL post depends on DEMO source records, final copy is empty, or any claim is unverified. Approval creates an audit note but never publishes.

### Content pattern

`id`, `title`, `summary`, optional `principle`, `whyItMatters`, `nextMove`, `confidence`, `recommendedFormats[]`, and `status`; signal, source/reference, experiment, and content-piece IDs; origin and timestamps.

Statuses are `emerging`, `validated`, or `watch`. Curated/validated patterns carry decision context and are ranked above generic auto-derived tags in the operational canvas.

### Knowledge graph projection

The graph is computed from existing state rather than stored as a second source of truth. Node kinds are `reference`, `pattern`, `post`, `result`, and `memory`. Edge kinds are `evidence`, `applied`, `measured`, and `remembered`. Result values use the latest snapshot for each post. Dystopia is the terminal local-memory node, but a `remembered` edge exists only when `vaultSync.lastSyncedAt` is at or after the result snapshot.

### Content value-path projection

`buildContentValuePath` derives, rather than stores, the operational contract for each post:

- matched Vedant Brain sources, public references, and content patterns;
- `hasVedantSource`, `hasEvidence`, `hasDemoSources`, and `sourceReady` gates;
- persona, ICP, value proposition, and the combined `semanticMatch`;
- format-specific primary/secondary observable signals and rationale;
- linked experiment and `measurementContract`;
- latest cumulative measurement;
- one deterministic `nextAction`.

`buildSystemValuePath` rolls these projections into the six ordered Command Center stages and one best next action. `buildPerformanceLearning` computes separate observational leaders for average delivery, useful-resonance rate, and qualified-movement rate; every result includes sample size and a non-causality caveat.

The Dystopia machine-readable export is `content-graph.json` schema version 4. It includes the evidence-safe algorithm model, profile identity/audit, brand pillars, funnel targets, interview questions/answers, candidate batches/champion state, redacted analytics receipts, Vedant knowledge, references, research packets, personas, ICPs, value propositions, touchpoints, patterns, experiments, generated posts, compact value-path projections, schedule, explicit graph edges and media metadata. Exact owner measurements, profile analytics and third-party comment text are excluded; the graph carries counts and a decision-safe restriction boundary instead.

### Measurement snapshot

`id`, `postId`, optional `experimentId`, `capturedAt`, `checkpoint`, all supported nullable metrics, `provenance`, `evidenceNote`, and `qualityFlag`.

Checkpoints: `1h`, `6h`, `24h`, `72h`, `7d`, `manual`.

Provenance: `manual`, `csv`, `owner_export`, `screenshot`, `official_api`. Owner imports and the gated official connector preserve source-reported values; unknown fields remain null.

### Audience reaction

`id`, optional `experimentId`, public interaction URL/note, coded `reactionType`, `icpMatch` (`yes`, `no`, `unknown`), public context note, optional conversion event, user-entered value, and `label`.

These are read-only system classifications derived from public post response after tracking. The app does not ask the operator to enter them and does not infer private identities or demographics.

### Schedule item

`id`, `date`, optional content/experiment/research links, one of five sprint phases, six system-owned production checklist booleans, `note`, and `label`. The regular scheduling UI changes only the date-to-post mapping.

## Snapshot aggregation

Measurement checkpoints are cumulative snapshots. For each `postId`, current totals select the row with the greatest `capturedAt`; sprint totals then sum those latest rows. Historical snapshots remain available for checkpoint deltas and tail analysis.

Unknown values remain `null`. A known zero remains `0`. Summation returns `null` when no input in the set is known.

## Formula ledger

Every ratio returns `null` when its numerator/denominator is missing or the denominator is zero.

| Metric | Formula |
|---|---|
| cumulative impressions | sum of latest cumulative `impressions` snapshot per post |
| follower delta | `current followers − starting followers` |
| elapsed days | clamped `(now − start) / 1 day` |
| days remaining | `total sprint days − elapsed days`, minimum 0 |
| expected progress | `target × elapsed days / total sprint days` |
| required daily impressions | `(target − actual) / days remaining`, minimum required total 0 |
| required daily follower growth | `(target total followers − current followers) / days remaining` |
| trailing velocity | latest post totals captured in the 3- or 7-day window divided by window days |
| simple forecast | `actual + trailing 7-day velocity × days remaining` |
| pace ratio | `actual cumulative / expected cumulative` |
| risk status | `ahead` ≥ 1.10; `on pace` ≥ 0.90; otherwise `at risk`; missing ratio is `no data` |
| engagement rate | `(reactions + comments + reposts) / impressions` |
| save rate | `saves / impressions` |
| send rate | `sends / impressions` |
| comment rate | `comments / impressions` |
| repost rate | `reposts / impressions` |
| profile-view rate | `profile views from content / impressions` |
| follow conversion | `followers gained from content / impressions` |
| profile-to-follow | `followers gained from content / profile views from content` |
| reach frequency | `impressions / members reached` |
| tail ratio | `72h impressions / 24h impressions` for one post |
| qualified reaction rate | `ICP-match yes / all classified interactions` |

Format, day, ICP, hook, and proof-type rollups expose aggregate impressions, normalized numerator rate, and sample size. The interface labels `n < 3` as a tiny sample.
