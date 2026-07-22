# Vedant OS — LinkedIn Control Room

> **V1 product freeze:** The product is a complete local learning loop—Source → Experiment → Publication → Analytics → Outcome Review → Decision—not a feature list. The primary V1 interface is chat plus one Excel/CSV operating ledger; this website is an optional local mirror/debug view, not a button maze Vedant must operate. See [`docs/V1_LEARNING_LOOP_CONTRACT.md`](docs/V1_LEARNING_LOOP_CONTRACT.md). Do not add channels, auth, workers, deployment, CRM, collectors, dashboards or agents until one real post produces an evidence-bound next experiment.

An internal-only, local-first operating system for LinkedIn content: references become patterns, patterns shape posts, and posted work becomes performance-backed memory without turning Vedant into the database.

The app stores its versioned workspace in browser `localStorage` and media in IndexedDB. Publishing remains manual, but one **Posted** action records the publish time and starts a once-daily, read-only LinkedIn analytics lifecycle when approved official access is configured. Credentials stay in the local server environment; there is no scraping or engagement automation.

## Run locally

Requirements: Node.js 20+ and npm.

```bash
npm install
npm run dev
```

Vite prints the local URL, normally `http://localhost:5173`.

The current reviewed local instance runs at `http://127.0.0.1:5188/` with:

```bash
npm run dev -- --host 127.0.0.1 --port 5188
```

## Verification

```bash
npm test
npm run build
npx playwright install chromium
npm run test:e2e
```

`npm run test:e2e` builds the production bundle first. The Playwright test serves those built assets through request interception, so it does not need a second local server. It verifies the full baseline → experiment → Posted lifecycle → dashboard → refresh → export loop, the source-to-value path, account-specific performance learning, all nine mobile screens, source-ledger usability, zero document overflow, downloads, persistence, and an empty browser-console error list.

In a restricted sandbox with an already-installed Chromium executable, the optional environment override is:

```bash
PLAYWRIGHT_CHROMIUM_EXECUTABLE=/absolute/path/to/chrome-headless-shell npm run test:e2e
```

## Screens

- Command Center: read-only sprint signals, an ordered **algorithm → Vedant source → evidence → audience/value → ship → learn** path with one best next action, a 12-week GitHub-style publishing contribution graph, a shipping-style post lifecycle, content ledger, responsibility map, and event log.
- Resource Graph: one-link reference intake, locked source facts, and an interactive source → common point → post → result → Dystopia canvas. Selecting any node highlights its direct lineage and opens a decision inspector; selecting a strategic connection can create the next source-linked draft.
- Experiments: seven-stage board, controlled variables, confounders, decisions, outcomes, links, and next-experiment memory.
- Content Studio: the only regular human review surface—start from a proven connection/reference/blank idea, explicitly attach Vedant Brain and external-evidence records, then edit persona, target audience, promised value, narrative, final words, images, approval, and one **Posted** confirmation. Every post shows a read-only semantic-match, format/signal hypothesis, measurement contract, and evidence boundary. System drafts and graph lineage stay read-only.
- Schedule: a 30-day publishing map and strategy-phase timeline. Humans map a post to a date; the system owns production state.
- Performance: a **Measure today** queue, exact checkpoint outcomes, checkpoint deltas, normalized algorithm/audience/ICP views, and account-specific delivery/resonance/qualified-movement decisions with sample-size and non-causality warnings.
- Audience & ICP: editable positioning, personas, ICPs, touchpoints, and value propositions with read-only system-classified public response.
- Knowledge / Vedant Brain: explicit raw thoughts, voice principles, proof, safe/banned claims, and feedback memory.
- Settings & Data: sprint configuration, DEMO reset, workspace mode, JSON backup/restore, owner `.XLSX`/CSV post-registry import with receipts, strict checkpoint CSV import, fixed local Evidence Radar inbox sync, and official LinkedIn connection status.

## Evidence Radar inbox

The **Sync latest radar** action reads only `data/inbox/latest-market-radar.json` through `GET /api/radar/latest`. The endpoint accepts no caller path or query parameters and performs no external collection. The browser validates the complete packet atomically, then upserts each wedge as a REAL `ResearchPacket` with exact source URLs, evidence boundaries, confidence and review date. Every successful sync stores a `RadarImportReceipt`; repeat syncs do not duplicate research packets.

Radar sync is research-only. It never creates first-person Vedant claims, drafts, posts, approvals, publication, comments, reactions or messages. Invalid packets mutate nothing.

## Source access control

`npm run validate:sources` reads Dystopia's schema-v2 external-source registry and fails when an automatically active source lacks acquisition, rights, privacy, attribution, retention, deletion, transformation, commercial-use or terms-review fields. The active automated allowlist is intentionally small: LinkedIn first-party pages, primary research papers, GitHub, Hacker News, and company-owned blogs/docs/changelogs. RSS/newsletters, Product Hunt, Reddit, Stack Exchange, reviews, social posts, owner analytics/comments and other restricted sources remain manual or permission-gated; scraping is never an activation fallback.

## Personal Brand Distribution Engine v2

- Configure the public profile URL while keeping public identity, indexed observations and owner analytics as separate evidence classes.
- Maintain editable brand pillars and a TOFU/MOFU/BOFU portfolio; ICP is optional targeting context.
- Answer the 44-question Vedant interview; every answer becomes explicit Vedant Brain source material.
- Turn one reference plus explicit Vedant source material into exactly three materially different, source-bound routes from the current adaptive funnel mix—never a forced TOFU/MOFU/BOFU trio.
- Compare readiness and evidence, choose one champion, rewrite final copy, approve and manually publish.
- Import exact owner post snapshots from the canonical CSV or an XLSX using the same headers, with canonical post identity, checkpoint timestamps, atomic validation, idempotency and receipts. Raw Creator Analytics workbook compatibility remains unclaimed until tested against Vedant's actual export.
- Separate delivery, resonance and qualified/profile movement before selecting the next action.

## Data behavior

- Preview records are deterministic and visibly labeled `DEMO`/`PREVIEW`; generated imagery lives in `public/assets` and is never presented as real LinkedIn performance.
- Starting/current follower counts begin as `needs_input` and are never invented.
- Unknown numeric analytics are `null`, not zero.
- Current sprint totals use only the latest cumulative snapshot for each post, so 1h/24h/72h checkpoints are not double-counted.
- Performance values are read-only in the product. When the approved connector is active, the newest automatic profile snapshot replaces demo totals in the headline cards.
- Owner-authorized comments can be bound to a post, reviewed for reaction type and ICP fit, linked to a qualified outcome, and marked as Vedant's own reply so it is excluded from audience rates.
- Clicking **Posted** requires a canonical public LinkedIn post URL and publication timestamp, accepts an optional verified post URN, freezes the creative, advances the linked experiment to measuring, marks its schedule item published, and schedules the next daily sync.
- JSON restore validates the versioned schema and asks for confirmation before replacing local state.
- Uploaded images and videos live in browser IndexedDB rather than `localStorage`, so large media does not corrupt the workspace record.
- After a one-time Chromium folder permission, Resource Graph mirrors Markdown, media, a decision-safe graph, an evidence-safe LinkedIn operating model, explicit Vedant Brain source notes, generated-post value paths, and a Hermes enrichment/blocker inbox into the Dystopia taxonomy.
- Dystopia output follows the vault taxonomy, but exact owner analytics and third-party comment text remain excluded from the general graph; it receives counts and decision-safe synthesis only.

See [the product operating contract](docs/PRODUCT_OPERATING_CONTRACT.md), [data model](docs/DATA_MODEL.md), [ingestion guide](docs/DATA_INGESTION.md), [gated API boundary](docs/LINKEDIN_API_ADAPTER.md), and [actual build receipt](docs/BUILD_RECEIPT.md).

## Hard boundaries

This prototype does not scrape LinkedIn, extract its DOM, use a browser extension, automate publishing/comments/reactions/DMs/connections, infer private demographic data, or claim access that has not been approved. No tokens, secrets, or credential inputs exist in the frontend or local storage. The local adapter activates only after a LinkedIn developer app has the required Community Management analytics approval and a member token is supplied server-side.
