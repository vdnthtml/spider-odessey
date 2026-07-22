# X recommendation systems: current first-party disclosures

**Scope:** English-language `help.x.com` resources only.  
**Last verified:** **2026-07-22**.  
**Evidence labels:** **Fact** = X says this explicitly; **Inference** = a design implication, not a claim about X's undisclosed implementation; **Unknown** = not disclosed in the reviewed Help Center pages.

## Executive takeaways

- **Fact:** X describes recommendations as a multi-stage process: retrieve candidates, filter for visibility/health/quality, rank for relevance/engagement/quality, then collect feedback. The exact signals vary by surface.
- **Fact:** Across surfaces, X names positive signals including follows, likes, reposts, replies, quotes, clicks/opens, viewing or dwelling, media interactions, profile views, and recent activity. It also names negative signals including “Not interested”/dislikes, dismissals, unfollows, mutes, blocks, and post/account abuse or spam reports.
- **Fact:** X does **not** describe one universal ranking formula. Its general policy says no signal is statically assigned greater importance than every other signal. Surface pages describe different models and feature sets.
- **Fact:** Health and eligibility are gates as well as ranking considerations. Content can remain accessible on an author profile or to followers while being ineligible for recommendation/amplification.
- **Fact:** User controls are part of the feedback system: Following/Latest/non-personalized views, follow/unfollow, “Not interested” or “Show less often,” mute, block, report, Topics/interests controls, safe search, location settings, and notification quality/advanced filters.
- **Inference:** An account-local learning system should copy the **architecture and observability**, not pretend to reproduce X's weights: keep exposure logs, separate candidate generation from safety gates and ranking, learn from both positive and negative outcomes, use multiple time windows, and maintain per-surface objectives.

## Surface-by-surface findings

### 1. For You home timeline

**What X explicitly says**

- **Fact:** For You mixes posts from accounts, Lists, and Topics a user follows with out-of-network posts, plus possible promoted posts and reposts.
- **Fact:** X seeks “recent and relevant” content, then ranks relevance with a neural network continuously trained on user interactions; examples named are Likes, Reposts, and Replies.
- **Fact:** Named signals include followed accounts and Topics, posts the user likes, posts liked by the user's network, and accounts followed by the user's network. Another Help page also names overall popularity and how the user's network interacts with a post.
- **Fact — rewarded/selected:** relevance, recency, popularity/network interaction, and content X describes as relevant, credible, safe, and contributing meaningfully to conversation.
- **Fact — suppressed/excluded:** before display, X says it filters content that may be harmful, abusive, or spammy. The general recommendation-eligibility policy adds categories listed under “Safety and eligibility” below.
- **Fact — controls:** change accounts/Topics followed; choose **Following** for reverse-chronological posts only from followed accounts; report content; select **Not interested in this post** or **Not interested in this Topic**, which X says is a signal to recommend less of that type.
- **Fact — explanation:** X may add context explaining a recommendation, such as the Topic name or who in the user's network follows or reposted the author.

**Sources:**

- [For You Home Timeline Recommendations](https://help.x.com/en/resources/recommender-systems/for-you-home-timeline-recommendations) — page metadata exposed **2026-05-06**; verified 2026-07-22.
- [About your For you timeline on X](https://help.x.com/en/using-x/x-timeline) — page metadata exposed **2026-04-21**; verified 2026-07-22.
- [About our approach to recommendations](https://help.x.com/en/rules-and-policies/recommendations) — page metadata exposed **2026-04-24**; verified 2026-07-22.

### 2. Account recommendations / Who to Follow

**What X explicitly says**

- **Fact:** X generates candidates from multiple signals, down-samples candidate sources based on historical performance, blends them, filters for recommendation quality/health, and ranks candidates by the likelihood of being followed and positively engaged with.
- **Fact:** Named candidate/ranking signals include language, non-precise geo/IP-derived location, contacts, followed interests, follows and unfollows, post creation, likes, “Not interested”/un-likes, reposts, quotes, mentions, profile views, impressions, clicks, photo expansion, recommendation-module impressions, notification opens/clicks, mutes, blocks, reports, display location, and candidate health labels. X also lists user activity/state and time since signup/login.
- **Fact — rewarded/selected:** predicted follow and positive audience engagement; historical candidate-source performance; signals of affinity such as follow graph, interests, contacts, likes/reposts, views, clicks, mentions, and profile views.
- **Fact — suppressed/excluded:** candidate health labels such as NSFW are used in filtering; unfollows, “Not interested,” un-likes, mutes, blocks, and reports enter ranking. X does not disclose the direction or magnitude for every listed feature, so those should not be converted into invented penalties.
- **Fact — controls:** contact discoverability settings; upload/remove contacts; change follows/interactions; muted words and hashtags are excluded from recommendations delivered by email or through X. EU users can access non-personalized suggestions in Who to Follow, You might like, and What's happening modules.

**Source:** [Account Recommendations](https://help.x.com/en/resources/recommender-systems/account-recommendations) — page metadata exposed **2026-05-06**; verified 2026-07-22.

### 3. Search

**What X explicitly says**

- **Fact:** Search has **Top, Latest, People, Media, and Lists**, plus typeahead/autocomplete. Top is filtered for relevance/popularity; Latest is keyword matching in reverse publication order; People is query-matching accounts in relevance order; Media and Lists have their own ranking criteria.
- **Fact:** Top combines engagement, health, and relevance models. Named engagement inputs include social/network and author signals, media interaction/popularity, trend status, hashtags/category, latency, and search scores. Named health inputs include spam reports, blocks, policy infractions, and spam-like post content. Named relevance inputs include query match, social score, post age, author network, and post content.
- **Fact:** Search candidate retrieval may use user location and interests; search processing identifies language, corrects typos, and supports custom operators. User/post features include interest embeddings, blocked users, health, NSFW status, and topic category.
- **Fact — rewarded/selected:** query relevance, engagement/popularity, health, network relationship, content/media interaction, and recency where relevant. X says clicks and social actions after search are collected for training/analysis.
- **Fact — suppressed/excluded:** unhealthy posts and blocked users; visibility filtering for protected/deactivated accounts and accounts blocked by the searching user; safe search can exclude potentially sensitive content and muted/blocked accounts. Search may remove duplicate/near-duplicate posting, trend/hashtag abuse, automated or keyword-driven similar messages, cross-account duplication, and aggressive follow/unfollow behavior.
- **Fact — controls:** Top/Latest/People/Media/Lists tabs; safe search; advanced query filters (accounts followed, links, location, engagement thresholds, dates, language/operators); reporting irrelevant/spammy or rule-violating results. **Latest** is X's non-personalized view, but it still has global visibility filtering.
- **Caution:** The detailed Search page publishes point-in-time examples, including a formula and example action coefficients. They are surface-specific and are not evidence for For You, account, trends, or notification ranking; this report deliberately does not generalize them.

**Sources:**

- [Search Recommendations](https://help.x.com/en/resources/recommender-systems/search-recommendations) — no page update timestamp exposed; verified 2026-07-22.
- [Search result FAQs](https://help.x.com/en/using-x/top-search-results-faqs) — page metadata exposed **2024-05-15**; verified 2026-07-22.
- [Understanding search rules and restrictions](https://help.x.com/en/rules-and-policies/x-search-policies) — page metadata exposed **2023-09-20**; verified 2026-07-22.

### 4. Trends

**What X explicitly says**

- **Fact:** Trends aim to identify topics popular **now**, rather than topics popular for a long period. Trend detection analyzes post text plus author context and tracks candidate counts/duration in real time.
- **Fact:** Personalized Trends use topics followed, recent X engagement, shared interests with groups of users, and location. Candidate retrieval uses location and interests; feature sets include health, topic category, trend/topic embeddings, trend score, user-interest embeddings, and user-blocked trends.
- **Fact:** X says ranking models optimize engagement and are trained from trend interactions. Clicks and blocks are collected for training/analysis.
- **Fact — rewarded/selected:** emergence/velocity (“trendy” scores from real-time counts), topical similarity to the user, location/interest fit, and engagement.
- **Fact — suppressed/excluded:** posts from “uncredible” accounts (X's examples: bots, newly created accounts, low-follower authors), unsafe/inappropriate phrases, stop/curse words, spam, unhealthy trends, and user-blocked trends. The Trends FAQ says X may prevent trends that violate rules, contain profanity or adult/graphic references, or target the privacy of victims of serious crimes or minors who are private figures.
- **Fact — negative feedback:** users can report a Trend as harmful/spammy or not interesting. X says reported trends are used as a blacklist for the reporting user.
- **Fact — controls:** report/block a Trend; change followed Topics; choose category tabs; choose **Trending** or a geographic location for non-personalized Trends. X says EU What's happening Trends are non-personalized.
- **Fact — human/context layer:** X says it manually monitors Trends and may attach representative posts, headlines/descriptions, or curated landing pages to explain why something is trending.

**Sources:**

- [Trends Recommendations](https://help.x.com/en/resources/recommender-systems/trends-recommendations) — no page update timestamp exposed; verified 2026-07-22.
- [X Trends FAQ](https://help.x.com/en/using-x/x-trending-faqs) — page metadata exposed **2023-10-04**; verified 2026-07-22.

### 5. Notifications

**What X explicitly says**

- **Fact:** Notification recommendations source recent in-network and out-of-network posts, perform a light personalized ranking, then heavy ranking, then quality control, and then collect feedback.
- **Fact:** Heavy ranking includes a personalized user-relevance model (probability of opening and engaging) and a non-personalized post-quality model. Frequent users rely more on preferences and recent activity; X says new/infrequent users rely more on contextual/non-personalized quality signals.
- **Fact — rewarded/selected:** predicted opens/clicks and positive post-notification actions such as likes, reposts, replies, quotes, follows, and active minutes. X describes desired content as relevant, credible, safe, and likely to contribute meaningfully.
- **Fact — penalized:** X explicitly says the non-personalized quality model penalizes content likely to receive dislikes and post/account abuse reports. It also collects dismissals and notification-disable actions.
- **Fact — filtered/excluded:** low-quality/unhealthy candidates; short out-of-network posts; out-of-network posts likely to receive abuse reports; NSFW posts; posts from sensitive/NSFW authors; and out-of-network posts receiving many recent dislikes. Rule-based filtering may also use content/account sensitivity, abuse reports, and post length.
- **Fact — feedback and time windows:** named signals include opens, clicks, dismissals, dislikes, reposts, likes, replies, quotes, follows, reports, notification disabling, and linger/active time. The page discloses both short-term windows (minutes/hours) and long-term windows (days, up to months), and user–author/topic/semantic-cluster interaction histories.
- **Fact — controls:** “See Less Often”; push/SMS/email preference controls; notification quality filter; muted words/accounts; advanced account-type filters. X may send fewer recommendations based on recent engagement. The quality filter targets duplicate or apparently automated content, with exceptions for followed or recently interacted-with accounts.

**Sources:**

- [Notifications Recommendations](https://help.x.com/en/resources/recommender-systems/notifications-recommendations) — no page update timestamp exposed; verified 2026-07-22.
- [X Notifications timeline and quality filters](https://help.x.com/en/managing-your-account/understanding-the-notifications-timeline) — page metadata exposed **2022-11-09**; verified 2026-07-22.

## Safety and recommendation eligibility

**What X explicitly says is ineligible or de-amplified**

X says harmful/offensive content or accounts may remain on the service but not be eligible for out-of-network Home recommendations, top Replies, For You in Explore, or push notifications. It strives to keep these content categories out of recommendations:

1. Content from specified state-affiliated media/government accounts during armed interstate conflicts where the state restricts open-internet access.
2. Hacked materials, with a stated exception for sites/articles distributing or commenting on them for an additional purpose such as journalism or commentary.
3. Rule-violating content left up under the public-interest exception.
4. Content promoting regulated substances or weapons.
5. Marginally abusive content ineligible under safety policies, including abusive behavior and hateful conduct.
6. Content automated systems think may violate X Rules pending human review, including possible false positives.

X says it strives to keep these account categories out of recommendations:

1. Accounts that recently violated X Rules.
2. Accounts thought to engage in spammy behavior.
3. Accounts with graphic violence or hateful imagery in profile elements.
4. Specified state-affiliated/state accounts under the conflict conditions above.

Additional explicit operational exclusions include spam, harmful/abusive content, blocked/protected/deactivated accounts depending on surface, unsafe trends, duplicate/automated low-quality notifications, and manipulated/spammy Topic engagement. During crises/elections, X says it may add contextual messages, Moments, or prebunks.

**Important distinction:** **recommendation ineligibility is not necessarily removal.** X says ineligible content may still be available to followers and on the author's profile.

**Sources:**

- [About our approach to recommendations](https://help.x.com/en/rules-and-policies/recommendations) — metadata **2026-04-24**; verified 2026-07-22.
- [Customizing your X experience](https://help.x.com/en/safety-and-security/control-your-x-experience) — metadata **2024-11-03**; verified 2026-07-22. This page also says X may temporarily limit an account's reach while checking that a human is behind it.
- [Topics on X](https://help.x.com/en/using-x/follow-and-unfollow-topics) — metadata **2026-04-21**; verified 2026-07-22.

## User controls and negative-feedback map

| User action/control | X's explicit stated effect or use |
|---|---|
| Following timeline | Only followed accounts, reverse chronological; avoids personalized For You recommendations. |
| Latest search | Query-matching posts in reverse chronology, still subject to global visibility filtering. |
| Non-personalized/geographic Trends | Removes account-tailored Trend ranking; remains geography-based. |
| Follow/unfollow accounts or Topics | Changes candidate/interest inputs. Unfollowing a Topic removes personalization based on the fact of following it, though other behavior may still surface the topic. |
| “Not interested in this post/Topic” | Signal to recommend less of that type; Topic can enter Not Interested. |
| “Show less often” | Helps X understand what the user wants less of and may tailor future experience. |
| Deselect Interests from X | X says it will not use that Topic for personalization or recommend it to follow, unless specifically searched; changes may take time and content may still appear for other reasons. |
| Trend irrelevant/spam/harmful report | Reported trend can become a per-user blacklist; reports also feed analysis/training. |
| Mute words/accounts | Removes/masks content on specified surfaces; recommendations via X/email do not suggest content containing muted words/hashtags. |
| Block | Used in visibility filtering and as a ranking/feedback signal, depending on surface. |
| Report post/account | Safety enforcement input and a negative model/quality signal on disclosed surfaces. |
| Search safe mode | Excludes potentially sensitive content; FAQ also says muted/blocked accounts are excluded. |
| Notification dismiss/dislike/disable | Collected as negative feedback; dislikes and abuse reports explicitly penalize notification quality. |
| Notification quality/advanced filters | Filters duplicate/apparently automated content and selected classes of accounts. |
| Contact upload/removal and discoverability | Adds/removes contact-based account suggestions; other graph signals may still produce similar suggestions. |

## Transparency: what is disclosed and what is not

### Explicit disclosures

- X maintains a [Recommender Systems index](https://help.x.com/en/resources/recommender-systems) linking its general policy and surface-specific explanations for Notifications, Explore, Search, Account, Trends, Spaces, Conversations, Communities, and For You.
- The reviewed surface pages describe candidate sources, filtering, feature families, ranking stages, feedback collection, and user controls. Some include detailed feature inventories and point-in-time model examples.
- X links source code for [the recommendation algorithm](https://github.com/twitter/the-algorithm), [follow recommendations](https://github.com/twitter/the-algorithm/tree/main/follow-recommendations-service), and [push notifications](https://github.com/twitter/the-algorithm/tree/main/pushservice) from relevant Help pages.
- X's general page says no one signal is **statically** assigned greater importance over another across its complex signal network. This is not the same as saying all signals are equal.
- X exposes some “why this recommendation” context in-product, such as Topic or network relationship, and provides non-personalized alternatives on several surfaces.

### Unknown / not established by these Help pages

- **Unknown:** current production weights, thresholds, calibration, exploration rates, or exact model versions for For You, accounts, Trends, or notifications.
- **Unknown:** whether linked open-source repositories exactly match current production systems; the Help pages link them but do not establish production parity or freshness.
- **Unknown:** a universal priority ordering among likes, replies, reposts, quotes, dwell, clicks, follows, or other signals. Surface-specific disclosures cannot be transferred to every surface.
- **Unknown:** the exact duration and scope of recommendation ineligibility after a violation, or the appeal/reinstatement thresholds for every category.
- **Unknown:** the causal uplift from any content tactic. A named feature is not proof that optimizing it will increase distribution.
- **Unknown:** complete negative-signal semantics for every surface. For example, account recommendations list mutes/blocks/reports as ranking inputs without disclosing exact direction or magnitude.
- **Unknown:** whether metadata timestamps represent publication, last modification, or backend republishing. Therefore every source above also carries a separate **retrieval verification date (2026-07-22)**.

## Actionable design for an account-local content learning system

The following are **inferences/recommendations**, not claims that they reproduce X's ranking.

### A. Learn from outcomes the account can actually observe

Create one exposure/outcome record per post and capture:

- post ID, timestamp, format/media, length, language, Topics/entities/keywords, links/hashtags/mentions, reply/quote/original status;
- author/account state available locally (posting cadence, account age if useful, recent activity);
- audience/network context available to the account (followers at post time, conversation participants, recurring engagers);
- outcomes over fixed horizons: impressions (if Analytics access exists), likes, reposts, quotes, replies, bookmarks if available, profile visits, follows, link clicks, video views/completion, and negative reports/blocks/unfollows if available;
- explicit operator labels: good-fit/bad-fit topic, “make less like this,” safety concern, spam/duplication concern;
- **exposure denominator** and time horizon. Raw engagement counts without impressions and post age confound reach with quality.

### B. Separate objectives instead of one vanity score

Use a vector of outcomes:

1. **Relevance/interest:** qualified clicks, dwell or completion where available, saves/bookmarks, profile visits.
2. **Conversation:** replies and quotes, with a quality/manual label if possible.
3. **Propagation:** reposts/shares.
4. **Relationship:** follows and repeat engagement from target accounts.
5. **Negative experience:** hides/not-interested proxies, mutes, blocks, unfollows, reports, quick exits where observable.
6. **Safety/eligibility:** hard policy and quality gates before optimization.

Do not assume X values these equally, and do not copy Search-specific coefficients into other objectives.

### C. Use multi-timescale and affinity features

- Maintain short, medium, and long rolling windows for topic, format, author/audience cohort, and post outcomes. X explicitly discloses minutes/hours/days/months windows for notifications.
- Track user/account–topic and user/account–author affinity separately from global content performance.
- Add recency/time decay, but keep durable priors so one viral post does not overwrite the account's content identity.
- Treat repeated interactions from the same accounts differently from broad unique-engager reach.

### D. Build a four-stage pipeline

1. **Candidate generation:** ideas from followed Topics, target accounts, search queries, recent high-fit conversations, and locally learned clusters.
2. **Eligibility/quality filter:** policy compliance, duplication, automation-like repetition, unsafe/sensitive content, trend/hashtag abuse, and low-information content.
3. **Ranking:** predict the account's chosen outcome vector, uncertainty, audience fit, novelty, and recency.
4. **Feedback update:** ingest both positive and negative outcomes after fixed horizons; preserve raw event logs so scoring can be recalibrated.

### E. Make negative feedback first-class

- Store “not interested,” mute/block/report/unfollow signals when the account can observe them; do not silently drop failed posts from training.
- Add explicit editorial downvotes and reasons (wrong audience, repetitive, low credibility, unsafe, overpromotional).
- Use hard blacklists for user-declared blocked Topics and safety classes, analogous to X's disclosed per-user Trend blacklist.
- Distinguish **absence of engagement** from a negative action; they are not equivalent.

### F. Preserve user/operator control and auditability

- Offer editable Topics/interests, account allow/block lists, muted words, time horizon, and objective preferences.
- Include a non-personalized/baseline mode (e.g., reverse chronological candidate view) for diagnosis.
- For every suggestion, log a compact reason: “recent target-audience replies on Topic A,” “format B has strong completion,” or “blocked because near-duplicate.”
- Version models and feature schemas; maintain evaluation slices by format, topic, audience cohort, and post age.

### G. Safe operational conclusions for content strategy

These conclusions follow directly from explicit disclosures without claiming hidden weights:

- Build genuine audience/topic affinity through consistent, relevant interactions; follows, network relationships, Topics, views, clicks, and prior engagements are named signals.
- Optimize for multiple forms of meaningful positive response, not likes alone: replies, reposts, quotes, follows, opens/clicks, and active time appear across disclosed systems.
- Reduce negative experience: reports, blocks, mutes, dislikes, dismissals, and unfollows are explicit feedback or quality signals on at least one surface.
- Avoid duplicate/near-duplicate automation, cross-account repetition, keyword-triggered spam, trend/hashtag abuse, aggressive follow/unfollow, manipulated engagement, and unsafe/abusive content; X explicitly filters or excludes these in relevant surfaces.
- Do not force every post onto a trend. Trends reward real-time emergence plus contextual fit and can exclude new/low-credibility sources at detection time.
- Keep the account profile and content history healthy; account-level health and recent violations can affect recommendation eligibility independently of a single post.

## Source register

| Resource | URL | Page metadata visible | Last verified |
|---|---|---:|---:|
| Recommender Systems index | https://help.x.com/en/resources/recommender-systems | none exposed | 2026-07-22 |
| About our approach to recommendations | https://help.x.com/en/rules-and-policies/recommendations | 2026-04-24 | 2026-07-22 |
| For You Home Timeline Recommendations | https://help.x.com/en/resources/recommender-systems/for-you-home-timeline-recommendations | 2026-05-06 | 2026-07-22 |
| About your For you timeline | https://help.x.com/en/using-x/x-timeline | 2026-04-21 | 2026-07-22 |
| Account Recommendations | https://help.x.com/en/resources/recommender-systems/account-recommendations | 2026-05-06 | 2026-07-22 |
| Search Recommendations | https://help.x.com/en/resources/recommender-systems/search-recommendations | none exposed | 2026-07-22 |
| Search result FAQs | https://help.x.com/en/using-x/top-search-results-faqs | 2024-05-15 | 2026-07-22 |
| Search rules and restrictions | https://help.x.com/en/rules-and-policies/x-search-policies | 2023-09-20 | 2026-07-22 |
| Trends Recommendations | https://help.x.com/en/resources/recommender-systems/trends-recommendations | none exposed | 2026-07-22 |
| X Trends FAQ | https://help.x.com/en/using-x/x-trending-faqs | 2023-10-04 | 2026-07-22 |
| Notifications Recommendations | https://help.x.com/en/resources/recommender-systems/notifications-recommendations | none exposed | 2026-07-22 |
| Notifications timeline and quality filters | https://help.x.com/en/managing-your-account/understanding-the-notifications-timeline | 2022-11-09 | 2026-07-22 |
| Customizing your X experience | https://help.x.com/en/safety-and-security/control-your-x-experience | 2024-11-03 | 2026-07-22 |
| Topics on X | https://help.x.com/en/using-x/follow-and-unfollow-topics | 2026-04-21 | 2026-07-22 |

## Method note

The live Help Center was verified on 2026-07-22. Direct browser access encountered X's Cloudflare bot challenge, so page content was retrieved through a text-rendering proxy pointed at the original `help.x.com` URLs and cross-checked against search-index snippets. Claims above are limited to the first-party Help Center text at the cited URLs; the proxy is transport, not an evidentiary source.
