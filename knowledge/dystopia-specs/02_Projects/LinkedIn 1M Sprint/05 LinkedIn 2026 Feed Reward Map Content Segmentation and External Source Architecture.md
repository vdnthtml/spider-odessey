---
tags: [linkedin, feed-sr, algorithm, content-reward-map, personal-brand, market-intelligence, evidence]
created: 2026-07-19
updated: 2026-07-19
status: active-research
---
# LinkedIn 2026 Feed Reward Map, Content Segmentation and External Source Architecture

## Purpose

This note answers five operating questions:

1. What does LinkedIn's current Feed actually optimize and reward?
2. What content appears to work in public datasets, and where do those claims stop?
3. How should Vedant directly segment content opportunities?
4. What information should Vedant supply through the 44-question interview and voice notes?
5. Which external sources feed the system, what signal does each contribute, and how is that converted into value?

> [!important] Scope boundary
> "Every article" cannot literally mean every webpage on the internet. This report covers the discoverable first-party LinkedIn Feed/creator/policy corpus, the linked production research, the major public benchmark datasets discovered in the search, and a misinformation ledger for high-ranking third-party claims. The corpus is dated 2026-07-19 and must be recaptured as LinkedIn changes.

Related:

- [[01 Vedant OS Website - Current Product and Behavior Map]]
- [[02 Vedant Personal Brand Distribution Engine - Strategy and Intake]]
- [[03 Vedant Voice and Thinking Interview]]
- [[04 Content Judgment Engine - Reward Hooks Value Humanity and Learning Map]]
- [[04_Logs/Runs/LinkedIn Daily Evidence Radar - 2026-07-19]]

Implementation repository:

`/Users/vedantswami/Documents/Linkedin-ved`

---

# 1. The direct answer: what LinkedIn rewards now

LinkedIn does not publish one universal creator score or one set of fixed content weights.

Its current production Feed is a personalized, multi-objective recommender. The public system should be understood as five distinct gates—not one “algorithm score”:

1. **Policy:** is the content allowed to remain on LinkedIn?
2. **Recommendation eligibility:** may allowed content travel beyond followers/connections?
3. **Retrieval:** does it become a candidate for this particular member?
4. **Feed SR ranking:** how relevant is it compared with the other retrieved candidates?
5. **Downstream business logic:** what final undisclosed product adjustments affect the ranked list?

A post can therefore remain visible to direct connections while being ineligible for broad suggested-post distribution.

The documented technical stack then has two main components:

```text
LLM retrieval
→ finds semantically relevant suggested/out-of-network candidates

Feed SR ranking
→ orders retrieved candidates using 1,000+ sequential interactions and other context
```

This distinction matters: a creator cannot infer a ranking weight from a retrieval feature, and neither stage overrides policy or recommendation eligibility.

## 1.1 Recommendation eligibility and retrieval

A post first needs to clear the recommendation-quality gate and then become a plausible candidate for a member.

Current LinkedIn disclosures support these inputs:

- semantic meaning of the post, not just keyword overlap;
- author information such as headline, company and industry;
- post format;
- post text and article metadata;
- engagement/popularity percentile features;
- recency/freshness;
- member profile, skills, work history and education;
- chronological member engagement history;
- professional/topic affinity;
- network and out-of-network sources.

Scope boundary: the LinkedIn-authored retrieval paper documents LLM retrieval for **suggested/out-of-network content**, retrieving roughly 2,000 candidates from hundreds of millions. It says extending the approach to content from a member's connections was future work. The broader Engineering article uses “unified retrieval” language, but that does not prove every network-content retrieval path was replaced.

LinkedIn separately states that demographic information such as age, race, gender and pronouns is **not** used to determine post/profile visibility. It may use demographic data to audit service quality and allocation fairness, but not as a Feed visibility input.

The March 12, 2026 Engineering article gives three concrete examples:

1. A member interested in **electrical engineering** who engages with **small modular reactor** posts can receive related content even without exact keyword overlap.
2. A member engaging with **hospital operations** and then **cybersecurity risk** can receive content about **protecting patient data at scale** because the system connects both interests.
3. A member engaging with **machine learning** and then **distributed systems** can receive progressively deeper content along that learning trajectory.

### Creator implication

A post needs one legible professional subject and a clear semantic neighborhood.

Bad input:

> AI is changing everything.

Better input:

> A preflight agent that validates repository identity before any file changes.

The second version gives retrieval a precise topic cluster:

- AI agents;
- software reliability;
- repository operations;
- preflight checks;
- developer workflow.

## 1.2 Ranking objectives

The production Feed SR paper says the system models:

- `long dwell` — time above a post-type-dependent threshold;
- click;
- like;
- comment;
- share/reshare;
- time spent;
- negative/passive behavior including short dwell and skip in related disclosures.

The system is sequential: it processes more than 1,000 historical interactions and treats behavior as a trajectory rather than isolated clicks.

Feed SR was reported as serving the majority of Feed traffic for more than three months as of May 23, 2026. LinkedIn reports online A/B improvements of:

- `+2.10%` time spent;
- `+3.52%` likes, comments or reshares;

versus its previous production model.

These are platform experiment results. They are **not** promises that a creator will receive those uplifts.

## 1.3 Relative popularity, not a universal raw-count threshold

LinkedIn's retrieval article says raw popularity counts were converted into percentile buckets, including:

- view percentiles;
- engagement-rate percentiles;
- recency signals;
- affinity scores.

That means a raw count such as 12,345 views is not inherently meaningful without a comparable distribution.

### Creator implication

Do not ask:

> How many likes are needed?

Ask:

> Did this post produce unusually strong delivery, dwell-proxy behavior or contribution compared with Vedant's own matched posts at the same account stage?

## 1.4 Source-owned perspective and substance

LinkedIn's June 4, 2026 update says it is training systems with editorial input to distinguish content that adds:

- perspective;
- context;
- expertise;

from content that is:

- generic;
- repetitive;
- polished but substantively empty.

It gives two explicit low-value examples:

- automated comments posted at scale with little or no human involvement;
- responses that simply restate the original post without adding anything new.

LinkedIn states that content appearing AI-generated **and lacking clear perspective** is less likely to distribute widely beyond the author's immediate network.

Its initial test reportedly identified generic content correctly 94% of the time, but LinkedIn did not publish:

- the test design;
- class distribution;
- false-positive rate;
- creator-level reach effect;
- a public detector.

Therefore:

- this is not an AI ban;
- “humanization” is not typo or slang injection;
- a cosmetic rewrite cannot substitute for a real observation, proof, decision or belief.

## 1.5 Professional usefulness and recommendation quality

LinkedIn's recommendation-eligibility guidance says members value:

- professional news;
- industry insights;
- career tips;
- business advice;
- helpful, professional conversation.

Content may not be recommended beyond followers/connections when it is:

- promotional without useful insight;
- off-topic promotion;
- engagement bait;
- copied without added perspective;
- dismissive, derisive or unconstructive;
- adult/sensitive or otherwise policy-limited;
- produced/amplified through pods or artificial visibility behavior.

LinkedIn's concrete examples:

### Acceptable value addition

A product update paired with insight about how it improves workflow or productivity in a specific industry.

### Discouraged

- promoting an unrelated product in a popular celebrity post;
- cultural-humor images with no professional context;
- “Like if you agree”;
- reaction-vote polls;
- tagging people only for attention;
- irrelevant hashtags;
- unrelated sharing requests;
- copying another person's post without added insight.

## 1.6 Human editorial judgment is part of the loop

LinkedIn says more than 150 editors and creator managers across 12 countries and seven languages:

- spot emerging topics;
- assess credibility and relevance;
- evaluate discoverability of emerging experts;
- feed qualitative signals into product and engineering;
- shape creator tools and analytics.

This does not mean editors manually approve ordinary posts. It means Feed/product quality is not defined by engagement counts alone.

---

# 2. Evidence tiers

| Tier | Meaning | Allowed use |
|---|---|---|
| `V1_OFFICIAL_PRODUCTION` | LinkedIn says a system, objective or enforcement behavior is live or rolling out | Durable product prior with citation |
| `V2_OFFICIAL_GUIDANCE` | LinkedIn recommends a creator practice without naming it as a ranking factor | Editorial checklist or test idea |
| `H1_PUBLIC_OBSERVATIONAL` | Public study with a disclosed sample/method | Experiment prior only |
| `H2_OPERATOR_HYPOTHESIS` | Plausible creator/operator claim without reliable causal evidence | Hypothesis to test locally |
| `L_ACCOUNT_LOCAL` | Owner-authorized Vedant result with provenance and matched cohort | Highest operational priority after adequate sample |
| `U_UNKNOWN` | Undisclosed or inaccessible | Preserve as unknown/null |

Every claim needs:

```text
claim_id
claim_text
evidence_tier
source_url
source_title
published_or_updated_at
captured_at
scope
population
causal_status
limitations
review_at
```

---

# 3. What this means for content design

A high-probability **test**, not a guaranteed winner, has five layers.

## 3.1 STOP

A truthful, specific opening makes the professional relevance legible.

Examples of mechanisms:

- reversal;
- costly mistake;
- specific observation;
- proof-led claim;
- operating rule;
- bounded open loop.

## 3.2 ORIENT

Within the next line, the reader should know:

- who this matters to;
- what problem is being discussed;
- why Vedant is positioned to say it.

## 3.3 PROGRESS

Every paragraph/slide adds one information unit:

- event;
- mechanism;
- constraint;
- number;
- example;
- implication;
- decision.

No generic filler after the hook.

## 3.4 PAYOFF

The post satisfies the opening promise through:

- proof;
- a decision rule;
- an artifact;
- a reusable framework;
- a clear correction;
- a sharply stated implication.

## 3.5 CONTINUE

The ending gives:

- an action;
- a genuine question;
- a proof bridge;
- a qualified response request;
- or no CTA when the argument should simply land.

---

# 4. Official creator guidance — useful, but not ranking-weight proof

LinkedIn's creator portal recommends:

- an engaging opening;
- concise, understandable messaging;
- a personal perspective, story or unique take;
- genuine questions that create meaningful conversation;
- authentic expertise;
- relatability over perfection;
- mixing insights with personal perspective;
- trying text, image, video, newsletters and polls;
- checking analytics and adapting;
- replying to deepen conversation;
- reviewing, editing and approving AI-assisted content because the member remains responsible;
- disclosing heavy AI reliance when it is not otherwise obvious from context;
- treating AI as augmentation rather than a substitute for the member's expression;
- a starting cadence of 2–5 posts weekly;
- direct native video;
- captions/subtitles;
- a direct opening in the first three seconds;
- approximately 60–90 seconds as video practice guidance;
- one specific video insight with an actionable takeaway.

Official content-prompt categories include:

- core lessons and career takeaways;
- unique expertise;
- industry-specific news;
- behind-the-scenes work/process;
- thought leadership and predictions;
- challenges and success stories.

These are official practices, not disclosed algorithm multipliers.

---

# 5. What public studies say works

## 5.1 Buffer: creator replies

**Source:** Buffer, December 4, 2025  
**Sample:** more than 72,000 LinkedIn posts, nearly 25,000 profiles.  
**Method:** account fixed-effects regression, controls for account size/location/niche; Z-score validation.  
**Observation:** posts where creators replied to comments had about 30% higher engagement; 83% of profiles showed a positive association.

**Boundary:** Buffer explicitly says reverse causality remains possible. Better posts may attract both more comments and more creator replies.

**Use:** test timely, substantive replies because they create reader value. Do not call 30% a guaranteed algorithm lift.

## 5.2 Buffer: frequency

**Source:** Buffer, August 28, 2025, positioned for 2026.  
**Sample:** more than 2 million posts from more than 94,000 LinkedIn accounts.  
**Method:** same-account Z-score analysis and fixed-effects regression.  
**Observation:** moving from one post/week to 2–5 correlated with `+1,182` impressions/post and `+0.23` percentage points of engagement rate. Higher-frequency groups also showed larger per-post outcomes.

**Boundary:** observational. Format was pooled. Sustainable quality, topic selection and creator operational capacity remain confounders. Buffer's article sometimes translates correlation into unsupported “algorithm recognizes active accounts” language.

**Use:** 2–5 posts/week is a reasonable starting operating prior. Vedant's own measured quality determines whether to increase it.

## 5.3 Metricool 2026 study

**Sample:** 673,658 posts from 63,108 accounts globally; January–February 2025 versus January–February 2026; Company Pages and Personal Profiles.  
**Method notes:** averages, follower-size tiers, outliers retained, zero-publication and zero-impression/interaction posts excluded.

Major observations:

- public likes/comments/shares declined while clicks rose in Company Page data;
- Personal Profiles outperformed Company Pages on impressions, comments and engagement below 10,000 followers;
- video was the most-used Personal Profile format (`40.11%`);
- image was the most-used Company Page format (`49.50%`);
- carousel and multi-image posts overperformed several Page metrics despite lower usage;
- profile text posts received 2.86× the impressions of Page text posts;
- profile posts containing links correlated with `-27%` impressions and `-20%` interactions, while Page link posts correlated positively;
- posts containing a question received 77% more comments;
- roughly half of lifetime impressions occurred in the first 48 hours in the observed sample;
- nearly 40% of Personal Profile interactions happened on day one;
- posts with hashtags overperformed the sample average, with Metricool suggesting 1–5 relevant hashtags.

**Boundaries:**

- outliers were not removed;
- zero-outcome posts were excluded, creating survivorship bias;
- the data covers only two months per year;
- profiles and Pages expose different click data;
- correlation does not prove a ranking reward;
- one aggregate “best hour” does not equal Vedant's audience time.

**Use:** format/link/question/timing priors for controlled Vedant tests, never universal laws.

## 5.4 Socialinsider 2026 benchmark

**Sample:** 1.3 million posts from 16,645 active LinkedIn **business Pages**, January–December 2025.  
**Observation:** average engagement rate by impressions was 5.20%, up 8% year over year. Native documents and multi-image posts performed strongly on Page engagement; multi-image worked better for smaller Pages and polls generated stronger impressions for larger Pages.

**Boundary:** this is a business-Page dataset, not a personal-profile dataset. Population match for Vedant is weak.

**Use:** artifact/document packaging prior only. Do not import the absolute percentages into Vedant's baseline.

## 5.5 AuthoredUp personal-profile dataset

**Sample:** more than 3 million Personal Profile posts, March 2025–February 2026, compared with the prior year.  
**Observed format multipliers reported:**

| Format | Reach multiplier | Engagement multiplier |
|---|---:|---:|
| Document | 1.39× | 1.30× |
| Image | 1.20× | 1.33× |
| Poll | 1.78× | 0.37× |
| Text | 1.07× | 0.78× |
| Video | 0.86× | 0.93× |

Other observations:

- top-5% profile median impressions reportedly fell from 13,711 to 6,868;
- overall median remained near 860;
- profiles with 1,001–5,000 followers reportedly had a 2.68% median engagement rate;
- documents accounted for a disproportionate share of saves;
- broader reach compression was visible across formats.

**Major boundaries:**

- some explanatory claims exceed the disclosed evidence;
- “AI-generated posts” comparisons do not expose a sufficiently auditable classifier/method in the article;
- its broader content-strategy pages repeat the false claim that 360Brew replaced LinkedIn's production stack;
- cadence findings conflict with Buffer's higher-frequency results.

**Use:** personal-profile cohort prior with medium/low confidence by claim. Do not promote AuthoredUp's AI penalty or 360Brew narrative to platform fact.

---

# 6. What we do and do not know works

## High-confidence operating principles

1. One precise professional topic and reader context.
2. Source-owned perspective, expertise or lived observation.
3. A hook that truthfully promises the post's payoff.
4. Information progression that can plausibly create long dwell without filler.
5. Inspectable proof or clearly bounded opinion.
6. Meaningful conversation rather than visibility bait.
7. Topic/format/CTA selected for a content job, not copied from a universal format ranking.
8. Account-local analytics override public benchmark averages after enough comparable posts exist.

## Medium-confidence experiment priors

1. Native documents for frameworks, templates and artifact breakdowns.
2. Multi-image sequences for before/after, process and visual evidence.
3. Direct text for fast, specific operator observations.
4. Native video for embodied expertise and a direct personal explanation.
5. 2–5 quality posts/week as a sustainable starting cadence.
6. A real question when the answer itself creates learning.
7. Substantive creator replies.
8. Treat 24h/48h as important checkpoints while still retaining 72h/7d outcomes.

## Recommended account-local test order

1. **Comment-reply protocol:** prompt versus delayed reply windows; exclude Vedant's replies from the audience-comment numerator.
2. **Matched format:** document versus image/text using the same mechanism, topic and proof strength.
3. **CTA integrity:** genuine diagnostic question versus no CTA; judge qualified responses, not comment count alone.
4. **External link:** complete native post with body link versus native-only; score against the post's actual traffic or authority job.
5. **Cadence blocks:** compare sustainable 2-, 4- and 6-post weeks instead of assuming one universal frequency.
6. **Time blocks:** morning versus late afternoon after content quality and format are controlled.

Aim for at least eight posts per arm across multiple weeks before treating a local pattern as stable. That is an operating standard, not a LinkedIn fact.

## Unknown or unsupported

- exact signal weights;
- exact save/send weights;
- a universal first-hour test;
- fixed comment-versus-like multipliers;
- universal external-link penalties;
- a first-comment-link advantage;
- edit penalties;
- one best post length;
- one best time or weekday;
- one universally rewarded format;
- one ideal hashtag count;
- AI assistance alone causing a penalty;
- 360Brew being the live ranker;
- cosmetic humanization restoring distribution;
- pods, self-comments or irrelevant comments restarting reach.

---

# 7. Direct content segmentation for Vedant

This is the practical segmentation system.

| Segment | Source Vedant supplies | External evidence | Reader value | Best candidate mechanisms | Funnel job |
|---|---|---|---|---|---|
| Build receipt | Repository, commit, test, screenshot, artifact | GitHub/release/problem context | Inspectable implementation | proof-first, before/after, teardown | MOFU/BOFU |
| Operator scar | Real failure, wrong belief, consequence, correction | Optional confirming market pattern | Avoid a costly mistake | costly mistake, reversal, story | TOFU/MOFU |
| Decision rule | Explicit rule and exception | Benchmark/research context | Faster judgment | operator rule, framework | MOFU |
| Technical mechanism | Architecture and why it works | Paper/docs/repo | Deeper understanding | specific observation, diagram, teardown | MOFU |
| Market shift | Public release, trend or demand movement | GitHub/PH/HN/company evidence | Know what changed and why now | market teardown, prediction | TOFU |
| Pain/workaround | Repeated user problem plus current workaround | Reddit/HN/Stack Exchange/reviews | Diagnose an unresolved problem | tension, costly workaround, framework | TOFU/MOFU |
| Identity/belief | Real conviction and tradeoff | Contrasting market behavior | A useful professional stance | belief, contrarian mechanism | TOFU |
| Career/value proof | Contribution, shipped result, review, measurable impact | Repository/job/company context | See operator capability | proof-led case study | BOFU |
| Evidence invitation | Unresolved question and what would falsify it | Mixed public evidence | Participate in real inquiry | bounded hypothesis, diagnostic CTA | MOFU |

## Default portfolio prior

- TOFU: 50% — discovery and market relevance;
- MOFU: 35% — mechanisms, proof and authority;
- BOFU: 15% — artifacts, contributions and qualified action.

This is an editable operating hypothesis, not a LinkedIn ranking rule.

---

# 8. What Vedant should provide through voice notes

The 44 answers should supply what public research cannot retrieve: source ownership.

## 8.1 You do not need to sound organized

A voice note can be messy. The system should extract:

```text
source_type
incident_or_belief
timeline
previous_belief
trigger
constraint
choice
mechanism
result
number
artifact_or_proof
correction_or_lesson
uncertainty
who_it_matters_to
privacy_boundary
exact_phrases
```

## 8.2 Highest-value information packets

For every real story, try to include:

1. **Scene:** Where were you and what were you trying to do?
2. **Wrong assumption:** What did you believe before?
3. **Failure/tension:** What broke, slowed down or surprised you?
4. **Decision:** What did you change?
5. **Mechanism:** Why did the change work or fail?
6. **Receipt:** Repository, screenshot, test, number, document, message or observable result.
7. **Meaning:** What rule do you now use?
8. **Boundary:** What remains uncertain or private?
9. **Reader:** Who would benefit from knowing it?
10. **Exact sentence:** How would you say it without trying to sound like a LinkedIn creator?

## 8.3 The best raw material you can give

- failures you caused;
- technical/operator decisions;
- things you changed your mind about;
- unpopular beliefs with actual tradeoffs;
- exact moments you noticed a market pattern;
- repository/build receipts;
- decisions under time or resource pressure;
- moments where automation failed and human judgment mattered;
- career ambition and what you are willing to prove;
- people/companies/problems you want to earn proximity to;
- privacy, client, team and historical Helixar boundaries;
- phrases you never want the system to use.

## 8.4 What not to do

Do not invent a dramatic story because it might perform.

Do not provide:

- fake client outcomes;
- rounded numbers you cannot support;
- claims about other people you cannot publish;
- confidential details;
- a personality you think LinkedIn wants.

---

# 9. Information already in the system

## Known

- public identity direction: **AI-Native Systems Operator**;
- direct, mechanism-heavy, non-yappy voice preference;
- proof-aware founder/operator positioning;
- Helixar is historical and no longer operating;
- active north star: value-first entry into Eric Siu's operating orbit;
- brand territories around AI systems, operator decisions/scars, proof of work, demand/distribution intelligence and ambition;
- editable TOFU/MOFU/BOFU portfolio;
- 44-question in-app interview and 60-question Dystopia long form;
- repository and product paths already present in Dystopia;
- public LinkedIn Feed/creator/policy evidence in this report;
- public benchmark datasets with population/method caveats;
- daily Evidence Radar with 11 retained packets on its first corrected run;
- Hook Lab, Value Gate, Humanity Check, CTA Lab and human champion workflow;
- official analytics/export connector architecture;
- manual owner-visible comment learning.

## Missing or unverified

- answers to the 44 questions;
- authenticated current profile copy;
- current owner-authorized post analytics;
- current owner-authorized audience analytics;
- real Vedant reference-post packet library;
- confirmed personal stories and exact beliefs;
- proof mapping for every candidate story;
- account-local stable cohorts;
- authenticated current follower count;
- the exact identity of the source/product called “Hopen.”

---

# 10. External source architecture

The external system has four layers:

```text
SOURCE COLLECTORS
      ↓
NORMALIZED SIGNALS
      ↓
EVIDENCE PACKETS
      ↓
CONTENT / PRODUCT / CAREER VALUE DECISIONS
```

## 10.1 Normalized signal

```yaml
signal_id:
source:
source_type:
url:
published_or_observed_at:
captured_at:
raw_evidence:
entity:
topic:
problem:
persona:
industry:
signal_type: movement | adoption | pain | workaround | intent | supply | commitment | objection | language | proof | distribution | counterevidence
engagement_if_public:
confidence_dimensions:
  source_authenticity:
  signal_specificity:
  representativeness:
  recency:
  corroboration:
  rights_clarity:
access_boundary:
acquisition_authority:
content_license:
allowed_transformations:
commercial_use_status:
personal_data_class:
attribution_required:
deletion_or_tombstone_key:
retention_expires_at:
last_terms_review:
```

## 10.2 Evidence packet

```yaml
source_url:
source_type:
source_tier:
published_or_observed_at:
last_verified_at:
exact_evidence:
capture_hash:
problem_or_shift:
who_it_matters_to:
why_now:
vedant_connection:
possible_claim:
claim_type: observed | source_attributed | inferred | owner_experienced
claim_boundary:
counterevidence:
independent_root_claim_ids:
proof_lead:
candidate_archetypes:
hook_tensions:
content_license:
api_or_contract_basis:
allowed_transformations:
attribution_required:
commercial_use_status:
personal_data_class:
deletion_or_tombstone_key:
retention_expires_at:
confidence_dimensions:
expiry_or_recheck_at:
```

## 10.3 Source governance

A URL must never move directly into a post. Every source must declare:

- acquisition authority and permitted purpose;
- API/contract and content-license basis;
- attribution and deletion obligations;
- personal-data treatment;
- allowed transformations;
- commercial-use status;
- retention window;
- last terms review.

Precedence:

```text
source contract/API terms
→ content license
→ privacy law
→ internal policy
```

API access does not automatically grant republication or commercial-use rights. Product Hunt commercial API ingestion, Reddit collection, review-platform collection, authenticated LinkedIn collection and restricted transcripts remain permission-gated; scraping is not an acceptable fallback. Deleted, corrected, retracted or relicensed evidence must invalidate dependent claims.

Allowed transformations:

- `A` — aggregate or deidentify;
- `S` — summarize in original language with attribution;
- `Q` — quote short necessary excerpts with attribution;
- `C` — critique, compare or respond;
- `R` — remix only with license or permission;
- `P` — first-person claim only from creator-owned or explicitly approved evidence.

## 10.4 Source-to-value table

| Source | Signals collected | Freshness | Value created | Bias/boundary |
|---|---|---|---|---|
| LinkedIn Engineering/News/Help/Creator | Feed mechanisms, policies, guidance, product prompts | High when dated | Platform priors and claim boundaries | Does not disclose weights or personal outcomes |
| arXiv/ACM/papers | Architecture, experiments, limitations | Medium/high | Technical teardowns and mechanism context | Research may be pre-production or withdrawn |
| GitHub releases/issues/repos | Releases, adoption, bugs, workarounds, contribution opportunities | High | Technical proof posts, open-source contribution targets, product shifts | Stars are not demand; verify maintainers and dates |
| Product Hunt | New products, positioning, launch comments, category language | Daily when approved | Emerging category radar and product teardown candidates | Launch-day enthusiasm and maker bias; automated commercial API use remains permission-gated; no scraping fallback |
| Hacker News | Technical debate, objections, Ask HN pain, adoption skepticism | Daily | Contrarian mechanism, builder concern and early movement | Technical/US/startup audience bias |
| Reddit | Repeated pain, workarounds, emotional language, failed products | Daily when approved/licensed | Pain-led content and user vocabulary | Community-specific, anonymous and permission-sensitive; minimize identities, synchronize deletions and do not scrape/train without approval |
| Stack Overflow/Stack Exchange | Precise implementation failures and recurring questions | Daily/weekly | Technical explanation and artifact opportunities | Narrow technical population; reproductions/adaptations may require CC BY-SA attribution and share-alike handling |
| G2/Capterra/app reviews | Buyer complaints, missing features, switching reasons | Weekly/monthly when licensed or manually reviewed | Market-gap and product/service wedge | Review bias plus licensing limits; no systematic scraping or substitute review database |
| Company changelogs/docs/blogs | Product movement, feature deprecation, category strategy | Daily/weekly | Timely explanation and migration/use-case content | Company-authored framing |
| Careers/job boards | Repeated roles, skills and operational demand | Weekly | Demand validation, career proof targets and skill-gap content | Hiring plans can be stale or duplicated |
| Newsletters/RSS | Curated industry shifts and expert interpretation | Daily/weekly | Radar discovery and source leads | Curator worldview and source repetition; RSS transport is not a copyright waiver |
| YouTube/podcasts/transcripts | Long-form operator stories, objections and mental models | Weekly | Quote leads, narrative mechanisms and market language | Must verify transcript/quote and avoid plagiarism |
| Public X/web posts | Fast-moving narratives and primary statements | Real time | Early signal and source discovery | High noise, inaccessible/private metrics, context collapse |
| Google Trends | Relative search movement | Weekly | Timing and topic acceleration prior | Relative interest, not buyer demand |
| Google Search Console | Vedant-owned queries, pages, clicks and impressions | Daily | Account-owned demand language and proven discoverability | Site-specific; requires owner access |
| LinkedIn Creator Analytics export | Impressions, members reached, demographics and post outcomes | Owner-defined | Account-local content decisions | Owner-only, date/metric definitions required |
| Approved LinkedIn APIs | Date-scoped member/post analytics | Daily if configured | Automated append-only account evidence | Approval/scopes required; partial fields remain null |
| Owner-pasted comments | Exact questions, disagreement, experiences and requests | Post-publication | Qualitative demand and payoff learning | No scraping; do not infer private intent |
| Dystopia/voice interview | Real stories, beliefs, proof and boundaries | Continuous | Authorship, humanity and first-person integrity | Private by default; approval required before publication |
| Vedant repositories/artifacts | Commits, tests, screenshots, receipts and designs | Continuous | Inspectable proof and BOFU authority | Verify current state; no secrets |

## 10.5 Source roles

### Sherlock — movement

Asks:

- What is starting to move?
- Is there multi-source adoption evidence?
- Which professional group is affected?
- Is the shift early enough to be useful?

### Moriarty — pain/gap

Asks:

- What repeated pain is created or exposed?
- What workaround are people using?
- Are current solutions unsatisfactory?
- Is the buyer/user identifiable and reachable?

### Vedant Brain — source ownership

Asks:

- What has Vedant actually observed, done, failed at or proven?
- What is his decision or position?
- What may be published?

### Content Judgment Engine — transformation

Asks:

- Which pillar and funnel job?
- What claim is supported?
- Which hook mechanism truthfully exposes the tension?
- Does the next line retain attention?
- Is there standalone reader value?
- Does the draft sound source-owned rather than generic?
- Which CTA creates the intended learning?

---

# 11. Article and source ledger

## V1 — current production/policy evidence

1. **Engineering the next generation of LinkedIn's Feed** — 2026-03-12  
   https://www.linkedin.com/blog/engineering/feed/engineering-the-next-generation-of-linkedins-feed
2. **Large Scale Retrieval for the LinkedIn Feed using Causal Language Models** — 2025-10-16  
   https://arxiv.org/abs/2510.14223
3. **An Industrial-Scale Sequential Recommender for LinkedIn Feed Ranking** — v2, 2026-05-23  
   https://arxiv.org/html/2602.12354v2
4. **Faster than Light: Optimizing Generative Recommender Training Efficiency at LinkedIn** — 2026-05-28  
   https://www.linkedin.com/blog/engineering/infrastructure/faster-than-light-optimizing-generative-recommender-training-efficiency-at-linkedin
5. **Keeping conversations real on LinkedIn** — 2026-06-04  
   https://news.linkedin.com/2026/keeping-conversations-real-on-linkedin
6. **Updates to the LinkedIn Feed Focusing on Authentic, Relevant Conversations** — 2026-03-12  
   https://www.linkedin.com/pulse/updates-linkedin-feed-focusing-authentic-relevant-tim-jurka-umwnc/
7. **How LinkedIn Is Improving the Feed to Show More Relevant, Authentic Professional Content** — 2026-03-12  
   https://news.linkedin.com/2026/ImprovingTheFeed
8. **Tim Jurka's direct 360Brew clarification: “Short answer: No!”** — 2026-04-14  
   https://www.linkedin.com/posts/timjurka_updates-to-the-linkedin-feed-focusing-on-activity-7449929754679545857-HyFG
9. **Meet the humans that help shape LinkedIn's feed everyday** — 2026-03-06  
   https://news.linkedin.com/2026/HumansHelpingShapeLinkedInsFeed
10. **Putting members first: testing and measuring how content appears in your Feed** — 2025-11-20  
    https://www.linkedin.com/blog/engineering/feed/putting-members-first-testing-and-measuring-how-content-appears-in-your-feed
11. **LinkedIn Content Recommendations: What to Avoid**  
    https://www.linkedin.com/blog/content-recommendations-avoid
12. **Content Recommendations on LinkedIn**  
    https://www.linkedin.com/help/linkedin/answer/a7140417
13. **Suggested posts in feed**  
    https://www.linkedin.com/help/linkedin/answer/a1499047
14. **Spam — LinkedIn Help**  
    https://www.linkedin.com/help/linkedin/answer/a1338787
15. **Understanding dwell time to improve LinkedIn feed ranking** — 2020-05-12  
    https://www.linkedin.com/blog/engineering/feed/understanding-feed-dwell-time
16. **Leveraging Dwell Time to Improve Member Experiences on the LinkedIn Feed**  
    https://www.linkedin.com/blog/engineering/feed/leveraging-dwell-time-to-improve-member-experiences-on-the-linkedin-feed
17. **Spreading the Love in the LinkedIn Feed with Creator-Side Optimization**  
    https://www.linkedin.com/blog/engineering/member-customer-experience/linkedin-feed-with-creator-side-optimization

## LinkedIn Engineering Feed index audit

All three public pages of LinkedIn's `Feed` Engineering tag were reviewed on 2026-07-19.

### Current decision-grade sources

- Engineering the next generation of LinkedIn's Feed — current hybrid architecture and rollout.
- Large Scale Retrieval for the LinkedIn Feed using Causal Language Models — production LLM retrieval for suggested/out-of-network content; retrieval scope must not be generalized to every network path.
- Putting members first — current signal and demographic boundary.
- FishDB: a generic retrieval engine for scaling LinkedIn's feed — current retrieval infrastructure; not a creator-format rule.
- An Industrial-Scale Sequential Recommender for LinkedIn Feed Ranking — current majority-traffic production ranker.
- Faster than Light — current production-training infrastructure confirmation; model size, training history and GPU savings are not creator advice.

### Historical mechanism context still useful

- Homepage feed multi-task learning using TensorFlow — multi-objective ranking history.
- Helping members discover communities around interests — interest/community discovery.
- Understanding dwell time to improve LinkedIn feed ranking — dwell and skip/attention context.
- Rapid experimentation through standardization: Typed AI features for LinkedIn's Feed — experimentation infrastructure.
- Auditing content features in FollowFeed — feature-audit history.
- Community-focused Feed optimization — community-quality history.
- Communities AI: Building communities around interests on LinkedIn — interest retrieval history.
- Spreading the Love in the LinkedIn Feed with Creator-Side Optimization — creator-distribution allocation history.
- Combining LinkedIn's Content Filtering and Microsoft Cognitive Services to Make Communication Safer — content-filtering history.
- A Look Behind the AI that Powers LinkedIn's Feed: Sifting through Billions of Conversations to Create Your Day — older Feed architecture.
- Strategies for Keeping the LinkedIn Feed Relevant — relevance-system history.
- Bringing Storylines to Your Feed — topic-clustering history.
- FollowFeed: LinkedIn's Feed Made Faster and Smarter — older Feed platform.
- Making Your Feed More Relevant, Parts I and II — older relevance architecture.

### Infrastructure-only or superseded for creator decisions

- FishDB's implementation details beyond retrieval role.
- Java heap memory and garbage-collection tuning articles.
- Organic Feed peak-traffic handling.
- Activity Graph Parts I and II.
- LinkedIn Feed: Faster with Less JVM Garbage.
- Garbage Collection Optimization for High-Throughput and Low-Latency Java Applications.
- Annual Engineering-blog roundups.

These were not converted into content advice unless a current source independently preserved the mechanism. Historical Feed behavior is not assumed to retain current weights or implementation.

## V2 — official creator guidance

11. **Create — anatomy of a great post**  
    https://members.linkedin.com/create-start
12. **Optimize — analytics**  
    https://members.linkedin.com/create-optimize
13. **Creator Tools — formats**  
    https://members.linkedin.com/create-tools
14. **Grow — audience and editorial prompts**  
    https://members.linkedin.com/create-grow
15. **Best practices for content created with the help of AI**  
    https://www.linkedin.com/help/linkedin/answer/a1481496
16. **Get started with Newsletters on LinkedIn**  
    https://members.linkedin.com/create-start/newsletters

## H1 — major public observational sources

17. **Buffer — Replying to Your Comments on LinkedIn Boosts Engagement by 30%**  
    https://buffer.com/resources/linkedin-engagement-data/
18. **Buffer — How Often Should You Post on LinkedIn in 2026? Data From 2 Million+ Posts**  
    https://buffer.com/resources/how-often-to-post-on-linkedin/
19. **Metricool 2026 LinkedIn Study**  
    https://metricool.com/wp-content/uploads/Linkedin-Study-2026-EN.pdf
20. **Metricool LinkedIn trends study landing page**  
    https://metricool.com/linkedin-trends-study/
21. **Socialinsider 2026 LinkedIn Benchmarks**  
    https://www.socialinsider.io/social-media-benchmarks/linkedin
22. **Socialinsider benchmark PDF**  
    https://cdn.socialinsider.io/documents/linkedin_benchmarks_2026.pdf
23. **AuthoredUp — LinkedIn Trends in 2026: What the Data Shows**  
    https://authoredup.com/blog/linkedin-trends

## Research-only boundary

24. **360Brew** — withdrawn pre-production research, not current production Feed proof  
    https://arxiv.org/abs/2501.16450

---

# 12. Misinformation / unsupported-claim ledger

These pages were discovered in public search but make or repeat unsupported production claims. They may be studied as market narratives, not as algorithm evidence.

| Source | Problem |
|---|---|
| Falia — “360Brew: LinkedIn's New Algorithm Explained” | Calls 360Brew the core 2026 production system |
| DataSlayer — “LinkedIn Algorithm February 2026” | Says 360Brew replaced the legacy stack |
| AuthoredUp content-strategy article | Repeats 360Brew replacement framing |
| Geisheker — low-impression guide | Attributes current reach directly to 360Brew |
| Multiple generic “LinkedIn Algorithm 2026” guides | Repeat golden-hour, fixed-weight, universal-format and external-link folklore without primary evidence |

The correct current production labels are:

- next-generation Feed retrieval using LLM-derived embeddings;
- Generative Recommender in the Engineering article;
- Feed Sequential Recommender / Feed SR in the May 2026 production paper.

---

# 13. The source-to-post value chain

```text
1. External signal
   GitHub release / HN objection / Reddit pain / research paper / official LinkedIn update

2. Evidence packet
   exact evidence + source + affected person + why now + limitations

3. Vedant connection
   real build / failure / belief / decision / artifact / unresolved question

4. Segmentation
   pillar + TOFU/MOFU/BOFU + reader job + proof type

5. Candidate batch
   exactly three materially different routes

6. Judgment
   Hook Lab + retention bridge + Value Gate + Humanity Check + CTA Lab

7. Champion
   human selected and manually edited

8. Publication
   manual Posted action + immutable creative snapshot

9. Learning
   date-scoped owner analytics + comment meaning + qualified movement

10. Decision
   scale adjacent angle / repackage / improve proof / change mechanism / repair analytics
```

---

# 14. Immediate intake sequence

Vedant can now send voice answers in any order.

Best sequence:

1. answer the 44 questions naturally;
2. include one real incident whenever a question triggers a memory;
3. name any proof/artifact that exists;
4. state if a detail is private or approximate;
5. explicitly say “I don't know yet” where appropriate;
6. do not compress the answer into polished content.

The system's job afterward is to:

- segment every answer;
- create explicit source records;
- identify story/proof gaps;
- map answers to pillars and funnel jobs;
- attach relevant external evidence;
- generate strategically distinct candidates;
- retain uncertainty and privacy boundaries;
- make the final recommendation inspectable.

---

# 15. Bottom line

What LinkedIn appears to reward now is not generic polish.

It rewards a personalized match between:

```text
professional topic relevance
+ evolving viewer interest
+ trustworthy source-owned perspective
+ useful information progression
+ predicted attention/contribution
+ recommendation eligibility
```

For Vedant, the highest-value content territory is the intersection of:

```text
what the market is starting to care about
× what operators are struggling with
× what Vedant has actually built, failed at, decided or proven
× what the reader can use immediately
```

Public research supplies the first two. The 44 answers and Dystopia receipts supply the third. The Content Judgment Engine must enforce the fourth.
