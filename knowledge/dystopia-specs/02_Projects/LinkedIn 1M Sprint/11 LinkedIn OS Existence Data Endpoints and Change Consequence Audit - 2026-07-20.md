---
tags: [linkedin, architecture, integration-audit, data-contract, endpoints, compute, jay-extension]
created: 2026-07-20
updated: 2026-07-20
status: active-current-audit
repository: /Users/vedantswami/Documents/Linkedin-ved
verified_commit: 0e41dd2
---
# LinkedIn OS Existence, Data Endpoints and Change Consequence Audit — 2026-07-20

## Executive verdict

The system is a **credible, tested, local operating application** for one evidence-to-content-to-measurement loop.

It is not yet:

- a deployed SaaS;
- a durable unattended service;
- a fully connected LinkedIn account;
- a live autonomous studio;
- a production data warehouse;
- a connected multi-platform agent fleet;
- proof that the 10,000-follower or 1,000,000-impression targets have been reached.

The defensible description is:

> Locally production-ready for a human-operated learning cycle; not production-infrastructure ready and not autonomous-studio ready.

## Simple operating flow

```text
Vedant source + owned proof + governed market evidence
→ exactly 3 TOFU/MOFU/BOFU routes
→ human champion selection
→ human final edit and approval
→ asset specification
→ human creates/approves actual asset
→ manual LinkedIn publication
→ canonical post URL + publication time + optional confirmed URN
→ immutable published snapshot
→ owner analytics/imported checkpoint
→ owner-supplied or approved comments/outcomes
→ bounded next decision
→ decision-safe Dystopia retention
```

# 1. What exists and works locally

## Application foundation

- React 19, TypeScript, Vite local application.
- Nine principal operator routes.
- Schema-v7 browser workspace.
- `localStorage` state persistence.
- IndexedDB media storage.
- DEMO/REAL separation.
- Versioned JSON export/restore.
- Redacted default export and explicitly warned private full backup.
- Git baseline and rollback history.

## Owner source and content workflow

- Exact 44-question interview UI.
- Answer correction while retaining stable source identity.
- Canonical 44-record owner packet in Dystopia.
- Exactly three materially different route generation from the current adaptive funnel mix; no forced TOFU/MOFU/BOFU trio.
- One required reference plus explicit Vedant source.
- Brand pillar, audience/ICP, promised value, funnel stage and distribution goal.
- Hook, retention, Value Gate, Humanity Check, proof and CTA judgments.
- Human-only champion selection.
- Final-copy and approval gates.
- Manual publication boundary.

## Publication identity and attribution

- `Posted` requires a canonical public LinkedIn post URL.
- Publication timestamp is retained.
- Optional official post identity accepts only confirmed:
  - `urn:li:share:*`
  - `urn:li:ugcPost:*`
- First-publication creative is frozen.
- Later draft edits cannot silently rewrite the creative attributed to the result.
- Linked experiments move into measurement.
- Schedule state is updated.

## Owner analytics and response

- Canonical CSV import.
- XLSX import using the canonical header contract.
- Atomic rejection when any supplied row is invalid.
- Duplicate snapshot skipping.
- Null preservation: unknown is not zero.
- Checkpoints: `1h`, `6h`, `24h`, `72h`, `7d`, `manual`.
- Per-post measurement queue.
- Delivery, resonance, profile/qualified movement and human response are separated.
- Owner-pasted comments bind to posts.
- Comments can be classified by reaction type, ICP fit and conversion event.
- Owner replies can be excluded from audience-response rates.
- Account-local next-action rules include sample-size and non-causality warnings.

## Supported exact post snapshot fields

```text
post_url
published_at
captured_at
checkpoint
funnel_stage
brand_pillar
impressions
members_reached
reactions
comments
substantive_comments
reposts
saves
sends
link_clicks
profile_views
followers_gained
video_plays
video_viewers
video_watch_ms
non_follower_reach
```

“Exact” means source-reported value preserved with identity, time and provenance. It does not mean LinkedIn's estimate is metaphysically exact.

## Asset Director

The app produces an executable **asset specification**, not the actual finished media:

- treatment;
- dimensions;
- allowed proof;
- headline;
- panel/scene outline;
- art direction;
- production prompt;
- alt text;
- QA list;
- target filename;
- fabrication boundary.

Supported treatment contracts:

- text/no asset;
- annotated artifact;
- native carousel;
- vertical video.

## Research and Dystopia bridge

- Fixed internal endpoint: `GET /api/radar/latest`.
- Fixed file: `data/inbox/latest-market-radar.json`.
- Full packet validation before mutation.
- Radar import receipts.
- No draft, approval or publishing side effect from Radar sync.
- Chromium folder permission can write Resource Graph artifacts to Dystopia.
- Exact owner analytics and third-party comment text are excluded from the general Dystopia graph.
- Dystopia receives counts and decision-safe synthesis.

## Current verification

Live rerun on 2026-07-20:

```text
Git branch:            main
Verified commit:       0e41dd2
Worktree:              clean
Vitest:                16 files · 99/99 passed
Source registry:       schema 2 · 5 active · 13 gated · 18 total
Production build:      passed · 1,785 modules
Chromium lifecycle:    3/3 passed
Production npm audit:  0 vulnerabilities
git diff --check:      passed
JS bundle:             599.08 kB · 179.22 kB gzip
```

The bundle still triggers Vite's `>500 kB` warning.

# 2. Exists, but only as a local or partial connection

## LinkedIn official analytics connector

Implemented local app endpoints:

```text
GET  /api/linkedin/status
POST /api/linkedin/sync?startDate=YYYY-MM-DD&endDate=YYYY-MM-DD
POST /api/linkedin/post-sync?postUrn=...&startDate=YYYY-MM-DD&endDate=YYYY-MM-DD
```

The local Vite middleware can call:

```text
GET https://api.linkedin.com/rest/memberCreatorPostAnalytics
GET https://api.linkedin.com/rest/memberFollowersCount?q=me
```

It handles:

- explicit date windows;
- inclusive start/exclusive end semantics;
- post-URN validation;
- ten post metric types;
- partial metric failures;
- null preservation;
- separate follower permission;
- API version header;
- server-environment token boundary.

It is **not connected** because no approved token/scopes were verified in this audit.

## Scheduler

The due-post scheduler exists and selects no more than five posts per browser cycle.

It is not a durable worker. It runs only when:

```text
browser app is open
+ state says LinkedIn is connected
+ sync is due
```

It has no server cron, queue, account lease, durable retry ledger or token-refresh service.

With all scopes active, one due cycle can issue up to:

```text
10 member metric requests
+ 1 follower-count request
+ 5 posts × 10 metric requests
= 61 LinkedIn API requests
```

## 44 answers

- **Exists:** validated 44-record owner-source packet in Dystopia.
- **Does not automatically exist inside app state:** there is no general Dystopia/Hermes result importer.
- **Not authorized for publishing by default:** content and publication authorization remain false.

## Dystopia sync

- App → Dystopia export exists after browser folder permission.
- It writes Markdown, graph JSON, media and a Hermes inbox.
- Dystopia → app automatic reconciliation does not exist.
- Hermes outputs do not directly mutate browser state.
- The one inbound bridge is the fixed Radar packet.

## Event and decision displays

- The Command Center has a post log derived from current content records.
- Import receipts exist for analytics and Radar.
- Experiment records retain hypotheses, decisions and learning.
- Git and Dystopia run receipts retain implementation evidence.

But there is no append-only universal event/audit ledger for every click, model decision, import, state mutation and policy check.

# 3. Data/permission-gated

## LinkedIn owner analytics

Immediate compliant route:

```text
LinkedIn Analytics & tools
→ select date range
→ export combined post analytics XLSX
→ retain original workbook + digest
→ map workbook schema
→ import normalized checkpoints
```

The actual Vedant workbook is still needed before raw LinkedIn-export compatibility can be claimed.

## Official LinkedIn API

Needs:

- LinkedIn developer application;
- Community Management API approval;
- three-legged member OAuth;
- `r_member_postAnalytics`;
- `r_member_profileAnalytics` for follower count;
- confirmed post URNs;
- secure token storage and refresh;
- durable backend worker for unattended operation.

## LinkedIn connections

Official restricted endpoint:

```text
GET https://api.linkedin.com/v2/connections?q=viewer&start=0&count=50
scope: r_1st_connections
```

Official boundary:

- restricted to approved developers;
- only the authorizing member's first-degree connections;
- no second-degree browsing;
- privacy settings apply;
- default response is Person URNs;
- first/last name decoration is possible where permitted;
- total count is returned in `paging.total`.

This endpoint is not implemented in the current app.

## LinkedIn comments/reactions

Restricted comments read path:

```text
GET https://api.linkedin.com/rest/socialActions/{shareUrn|ugcPostUrn|commentUrn}/comments
```

Relevant member read scope:

```text
r_member_social_feed
```

LinkedIn states that member read access is restricted to select developers. The current app therefore uses owner-pasted comments and does not claim automatic comment access.

## Demographics and Premium analytics

Needed before implementation:

- actual export/workbook fields;
- aggregate demographic dimensions offered to Vedant's account;
- minimum-population/privacy thresholds;
- mapping for job title/function, seniority, industry, location, company and company size when present;
- explicit separation between post-viewer demographics, follower demographics and profile-viewer demographics;
- schema-drift quarantine.

No completed Premium CTA/demographic importer exists.

# 4. Genuinely missing

- Finished PNG/PDF/MP4 production pipeline.
- General Hermes result-return bridge.
- Automatic import of the 44-source packet into browser state.
- Real Creator Analytics golden workbook fixture.
- Premium CTA/demographic mapping.
- Encryption for browser-local owner analytics/private backups.
- Hosted backend and database.
- Login, roles and multi-device sync.
- Secure OAuth token lifecycle.
- Durable background analytics scheduler.
- Universal append-only audit/event ledger.
- Dedicated qualified-conversion/CRM workflow.
- Real server-side LLM gateway inside the product.
- Account-local evidence corpus large enough for strong learning.
- Causal learning/experimentation engine.
- Rights/retention/deletion enforcement jobs.
- Automatic collector implementations for every allowed source.
- Simpler one-viewport Content Studio.
- Code splitting/lazy loading.
- Jay extension source, schema, tests, export fixture and adapter.

# 5. Intentionally absent

These should not be described as bugs:

- automatic LinkedIn publishing;
- automatic comments;
- automatic reactions;
- automatic DMs;
- automatic connection requests;
- session-cookie extraction;
- private endpoint reversal;
- LinkedIn scraping fallback;
- fabricated URNs;
- fabricated metrics;
- invented first-person stories;
- machine-only champion approval;
- model authority to change privacy/publication permissions;
- causal claims from correlation.

# 6. Reconciliation with Codex's verdict

## Correct

Codex correctly identified that the local joins are closed:

```text
post identity
→ frozen published creative
→ checkpoint outcome
→ human response
→ next decision
```

It is also correct that:

- generation is capped at three routes;
- Posted requires canonical identity;
- snapshot import is atomic/idempotent;
- Performance has a due-measurement queue;
- comments bind to posts;
- Asset Director specifies but does not fabricate media;
- exports redact owner analytics/comments by default;
- the Hermes operating contract exists;
- 99/99 and 3/3 passed at commit `0e41dd2`.

## Requires narrower wording

### “Five source families are automated”

More accurate:

> Five source families are approved on the automatic-acquisition allowlist. The app itself does not contain five autonomous collectors; it imports a local Radar packet produced outside the app.

### “Due-post scheduler is wired”

True, but it is a browser lifecycle effect, not a durable unattended service.

### “Locally production-ready”

True for a human-operated local loop. False if interpreted as deployed, authenticated, multi-device, encrypted or unattended production infrastructure.

## Now stale

### “Completed 44 answers are missing”

The canonical packet now exists and is validated in Dystopia. Automatic app ingestion and per-record publication authorization remain missing.

# 7. LinkedIn data touchpoints that matter

## A. Account/profile identity

Needed:

- canonical profile URL;
- member/person URN when officially available;
- account timezone;
- current follower baseline;
- current connection total;
- current Headline/About/Experience/Featured/CTA as owner-supplied snapshots;
- snapshot time and provenance.

Why it matters:

- profile conversion;
- follower pace;
- identity consistency;
- URL/URN mapping;
- account isolation.

## B. Published-post identity

Required per post:

- internal post ID;
- canonical LinkedIn URL;
- confirmed share/ugcPost URN when available;
- publication timestamp;
- frozen final text;
- content format;
- media filename/hash;
- funnel stage;
- brand pillar;
- ICP;
- promised value;
- hook and proof type;
- experiment/hypothesis ID.

The app owns the strategic dimensions. LinkedIn owns the platform identity and measurements.

## C. Delivery metrics

- impressions;
- distinct members reached;
- in-network percentage/count when available;
- out-of-network percentage/count;
- video plays/viewers/watch time;
- checkpoint and date window.

## D. Resonance metrics

- reactions;
- comments;
- substantive comments after human review;
- reposts;
- saves;
- sends;
- dwell/watch proxies when officially supplied.

## E. Movement/conversion metrics

- link clicks;
- profile views from content;
- followers gained from content;
- connection requests or accepted connections attributable only when a valid source exists;
- website sessions with UTM/post identity;
- repository visits;
- DMs;
- meetings/conversations;
- applications/recruiter signals;
- collaborations;
- company inquiries.

Most qualified outcomes need manual confirmation or a connected CRM/site analytics path. LinkedIn reach alone is not business value.

## F. Comments and human response

Useful fields:

- post ID/URN;
- comment ID/URN;
- text;
- creation/edit time;
- parent comment;
- owner-authored flag;
- reaction/like count;
- reaction type;
- ICP match;
- conversion event;
- review time;
- provenance;
- deletion/tombstone key.

Names/profile identities should not enter model context by default. Aggregate the theme unless a named relationship is operationally necessary.

## G. Followers, connections and audience quality

The minimum useful layer is:

- follower total over time;
- follower gains from content;
- connection total over time;
- new-connection delta;
- aggregate role/company/industry/seniority/location mix where legally and technically available;
- ICP match distribution;
- explicit target-relationship list supplied by Vedant.

The system does **not** need to retain every connection's full profile to improve content. Full-network extraction creates privacy, security and compute cost with weak incremental value.

# 8. Jay extension integration contract

## Current status

```text
owner says Jay-specific extractors exist: yes
exact Jay-specific path/fixture identified: no
connected to LinkedIn OS: no
accepted schema/adapter: no
compliance review: no
```

A broader filesystem sweep found a separate legacy repository at `/Users/vedantswami/Documents/autonataL`. It contains:

- `connector-extension/manifest.json`: **Agent Siu - Session Sync**, with LinkedIn cookie permission and a stated purpose of copying LinkedIn session cookies;
- `connector-extension/lib/session.js`: collects LinkedIn cookies and posts them to an account-session endpoint;
- `worker-extension/manifest.json`: **Connection Worker**, with cookies, scripting, web-request and broad host permissions;
- `worker-extension/content_scripts/linkedin/pipeline.js`: actions for posting, commenting, DMs, connecting, people search and search-result scraping;
- development control-plane caps of `999` for connects, DMs, profile views and posts.

This may or may not be Jay's work. It is not the passive extractor described by the owner and is not an acceptable connector for this product in its current form. If these are the components Vedant meant, they require separation and redesign rather than direct combination.

## Policy conflict

The current product contract prohibits LinkedIn DOM/browser-extension extraction. If the extensions scrape authenticated pages, copy cookies/tokens or call undocumented private APIs, they cannot be merged into the approved data path.

Possible bounded path:

```text
owner explicitly triggers local export
→ no cookie/token export
→ no private endpoint reversal
→ no engagement automation
→ raw packet retained locally and encrypted
→ lower-trust provenance
→ schema validation/quarantine
→ normalized import
→ never overrides official API/native export
```

The exact extension code and LinkedIn terms still decide whether this path is acceptable.

## Required envelope for every extension run

```text
schema_version
extractor_name
extractor_version
run_id
account_profile_url
acquisition_method
started_at
finished_at
browser_version
source_page_types
rows_seen
rows_emitted
rows_rejected
payload_sha256
schema_sha256
errors[]
permissions_used[]
contains_personal_data
contains_owner_analytics
retention_class
```

## Post extractor packet

```text
post_url
post_urn_or_null
activity_urn_or_null
author_profile_url
is_owner_post
published_at
edited_at_or_null
captured_at
post_text
content_format
media_descriptions[]
visible_public_metrics{}
owner_only_metrics{}
checkpoint_or_window
source_page_type
source_screenshot_hash_or_null
row_digest
```

Critical split:

- other people's visible post data = public-reference observation;
- Vedant's authenticated analytics = owner-private observation;
- LinkedIn native export/API = higher authority than extension extraction.

## Connection extractor packet

Raw private packet, if permitted:

```text
connection_urn_or_null
profile_url
name
headline_or_role
company
location
connected_at_or_null
captured_at
source_page_type
row_digest
deletion_key
```

Default normalized output should be smaller:

```text
snapshot_date
total_connections
new_connections_since_prior
role_distribution
company_distribution
location_distribution
icp_match_yes_no_unknown
target_relationship_ids_explicitly_approved_by_vedant
```

Do not put the full connection list into Dystopia, LLM prompts or portable backups by default.

## Adapter acceptance tests

1. Correct and wrong account identity.
2. Empty, partial and malformed exports.
3. Duplicate rows and repeated runs.
4. Edited/deleted post handling.
5. Null versus zero.
6. Public versus owner-private field separation.
7. Payload and row digests.
8. Schema drift quarantine.
9. No cookie/token fields.
10. No direct writes into app state before validation.
11. Official/native data precedence.
12. Redacted Dystopia/export behavior.
13. Deletion propagation.
14. Large-export memory and runtime bound.

# 9. External platform/API map

## Active allowlist—not proof of app-native collectors

### LinkedIn first-party

- Input: official Help, Engineering, News and policy pages.
- Connection: public web monitoring.
- Need from Vedant: none.
- Boundary: no member/profile scraping.

### Research papers

- Input: arXiv, DOI/publisher metadata, methods, results, version/withdrawal state.
- Connection: public APIs/web.
- Need from Vedant: none unless paywalled source rights are involved.

### GitHub

Useful official REST/GraphQL families:

- repositories/search;
- releases;
- issues;
- pull requests;
- commits;
- topics/languages;
- owner-authorized traffic views/clones/referrers.

Need from Vedant:

- optional GitHub token for higher rate limits/private or owner traffic;
- exact owner repositories;
- publication permission for private proof.

### Hacker News

Official Firebase API:

- top/new/best/ask/show/job story IDs;
- item by ID;
- user by ID;
- max item;
- changed items/profiles.

Algolia API can support search. No owner credential is normally required.

### Company primary sources

- docs;
- changelogs;
- status pages;
- company blogs;
- RSS/Atom/sitemaps.

Need: allowlisted domains and change-detection receipts.

## Permission/manual-gated

### Product Hunt

Official endpoint:

```text
POST https://api.producthunt.com/v2/api/graphql
```

Auth:

```text
https://api.producthunt.com/v2/oauth/authorize
https://api.producthunt.com/v2/oauth/token
```

Useful data:

- posts/launches;
- topics/categories;
- makers;
- taglines/descriptions;
- launch date;
- votes/comments as attention signals;
- related products;
- exact source URL.

Critical boundary: Product Hunt's documentation says the API must not be used commercially by default; business use requires contacting Product Hunt. Do not scrape around this gate.

### Reddit

Needs approved OAuth/API or licensed/research access. Useful fields:

- subreddit;
- post ID/URL/title/body/date;
- score/comment count as contextual attention only;
- comment IDs/text/date;
- deletion status;
- search/query;
- deidentified pain, workaround, objection and intent themes.

Do not build user dossiers. Deletions must propagate. No scraping fallback.

### Stack Exchange

Official API examples:

```text
/2.3/search/advanced
/2.3/questions
/2.3/answers
/2.3/tags
```

Retain quota and `backoff`. Adapted user content may require CC BY-SA attribution, link, change indication and share-alike handling.

### Software reviews

G2/Capterra and similar platforms need a license or bounded manual research. No systematic scraping or recreated review database.

### Jobs

Prefer official company career pages, ATS APIs/feeds or licensed job sources. Retain listing ID, role, company, date, location, skills, status and source. Listings are demand signals, not proof of a filled budget.

### RSS/newsletters

Connect feed URLs and owner-authorized subscriptions. Retain metadata, source link, date and bounded evidence—not full republication.

### Long-form media

- YouTube Data API for public channel/video/comment metadata.
- YouTube Analytics API with owner OAuth for owned-channel metrics.
- Podcast RSS for episode metadata.
- Publisher-provided/licensed transcripts only.

### Public social/X

Use the official X API and approved plan. Useful later:

- post/user identity;
- public and owner-authorized metrics;
- mentions/replies;
- follower/following snapshots where permitted;
- publication receipts.

No session-cookie/private endpoint extraction.

### Search trends

Use approved/public trend surfaces as relative-interest priors. Relative search interest is not buyer intent or market size.

### Google Search Console

Owner OAuth. Important endpoint:

```text
POST /webmasters/v3/sites/{siteUrl}/searchAnalytics/query
```

Useful fields:

- query;
- page;
- country;
- device;
- date;
- clicks;
- impressions;
- CTR;
- average position.

This can connect LinkedIn content to owned-site discovery only when links/UTMs and dates are retained.

## Future channel adapters

### Instagram

Professional-account/Instagram API access, media identity, publication time, reach/impressions/plays, interactions, saves/shares/comments, profile actions and follower snapshots where officially supported.

### YouTube

Channel/video IDs, content metadata, impressions, click-through rate, views, unique viewers, watch time, retention, subscribers gained/lost, traffic sources and comments. Owner analytics requires OAuth.

### TikTok

Use approved Display/Content Posting/Research or business analytics interfaces appropriate to the use case. Keep public observation separate from owner analytics. Do not treat the Research API as a commercial content-growth shortcut.

### X

User/post IDs, public and owner metrics, follower snapshots, replies/mentions and content identity through the official API. Keep publication human-controlled unless Vedant later makes a separate explicit authorization decision.

# 10. What Vedant must manually connect or supply

## Needed now for one real LinkedIn cycle

1. Confirm the local workspace is marked REAL.
2. Enter current follower baseline and current follower count.
3. Bring the 44 owner packet into the working source path through a reviewed import/manual selection.
4. Attach proof to one chosen claim/story.
5. Choose one of exactly three routes.
6. Final-edit and approve one post.
7. Produce/approve the actual asset if non-text.
8. Publish manually.
9. Paste the canonical post URL and publication time.
10. Add a confirmed URN only if officially known.
11. Export Creator Analytics XLSX or fill the canonical checkpoint file.
12. Paste/review relevant comments and qualified outcomes.
13. Record one next experiment decision.

## Needed for official LinkedIn automation later

- developer application;
- Community Management approval;
- member OAuth consent;
- approved scopes;
- secure token store;
- confirmed post mapping;
- durable worker;
- refresh/revocation handling.

## Needed from Jay

- extension source folders;
- manifest files;
- exact permissions;
- acquisition method;
- one redacted connection export fixture;
- one redacted owner-post export fixture;
- one redacted public-reference export fixture;
- schema and version;
- tests/build receipt;
- statement of whether cookies, private endpoints, DOM automation or scrolling are used.

# 11. What happens when the website changes

## Code/UI change

```text
source file changes
→ dev server hot-reloads or production build must be rebuilt
→ browser executes new logic after reload
→ existing local data remains unless migration/reset changes it
```

A code edit does not automatically change LinkedIn, Dystopia or previously published content.

## Existing browser data

Current canonical app state lives at:

```text
localStorage key: linkedin-1m-sprint-state
media: IndexedDB
```

Consequences:

- clearing browser storage can delete the local workspace;
- using a different origin/port/browser profile can show a different workspace;
- a code change can reinterpret old data through new calculation logic;
- schema changes need migration and version tests;
- state validation is currently version-based and structural, not a full deep cryptographic ledger;
- private local analytics are not encrypted.

## Published records

The frozen published snapshot protects creative attribution. UI or draft changes should not rewrite the original creative.

However, changing scoring/aggregation code can change the **current interpretation** of the same metrics. That is why decision-rule versions and receipts are needed.

## Dystopia

Dystopia changes only when:

- Hermes writes a note/artifact;
- the user explicitly runs app → Dystopia folder sync;
- another approved process writes the fixed Radar packet or governed artifacts.

The website does not continuously watch every Dystopia file. A Dystopia note does not automatically mutate browser state.

## LinkedIn

Nothing in the local app changes LinkedIn until Vedant manually publishes or explicitly authorizes a future official write integration. Current analytics paths are read-only.

## Git and deployment

- uncommitted code affects only the working tree;
- a commit creates a rollback point;
- a deployed build would require an explicit deployment path, which does not exist yet;
- passing fixture tests proves local behavior, not real account permissions or outcomes.

# 12. Hermes and Codex decisions, logs and consequences

## Authority order

```text
owner instruction/authorization
→ canonical Dystopia operating truth
→ implemented code and schemas
→ verified run/test receipts
→ agent recommendation
```

A confident Codex or Hermes paragraph is not product truth by itself.

## What currently persists

- Git commits and diffs.
- Test/build outputs when written into receipts.
- Dystopia run receipts and architecture notes.
- App state records.
- Analytics import receipts.
- Radar import receipts.
- Experiment decisions/learnings.
- Frozen published snapshots.
- Session history in Hermes.

## What does not yet persist as a universal audit trail

- every agent prompt and model response tied to a product object;
- every state mutation with before/after hashes;
- every policy rule used for each candidate;
- every import's immutable raw file digest;
- every API request/response digest;
- compute tokens/cost per decision;
- model/version/prompt hash for every generated route;
- supersession/revocation of every decision.

## Required future decision receipt

```text
decision_id
object_id
actor: vedant | hermes | codex | rule_engine
actor_version
input_ids[]
input_digest
policy_version
model_or_rule_version
proposal
human_decision
reason
created_at
supersedes_decision_id
external_side_effects[]
verification_run_id
compute_calls
input_tokens
output_tokens
estimated_cost
wall_time_ms
```

Agent recommendations should remain proposals until Vedant or an explicit policy authorizes the transition.

# 13. Compute-control architecture

## Current compute profile

The app is mostly deterministic TypeScript and therefore cheap. Main current costs are:

- browser render and localStorage serialization;
- XLSX parsing;
- full Dystopia graph/file export;
- browser tests/builds;
- future LinkedIn API calls;
- external Hermes research.

No LLM runs inside the app today.

## Current inefficiencies to fix before scale

- all app state is serialized to localStorage after every state change;
- Dystopia sync rewrites broad file sets rather than only changed records;
- browser-open LinkedIn sync can fan out to 60–61 requests;
- no central rate-limit/backoff/circuit-breaker ledger;
- no incremental embedding/index because no production model layer exists;
- 599 kB JavaScript bundle is not split.

## Compute rules

### Event-driven, not continuous

Run intelligence only on:

- new/changed source;
- approved route request;
- selected champion;
- new checkpoint;
- reviewed comment/outcome;
- explicit operator request.

Do not continuously regenerate the same analysis.

### Cache by immutable digest

```text
cache_key = source_digest + policy_version + prompt_version + model_version
```

Same inputs return the retained result. Changed inputs create a superseding result.

### Model ladder

- deterministic code for validation, dedupe, aggregation and routing;
- small/cheap model for extraction/classification;
- larger model only for bounded synthesis or difficult judgment;
- media model only after champion selection;
- no video render before final script/asset approval.

### Hard budgets

Per content cycle:

- exactly three routes;
- one champion;
- maximum one heavy synthesis after owner selection;
- maximum one asset-generation job unless QA fails for a recorded reason;
- bounded retries;
- no whole-vault context dump;
- retrieve only cited source packets and necessary proof.

Per data cycle:

- incremental cursor/ETag/date window;
- no full historical refetch without explicit backfill job;
- checkpoint only due posts;
- per-platform concurrency cap;
- `429` honors `Retry-After`;
- unchanged packets do not re-enter synthesis.

### Storage/retention

- raw owner data encrypted and separated;
- normalized metrics retained long-form;
- public evidence tombstoned on deletion/correction;
- derived caches expire or are invalidated by source digest;
- connection records aggregated unless a named relationship is explicitly operational.

### Compute receipt

Every agent/collector run should retain:

```text
run_id
trigger
input_count
changed_input_count
cached_count
network_calls
model_calls
input_tokens
output_tokens
estimated_cost
wall_time
records_written
errors
next_allowed_run_at
```

## Practical compute target

The default daily loop should be:

```text
one incremental research packet
+ due LinkedIn checkpoints only
+ zero LLM call when nothing changed
+ one small-model classification batch when data changed
+ one larger synthesis only when Vedant asks to create/decide
```

# 14. Immediate order of work

Do not add dashboards.

```text
1. Review/import one real owner source from the completed packet.
2. Attach one proof artifact.
3. Generate exactly three routes.
4. Select and finalize one.
5. Produce one real asset if needed.
6. Publish manually.
7. Record URL/time/URN if known.
8. Import one truthful checkpoint.
9. Review comments and qualified outcomes.
10. Record one next decision.
11. Then inspect Jay's extension source and fixtures.
12. Only after acceptance, build a quarantined adapter.
```

## Source links

- [LinkedIn Combined post analytics](https://www.linkedin.com/help/linkedin/answer/a701208)
- [LinkedIn Member Post Statistics](https://learn.microsoft.com/en-us/linkedin/marketing/community-management/members/post-statistics?view=li-lms-2026-06)
- [LinkedIn Member Follower Statistics](https://learn.microsoft.com/en-us/linkedin/marketing/community-management/members/follower-statistics?view=li-lms-2026-06)
- [LinkedIn Connections API](https://learn.microsoft.com/en-us/linkedin/shared/integrations/people/connections-api)
- [LinkedIn Comments API](https://learn.microsoft.com/en-us/linkedin/marketing/community-management/shares/comments-api?view=li-lms-2026-03)
- [Product Hunt API 2.0](https://api.producthunt.com/v2/docs)
- [Official Hacker News API](https://github.com/HackerNews/API)
- [GitHub REST API](https://docs.github.com/en/rest)
- [Stack Exchange API](https://api.stackexchange.com/docs)
- [Google Search Console Search Analytics query](https://developers.google.com/webmaster-tools/v1/searchanalytics/query)
- [X API metrics](https://docs.x.com/x-api/fundamentals/metrics)
- [YouTube Analytics API](https://developers.google.com/youtube/analytics/reference)

## Related

- [[00 LinkedIn 1M Impression Sprint - Control Center]]
- [[06 Vedant OS Current Architecture and Missing Points - Easy Map]]
- [[08 Vedant Voice Source Packet - Ambition Identity Bank - 2026-07-19]]
- [[10 Helixar Proof-to-Product Compounding Roadmap - 2026-07-19]]
- [[06_Artifacts/LinkedIn 1M Sprint/Hermes/OPERATING CONTRACT]]
- [[04_Logs/Runs/LinkedIn Local Production Loop Hardening - 2026-07-19]]

#linkedin #integration-audit #data-endpoints #compute #change-management
