---
tags: [x, recommendation-system, algorithm, evidence-map, research]
created: 2026-07-22
updated: 2026-07-22
status: first-party-research
---
# X Recommendation Evidence Map - 2026-07-22

Related: [[00 X Agentic System - Control Center]] · [[01 xAI Org README Inventory - 2026-07-22]]

## Executive mechanism

The current first-party picture is not “X rewards a post.” It is:

```text
viewer context + action history + graph/topics
→ in-network and out-of-network candidate retrieval
→ eligibility and policy filtering
→ prediction of several positive and negative viewer actions
→ weighted ranking + diversity/network adjustments
→ final visibility filters
→ feed impression
→ new viewer behavior becomes future training/context
```

Therefore the creator-side objective is not to maximize one public metric. It is to consistently create eligible content that the right viewers are likely to find relevant enough to dwell on, open, reply to, quote, repost, share, follow from—and not hide, mute, block or report.

## Current production-oriented disclosure: `xai-org/x-algorithm`

Source: [main README](https://github.com/xai-org/x-algorithm/blob/0bfc2795d308f90032544322747caacd535f75ae/README.md), captured 2026-07-22.

### What is explicit

- **Candidate pools:** in-network recent posts from followed accounts via Thunder; out-of-network posts through Phoenix retrieval.
- **Personalization basis:** viewer action sequence/history plus features such as follows, topics and preferences.
- **Retrieval:** Phoenix uses user and candidate representations to retrieve similar out-of-network items.
- **Ranking:** a Grok-derived transformer predicts multiple viewer actions for each candidate.
- **Predicted positive behavior includes:** favorite/like, reply, repost, quote, click, profile click, video view, photo expand, share, dwell and follow author.
- **Predicted negative behavior includes:** not interested, block author, mute author and report.
- **Final score form:** weighted combination of predicted action probabilities. Positive actions have positive weights; negative actions have negative weights. Current numerical weights are not disclosed in the README.
- **Additional scoring:** author diversity attenuation and an out-of-network adjustment exist.
- **Pre-score filters include:** duplicates, age, self-posts, inaccessible subscription content, previously seen/served posts, muted keywords and blocked/muted authors.
- **Post-selection checks include:** visibility filtering for deleted/spam/violence/gore classes and conversation-branch deduplication.
- **May 15, 2026 additions:** end-to-end retrieval→ranking example pipeline, mini pretrained Phoenix artifacts, Grox content understanding, ad blending, more query/candidate hydrators and more candidate sources.

### What this does **not** prove

- A universal post formula.
- Stable numeric weights for likes, replies, dwell or any other action.
- That every file/config value equals current global production.
- That one creator can reproduce Phoenix without X's corpus, viewer histories, continuous training and internal serving context.
- That maximizing raw engagement safely maximizes qualified audience growth.
- That old 2023 Twitter weights still apply.

## Phoenix release: useful and bounded

Source: [Phoenix README](https://github.com/xai-org/x-algorithm/blob/0bfc2795d308f90032544322747caacd535f75ae/phoenix/README.md).

### Useful

- Confirms a two-stage retrieval then ranking design.
- Demonstrates user-history representation, candidate embeddings, approximate retrieval and multi-action ranking.
- Confirms production Phoenix is larger and continuously trained on realtime data.
- Makes candidate isolation explicit: a candidate may attend to the viewer/history but not other candidates in its ranker batch.

### Bounded

- The published model is a smaller frozen checkpoint.
- Included retrieval corpus is a six-hour, sports-filtered demonstration set.
- Example results are not creator benchmarks and cannot estimate live distribution.
- This is a test/understanding fixture—not a deployable copy of X's live recommender.

## X Help recommender surfaces

The Help Center is currently Cloudflare-protected in this environment, so these pages were verified through indexed first-party page results and direct canonical URLs. Do not claim full-body recapture where only indexed first-party text was available.

| Surface | Explicit first-party point | Relevance to this project |
|---|---|---|
| [General recommendations](https://help.x.com/en/rules-and-policies/recommendations) | X recommends across Home, Explore, notifications, topics, Spaces and other surfaces; it says no single signal is statically assigned greater importance across recommendations. Amplification is separate from freedom to post. | Blocks simplistic “one metric wins” claims; adds eligibility/health layer. |
| [For You](https://help.x.com/en/resources/recommender-systems/for-you-home-timeline-recommendations) | Content is sourced from inside and outside the viewer's network; a neural network continuously trained on interactions such as likes, reposts and replies ranks relevance. Signals include follows, followed topics, liked posts and network-liked posts. | Core distribution surface. Must model viewer-fit and OON discovery separately. |
| [Conversations](https://help.x.com/en/resources/recommender-systems/conversations-recommendations) | Replies are ranked algorithmically. Signals include replies from followed accounts, replies the original author answered and verification status. | Reply strategy is a distinct experiment surface—not merely “more comments.” |
| [Search](https://help.x.com/en/resources/recommender-systems/search-recommendations) | ML ranks candidates to optimize engagement, relevance and health; client feedback is collected. | Search/discovery experiments need query/topic language and health gates. |
| [Trends](https://help.x.com/en/resources/recommender-systems/trends-recommendations) | Trend detection uses post text and author context such as account age, interests and location. | Trend participation is time/context dependent; trend volume is not a content-quality guarantee. |
| [Account recommendations](https://help.x.com/en/resources/recommender-systems/account-recommendations) | Candidate generation uses various user signals to suggest accounts a viewer may want to follow/subscribe to. | Profile conversion and audience adjacency are separate from post reach. |
| [Notifications](https://help.x.com/en/resources/recommender-systems/notifications-recommendations) | Heavy-ranked candidates receive low-quality/unhealthy filtering; post-notification user feedback improves ranking. | Notifications are a quality-sensitive downstream surface, not a controllable creator entitlement. |
| [Communities](https://help.x.com/en/resources/recommender-systems/communities-recommendations) | Uses community/representation systems including SimClusters context. | Community distribution should be tested as a separate context, not pooled with public For You results. |
| [Spaces](https://help.x.com/en/resources/recommender-systems/spaces-recommendations) | Live-Space metadata and past listening can rank likelihood to listen; EU recommendations are described as popularity-only without personalized features. | Separate audio/live product; unnecessary for text-first V1. |
| [Explore](https://help.x.com/en/resources/recommender-systems/explore-recommendations) | Explore's For You area organizes recommended subjects/content. | Relevant later to topic-level discovery, but not required for first publication loop. |

## What X appears to reward—stated safely

### Strong first-party prior

X's disclosed systems rank **predicted viewer actions and relevance**, using the viewer's history/network/context. A creator should therefore optimize for real reader value and fit across multiple action types:

- sufficient relevance to earn the impression and dwell;
- enough clarity/curiosity to earn opening, expansion or click behavior;
- enough utility/status/emotion to earn reply, quote, repost or share behavior;
- enough authority and identity coherence to earn a profile click or follow;
- enough trust and audience fit to avoid negative feedback.

This is a **multi-objective prior**, not a fixed scorecard.

### Explicit negatives / removal pressure

- predicted `not interested`;
- mute author;
- block author;
- report;
- duplication and repeated serving;
- staleness beyond applicable candidate age;
- muted keywords or blocked/muted social graph;
- inaccessible subscription content;
- spam, violence/gore and other visibility-filter classes;
- policy violations, applicable legal restrictions or content X determines to be low quality.

Sources: current algorithm README; [recommendation approach](https://help.x.com/en/rules-and-policies/recommendations); [reach limitation](https://help.x.com/en/rules-and-policies/x-reach-limited); [enforcement options](https://help.x.com/en/rules-and-policies/enforcement-options).

## Safety and automation boundary

- [Authenticity policy](https://help.x.com/en/rules-and-policies/authenticity) prohibits aggressive or automated engagement intended to drive traffic/attention and other platform manipulation patterns.
- [Automation rules](https://help.x.com/en/rules-and-policies/x-automation) prohibit spammy automated posts/DMs and aggressive bulk follow/unfollow behavior.
- [Reach limitation](https://help.x.com/en/rules-and-policies/x-reach-limited) says posts may have reach restricted for rule/legal violations or low quality.

Therefore this system may research, draft, score experiment readiness, preserve approvals, capture publication identity and analyze owner-authorized outcomes. It must not automate engagement farming, coordinated amplification, mass following, duplicate spam or deceptive behavior.

## Historical context—use, but quarantine

Older Twitter engineering/open-source materials remain useful for vocabulary and lineage:

- [2022 recommendation explainer](https://blog.x.com/en_us/topics/product/2022/how-recommendations-help-discover-more-twitter) — explicit signal examples: declared interests, followed topics, engaged posts and network activity.
- [2017 deep learning in timelines](https://blog.x.com/engineering/en_us/topics/insights/2017/using-deep-learning-at-scale-in-twitters-timelines) — historical ranking-platform constraints and deep-learning adoption.
- [`twitter/the-algorithm`](https://github.com/twitter/the-algorithm) — historical candidate sourcing, ranking and filtering implementation family.
- 2023 open-source recommendation launch — historical three-stage explanation: candidate sourcing → ranking → heuristics/filters.

Do not import old numeric action weights, old verification effects or old source-mix percentages into the 2026 system without current first-party confirmation.

## Misinformation ledger

| Popular claim | Status | Correct handling |
|---|---|---|
| “Replies are worth exactly N likes.” | Unsupported/currently stale unless version-pinned code proves it | Treat reply depth/quality as an account experiment. |
| “Links are always suppressed.” | Not established by current README/Help disclosures | Test native post vs relevant link under matched conditions. |
| “Posting N times/day is optimal.” | Not a recommender fact | Cadence is an account-local capacity and audience experiment. |
| “Premium/verification guarantees reach.” | False as a guarantee | Record account state as context; measure outcomes. |
| “X rewards controversy.” | Overgeneralized | Controversy may cause actions and also negative feedback; test audience value, not outrage. |
| “The open-source mini model lets us predict viral posts.” | False | It demonstrates architecture; it lacks live viewers, corpus and continuous training. |
| “Likes are the algorithm.” | False | Current system predicts many positive and negative actions plus eligibility/diversity adjustments. |

## Measurement implications

Public post metrics alone are incomplete. X API documentation distinguishes public metrics from private owner metrics; owner-context access may include impressions, profile clicks, link clicks and engagements. The exact connector/cost/scopes must be checked when authorized.

For V1 retain at least:

- canonical post ID/URL and exact published copy/media hashes;
- publication time and capture source;
- public likes, replies, reposts, quotes, bookmarks/views when available;
- owner-only impressions, profile clicks, link clicks and engagements when authorized;
- follower delta and qualified inbound actions, with attribution uncertainty;
- reply quality and audience identity—not merely reply count;
- checkpoints (for example 1h/6h/24h/48h/7d) without treating several checkpoints as several posts;
- negative/account-risk evidence where available; never infer unseen mute/block/report counts.

#x #recommendation-system #algorithm #evidence
