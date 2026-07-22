# LinkedIn 1M / 10K Sprint — Algorithm Research and 30-Day Operating System

**Prepared:** 2026-07-18  
**Sprint start (editable):** 2026-07-18  
**Seed deadline (editable):** 2026-08-17  
**Target:** at least 1,000,000 post impressions and at least 10,000 total followers by the deadline  
**Repository:** `/Users/vedantswami/Documents/Linkedin-ved`

> This is an experimental operating system, not a promise that a platform outcome can be guaranteed. The sprint must optimize for both scale and audience quality. A million irrelevant impressions is not a successful personal brand.

## 1. The critical correction: do not call the live feed “360Brew” as a proven fact

The working assumption needs tightening.

- LinkedIn researchers described **360Brew V1.0**, a 150B-parameter decoder-only foundation model intended to consolidate 30+ ranking/recommendation tasks. The paper called it a **pre-production research model** and reported offline results.
- The arXiv record was later removed because the submitter did not have the right to agree to the license. That administrative removal does not prove the model is false, but it limits what can be verified from the paper.
- LinkedIn’s official March 12, 2026 engineering announcement says it is rolling out a new Feed stack using:
  1. a unified fine-tuned-LLM dual-encoder retrieval system; and
  2. a transformer-based Generative Recommender for sequential ranking.
- The official Feed article **does not name 360Brew**.

**Evidence-safe conclusion:** LinkedIn’s live Feed is now being rolled over to a more semantic, LLM- and transformer-based retrieval/ranking architecture. 360Brew is relevant research context, but “360Brew powers the current feed” should be labeled **unconfirmed/conflated**, not treated as settled platform fact.

This distinction matters because the product should learn from evidence rather than optimize around marketer folklore.

## 2. What the current Feed actually does — official evidence

### 2.1 Candidate retrieval: semantic author–post–member matching

LinkedIn’s new retrieval system turns member and post information into prompts and fine-tuned LLM embeddings. It can connect professionally related concepts even when keywords do not match.

Signals disclosed by LinkedIn include:

- member profile information: industry, experience, skills, geography, headline, company;
- post information: content, format, author profile/company/industry, article metadata;
- popularity and engagement-rate features represented as percentiles;
- recency and affinity features;
- member interaction history;
- new post creation and changing engagement, refreshed within minutes.

The system uses a dual encoder and nearest-neighbor retrieval to select likely candidates from millions of posts. This improves discovery beyond the immediate social graph and helps cold-start users/posts.

### 2.2 Ranking: sequence, trajectory, and predicted actions

LinkedIn’s Generative Recommender models more than 1,000 historical interactions as an ordered sequence rather than scoring each post in isolation.

The official article explicitly names:

- long dwell;
- like;
- comment;
- share;
- click;
- skip;
- member/post affinity and profile context;
- changing interests during and across sessions.

The ranking head routes passive tasks (click, skip, long dwell) and active tasks (like, comment, share) separately while sharing the same sequence representation.

### 2.3 Freshness

Post prompts, member prompts, embeddings, and GPU indices are updated near-real-time. New posts and posts gaining traction can be refreshed within minutes. The system balances recency with relevance rather than using a fixed “golden hour” rule.

### 2.4 Quality and spam controls

LinkedIn and Sprout’s synthesis both point to suppression/removal of:

- fake engagement and engagement pods;
- reaction bait and chain-letter mechanics;
- repetitive, irrelevant comments/messages;
- misleading interaction prompts;
- spam or policy-violating content;
- unauthorized bots, scraping extensions, and automated engagement.

### 2.5 What LinkedIn has not disclosed

Do not pretend to know:

- exact signal weights;
- a universal first-hour threshold;
- a fixed sample size for initial distribution;
- that saves are worth a specific multiple of likes;
- exact hashtag penalties;
- exact comment-length multipliers;
- a universal best posting time;
- that one format is hard-coded to receive more reach;
- that profile–post “topic authority” is a single named score.

These may be useful hypotheses, but they belong in the experiment backlog, not the fact table.

## 3. Practical algorithm model for the sprint

```text
ELIGIBILITY
policy / spam / authenticity checks
        ↓
SEMANTIC RETRIEVAL
post meaning + author/profile context + member interests + recency + affinity + popularity
        ↓
SEQUENTIAL RANKING
what this member has engaged with, skipped, or explored over time
        ↓
LIVE RESPONSE
long dwell + click + reaction + comment + share + continued conversation + negative/skip signals
        ↓
REFRESH / EXPANSION / DECAY
embeddings and popularity/engagement context update within minutes; relevant posts can travel outside the network
```

**Operational implication:** optimize for a clear professional idea matched to a specific audience, then earn deeper behavior. Do not optimize for likes alone.

## 4. Content formats LinkedIn should be tested with

LinkedIn says no single format is automatically favored. Independent datasets still provide useful priors.

### Evidence caveat

Metricool and Socialinsider primarily analyze company pages. Their results cannot be transferred blindly to Vedant’s personal profile. Buffer’s frequency study is closer to creator behavior but remains observational. Use all external benchmarks as test priors.

| Format | External prior | Best use in this sprint | Core hypotheses to test |
|---|---|---|---|
| Native document / PDF carousel | Strongest engagement in multiple page datasets | Frameworks, audits, build breakdowns, checklists, evidence ledgers | More dwell, saves, sends, and qualified profile views |
| Multi-image / image + text | Strong reach/engagement prior; matches examples Vedant expects to collect | Visual proof, screenshots, before/after, system maps, direct-reference posts | Specific proof image raises non-follower reach and follower conversion |
| Native video | Growing usage; engagement can be strong, views have fluctuated in page data | Sharp founder/operator explanations, live build proof, reaction to a current shift | Human presence and retention improve trust and follow conversion |
| Text-only | Lowest average format benchmark but fastest to produce and best for testing ideas | Contrarian theses, founder scars, short mechanisms, questions with a real answer | Certain ideas win without visual production and can seed richer derivatives |
| Poll | Easy response but vulnerable to low-quality/reaction-bait behavior | Narrow research only when answer changes the next artifact | Good for ICP discovery, poor if used as empty reach bait |
| External-link post | Personal-profile datasets often show weaker reach | Distribution after native value is delivered; proof links when conversion matters | Native summary + optional link placement outperforms link-first copy |
| Article/newsletter | Longer shelf life and subscriber relationship | Weekly synthesis of validated ideas; not the daily reach engine | Consolidates authority and captures deeper readers |
| Comments on target accounts | LinkedIn now exposes comment impressions | Audience discovery and demonstrated thinking, never generic engagement | High-value comments create qualified profile discovery without automation |

### Default 30-day mix — starting prior, not a law

For 45–60 posts across 30 days:

- 30% image + text / multi-image proof;
- 25% native documents;
- 20% sharp text-only tests;
- 15% native video;
- 10% synthesis, newsletter, or controlled link experiments.

Only increase cadence if quality and operational capacity survive. Buffer’s 2M+ post analysis found higher frequency correlated with better per-post performance, with 2–5 posts/week as the sustainable starting band and higher bands helping when quality was maintained. The million-impression goal may require 1–2 posts/day during validated phases, but volume must follow evidence, not precede it.

## 5. Goal math and pace model

- 1,000,000 impressions / 30 days = **33,333 impressions per day**.
- At 30 posts: **33,333 impressions per post**.
- At 45 posts: **22,222 impressions per post**.
- At 60 posts: **16,667 impressions per post**.
- Gaining 10,000 followers from exactly 1M impressions would require **1.0% impression-to-follow conversion**. If 10K is a total-follower target rather than 10K new followers, the required delta must be calculated from the editable baseline.

The UI must ask for and store:

- starting follower count;
- target total follower count;
- start date and deadline;
- target impressions;
- actual impressions and followers;
- required daily pace from today, not only original daily pace;
- forecast based on trailing 3/7-day velocity;
- status: ahead / on pace / at risk / mathematically impossible at current velocity.

## 6. Separate “algorithm reaction” from “audience reaction”

### Algorithm / delivery reaction

These indicate distribution, not necessarily brand quality:

- impressions at +1h, +6h, +24h, +72h, +7d;
- members reached;
- impressions per reached member;
- velocity and acceleration/decay;
- non-follower reach when available in native analytics;
- tail ratio: 72h impressions / 24h impressions;
- distribution outside current network;
- comment impressions for high-value comments.

### Audience / resonance reaction

These indicate whether the content was worth consuming:

- reactions / impressions;
- comments / impressions;
- substantive comments / comments;
- reposts / impressions;
- saves / impressions;
- sends / impressions;
- link clicks / impressions;
- profile views from content / impressions;
- followers gained from content / impressions;
- followers gained / profile views from content;
- video watch time per play/viewer;
- human-coded reaction labels: agrees, disagrees, asks, shares experience, requests artifact, converts, irrelevant.

### Audience quality reaction

Raw scale can be wrong-audience scale. Track:

- target job functions/titles;
- seniority;
- industries;
- company size;
- named target accounts/communities;
- geography when relevant;
- ICP-match percentage from available demographic aggregates;
- number of target-person comments, follows, DMs, profile views, and conversations;
- value conversions: demo request, repository visit, application/recruiter signal, founder/operator conversation, collaboration request.

Do not store or infer private identities from aggregate demographics. Use public interactions and user-entered observations only.

## 7. Core derived metrics

Use consistent denominators and show them in tooltips.

```text
engagement_rate = (reactions + comments + reposts) / impressions
save_rate = saves / impressions
send_rate = sends / impressions
comment_rate = comments / impressions
repost_rate = reposts / impressions
profile_view_rate = profile_views_from_content / impressions
follow_conversion = followers_gained_from_content / impressions
profile_to_follow = followers_gained_from_content / profile_views_from_content
reach_frequency = impressions / members_reached
tail_ratio = impressions_72h / impressions_24h
qualified_reaction_rate = icp_qualified_interactions / all_classified_interactions
pace_ratio = actual_cumulative_impressions / expected_cumulative_impressions
```

Never silently treat zero as missing. Use null/unknown when data is unavailable.

## 8. Thirty-day experimental program

### Phase 1 — Wide map (Days 1–3)

Goal: establish baselines and map the possibility space.

- Capture current follower baseline and prior 30–90 day post metrics.
- Import every working-content example Vedant supplies.
- Classify by format, hook, mechanism, proof, target ICP, value delivered, CTA, and visible outcomes.
- Publish controlled baseline tests across text, image, and document formats.
- Record metrics at fixed checkpoints.

### Phase 2 — Segment (Days 4–9)

Goal: find which audience–problem–format combinations deserve depth.

Create experiment cells for each editable ICP/use case. Example fields:

- ICP and subsegment;
- urgent problem;
- value promise;
- proof available;
- belief to change;
- desired action;
- content format;
- distribution context;
- hypothesis and stop/continue rule.

Change one major variable per paired test where possible.

### Phase 3 — Niche (Days 10–18)

Goal: become unmistakably useful to the winning clusters.

- Direct-reference posts about specific systems, repositories, operators, companies, and mechanisms.
- Deep image/document proof.
- Follow-up posts that answer actual comments.
- Repurpose only validated ideas into richer formats.
- Kill low-quality reach even if impressions look attractive.

### Phase 4 — Piece together (Days 19–25)

Goal: infer the larger movement.

- Compare ICPs, topics, proof types, formats, hooks, and conversion behavior.
- Identify repeated audience questions and objections.
- Build a winner library and failure library.
- Forecast end-of-sprint results from trailing velocity.
- Allocate production toward validated high-upside cells without eliminating exploration.

### Phase 5 — Wide conquest (Days 26–30)

Goal: compound winners and decide the next territory.

- Ship the strongest integrated artifacts.
- Connect niche proof to a wider professional movement.
- Produce the sprint synthesis: what LinkedIn distributed, what people valued, who followed, and why.
- Set the next 30-day objective based on qualified audience growth, not vanity alone.

## 9. Experiment contract

Every experiment must contain:

- hypothesis;
- primary variable;
- controlled variables;
- ICP;
- use case/problem;
- value delivered;
- format;
- evidence/reference post(s);
- research packet(s);
- asset/image reference;
- draft and human-edited final copy;
- publish time;
- metric checkpoints;
- algorithm outcome;
- audience outcome;
- audience-quality outcome;
- decision: scale / iterate / hold / kill;
- next experiment generated from the learning.

Avoid attributing success to multiple changed variables. Tag confounders explicitly.

## 10. Content intelligence loop

```text
algorithm evidence
+ working-post examples
+ Vedant source material/thinking
+ ICP/problem map
        ↓
research packet (one strong packet may fuel up to three days)
        ↓
experiment hypotheses and controlled content variants
        ↓
human edit / approve / reject
        ↓
manual publishing
        ↓
1h / 6h / 24h / 72h / 7d metric capture
        ↓
algorithm-delivery analysis
+ audience-resonance analysis
+ ICP-quality analysis
        ↓
scale / iterate / hold / kill
        ↓
winner/failure memory and next experiments
```

The prototype must not “understand Vedant” by assumption. It must provide editable source banks for:

- raw thoughts;
- voice principles;
- lived evidence/scars;
- claims safe to make;
- banned claims;
- current positioning;
- personas;
- ICPs;
- user touchpoints;
- value propositions;
- reference posts and images;
- explicit approvals/rejections and feedback.

## 11. Data acquisition — compliant phased plan

### Phase A: works now, no credentials

1. **Manual entry** from each post’s native “View analytics” screen.
2. **CSV import** using the app’s documented schema.
3. **Screenshot evidence upload/reference** with human-entered metrics and provenance.
4. **JSON backup/export** for the entire local workspace.
5. Optional data-account archive import only after inspecting the actual archive fields; do not assume it includes all analytics.

LinkedIn’s native member analytics expose categories including discovery, profile activity, social engagement, link engagement, video/article performance, and viewer demographics. Availability windows differ by metric.

### Phase B: official API connector, only after access approval

LinkedIn now documents member analytics APIs:

- `memberCreatorPostAnalytics` with `r_member_postAnalytics`;
- `memberFollowersCount` with `r_member_profileAnalytics`;
- `memberCreatorVideoAnalytics` with `r_member_postAnalytics`.

Supported member-post metrics include:

- impressions;
- members reached;
- reactions;
- comments;
- reshares;
- post saves;
- post sends;
- link clicks;
- premium CTA clicks;
- followers gained from content;
- profile views from content.

Video metrics include plays of at least two seconds, unique viewers, and watch time. Member follower analytics include lifetime and daily time-bound counts.

However, these sit inside the vetted Community Management API program. A normal developer app must not assume it automatically receives the required scopes. Build the connector boundary now, but keep it disabled until LinkedIn approves access and OAuth is configured.

### What not to build

Do not build scraping, DOM extraction, automated engagement, automated comments, connection automation, or browser extensions that modify LinkedIn. LinkedIn explicitly prohibits crawlers, bots, browser plug-ins/extensions that scrape or automate the site, fake engagement, and tools intended to manipulate distribution. Account restriction/shutdown is a real risk.

## 12. Prototype UX and information architecture

The internal app should have these views:

1. **Command Center**
   - 30-day countdown;
   - impression and follower goal progress;
   - pace required vs actual;
   - trailing velocity forecast;
   - risk state;
   - today’s next actions.

2. **Working Content Library**
   - add URL, screenshot/image reference, visible metrics, post copy, format;
   - classify hook, mechanism, proof, ICP, value, CTA;
   - mark reusable pattern vs copied wording (copying wording is forbidden).

3. **Experiments**
   - backlog / planned / drafting / approved / published / measuring / concluded;
   - hypothesis, variables, ICP, value, research, asset reference, schedule;
   - scale / iterate / hold / kill decision.

4. **Content Studio**
   - editable draft and final copy;
   - human feedback fields;
   - source/thinking provenance;
   - claim/evidence checklist;
   - image reference/generation brief;
   - approval state;
   - copy-to-clipboard; no publishing automation.

5. **Schedule**
   - 30-day calendar/list;
   - changeable schedule from UI;
   - research packets mapped to up to three content days;
   - production checklist.

6. **Performance**
   - post metrics at checkpoints;
   - algorithm vs audience vs ICP reaction;
   - format/topic/ICP/hook comparison;
   - winner and failure cards;
   - data provenance badge per observation.

7. **Audience / ICP**
   - editable personas, ICPs, user touchpoints, value propositions;
   - audience demographic observations;
   - target-person interactions and conversion events;
   - qualified-audience score.

8. **Knowledge / Vedant Brain**
   - raw thoughts, evidence, positions, voice, banned claims, feedback and decisions;
   - every generated experiment must link to explicit source material.

9. **Settings & Data**
   - edit targets, dates, baseline;
   - CSV import/export;
   - JSON backup/restore;
   - integration status: Manual active, LinkedIn API gated;
   - no secrets in frontend/localStorage.

## 13. Prototype boundary

For v0:

- internal-only, local-first;
- React + TypeScript + Vite;
- browser localStorage persistence;
- responsive desktop-first UI;
- deterministic seed data clearly labeled DEMO;
- no auth;
- no backend;
- no LinkedIn scraping;
- no auto-posting;
- no engagement automation;
- no fake API data presented as live;
- no secrets.

The UI must remain easy to replace visually once Vedant gives Codex image context. Functional information architecture and data contracts matter now; final art direction comes later.

## 14. Source ledger

### Primary / official

1. LinkedIn Engineering — “Engineering the next generation of LinkedIn’s Feed,” 2026-03-12  
   https://www.linkedin.com/blog/engineering/feed/engineering-the-next-generation-of-linkedins-feed
2. 360Brew arXiv record, submitted 2025-01-27, later removed on license-authority grounds  
   https://arxiv.org/abs/2501.16450
3. LinkedIn Help — View post analytics for your content  
   https://www.linkedin.com/help/linkedin/answer/a525196/view-post-analytics-for-your-content
4. LinkedIn Help — View analytics for your comments  
   https://www.linkedin.com/help/linkedin/answer/a7436043
5. LinkedIn Help — Download your account data  
   https://www.linkedin.com/help/linkedin/answer/a1339364/downloading-your-account-data
6. LinkedIn Help — Prohibited software and extensions  
   https://www.linkedin.com/help/linkedin/answer/a1341387/prohibited-software-and-extensions
7. Microsoft Learn — Community Management API overview  
   https://learn.microsoft.com/en-us/linkedin/marketing/community-management/community-management-overview?view=li-lms-2026-06
8. Microsoft Learn — Member Post Statistics  
   https://learn.microsoft.com/en-us/linkedin/marketing/community-management/members/post-statistics?view=li-lms-2026-06
9. Microsoft Learn — Member Follower Statistics  
   https://learn.microsoft.com/en-us/linkedin/marketing/community-management/members/follower-statistics?view=li-lms-2026-06
10. Microsoft Learn — Member Video Statistics  
    https://learn.microsoft.com/en-us/linkedin/marketing/community-management/members/video-statistics?view=li-lms-2026-06
11. Microsoft Learn — Posts API and permission restrictions  
    https://learn.microsoft.com/en-us/linkedin/marketing/community-management/shares/posts-api?view=li-lms-2026-06
12. Microsoft Learn — Recent Marketing API changes, including new creator analytics metrics  
    https://learn.microsoft.com/en-us/linkedin/marketing/integrations/recent-changes?view=li-lms-2026-06

### Secondary / benchmark priors

13. Sprout Social — “How the LinkedIn Algorithm Works in 2026,” 2026-01-28  
    https://sproutsocial.com/insights/linkedin-algorithm/
14. Buffer — “How Often Should You Post on LinkedIn in 2026? Data From 2 Million+ Posts,” published 2025-08-28  
    https://buffer.com/resources/how-often-to-post-on-linkedin/
15. Buffer — “How LinkedIn’s Algorithm Works in 2026, According to the LinkedIn Team,” 2025-12-19  
    https://buffer.com/resources/linkedin-algorithm/
16. Metricool — 577,180-post 2025 LinkedIn study, 2025-04-08  
    https://metricool.com/linkedin-trends-study-2025/
17. Socialinsider — 2026 LinkedIn organic benchmark, based primarily on 2025 page data  
    https://www.socialinsider.io/social-media-benchmarks/linkedin

## 15. Decision summary

1. Build for **semantic relevance + deep professional value**, not a mythical single 360Brew hack.
2. Treat formats as experiment arms. Start with documents and image-led proof, but let Vedant’s own personal-profile data decide.
3. Separate distribution from resonance and resonance from ICP quality.
4. Use manual/CSV data capture immediately; design an official API adapter but do not claim access.
5. No scraping, engagement bots, or automated posting in the prototype.
6. Every draft remains human-editable and human-approved.
7. The loop is wide → segmented → niche → synthesis → wide again.
