# X / Twitter feed ranking and content distribution: historical-to-current mechanism map

**Research date:** 2026-07-22  
**Scope:** Primarily the personalized **For You** home feed. Search, Trends, replies, notifications, ads, Following, Communities, and account recommendations are separate systems/surfaces and should not be casually conflated with For You.

## Executive takeaways

1. **The best current public evidence is the xAI `x-algorithm` repository, created January 2026 and materially updated May 15, 2026.** It explicitly says its core system powers For You and contains production client constructors, current pipeline wiring, Phoenix retrieval/ranking, Thunder, feedback logging, visibility filtering, and Grox content-understanding code. That is stronger evidence than the March 2023 explainer or viral screenshots of 2023 defaults.
2. **Current For You is a multi-stage system, not one “algorithm.”** It retrieves recent in-network posts and ML-discovered out-of-network posts, hydrates context, applies eligibility filters, predicts multiple positive and negative actions, combines them with runtime weights, rescales for author diversity and network status, selects top candidates, then applies visibility/safety and blends non-post modules/ads.
3. **Phoenix is the current center of gravity.** Public code describes a two-tower transformer for ANN retrieval and a larger Grok-derived transformer ranker over a user’s action sequence. The production model is larger and continuously trained; the downloadable mini checkpoint is only a frozen representative model and demo corpus.
4. **“No hand-engineered features” does not mean “no heuristics, no graph, or one end-to-end LLM.”** Current orchestration still uses follow/block/mute graphs, topics, age/seen-history filters, weighted action heads, author-diversity decay, out-of-network multipliers, eligibility rules, visibility filtering, and blending. The statement is best read narrowly: Phoenix relevance modeling replaced thousands of manually engineered ranking features.
5. **Exact production weights are not public.** Current weights and thresholds are fetched from runtime feature-switch parameters. The repository exposes the formula and action heads, not trustworthy live values. Fixed ratios such as “a reply is worth 27 likes” are stale 2023 lore.
6. **Safety is mostly an eligibility/visibility layer around ranking, plus content-understanding classifiers.** X’s 2025 DSA report candidly says content can remain recommendation-eligible until systems flag it. This creates a detection-lag window in which engagement can amplify it.

---

## Evidence labels

- **[CURRENT—DIRECT]** X/xAI explicitly says the component powers the current For You feed, or code is wired through a `prod` constructor in the May 2026 repository.
- **[CURRENT—REPRESENTATIVE]** Official current release says code/model is representative, but production is larger, continuously trained, remotely configured, or omits scaling/internal details.
- **[TRANSITIONAL—2025]** Official September 2025 code snapshot showing the migration toward Phoenix/Grok while retaining the legacy feature stack. Useful bridge evidence, not proof of July 2026 live configuration.
- **[HISTORICAL]** Official older production description/release or paper. It proves what Twitter built/used then, not what X uses now.
- **[INFRASTRUCTURE/PAPER]** A reusable system, model, or research result that may have supported recommendations but is not itself proof of current For You production.
- **[POLICY/TRANSPARENCY]** Current official description of signals, risks, controls, or enforcement, without implementation detail.

---

## Historical timeline and what remains valid

| Era | Official mechanism | Evidence status in 2026 | What to carry forward |
|---|---|---|---|
| 2012 | Offline collaborative recommendation examples built with MapReduce/Scalding. [Engineering blog](https://blog.x.com/engineering/en_us/a/2012/generating-recommendations-with-mapreduce-and-scalding) | **[INFRASTRUCTURE/PAPER]** | Historical lineage only; not current For You evidence. |
| 2016 | GraphJet: real-time bipartite graph storage/traversal for recommendations. [GitHub](https://github.com/twitter/GraphJet), [VLDB paper](http://www.vldb.org/pvldb/vol9/p1281-sharma.pdf) | **[HISTORICAL/INFRASTRUCTURE]** | Explains UTEG-style “people you follow liked” collaborative filtering and low-latency graph retrieval. |
| 2017 | Home timeline deep neural ranking, with a very large feature set and predicted engagement. [Engineering blog](https://blog.x.com/engineering/en_us/topics/insights/2017/using-deep-learning-at-scale-in-twitters-timelines) | **[HISTORICAL]** | Establishes multi-feature learned ranking lineage, not current architecture. |
| 2020 | SimClusters: sparse, interpretable community embeddings derived from the follow graph; post embeddings update from likes. [KDD paper](https://dl.acm.org/doi/10.1145/3394486.3403370), [official code README](https://github.com/twitter/the-algorithm/blob/main/src/scala/com/twitter/simclusters_v2/README.md) | **[HISTORICAL]**, though still present as features in the 2025 snapshot | Do not assume it remains a primary candidate generator in 2026. Current Phoenix retrieval is the stronger public claim. |
| 2020–21 | Graph ML at Twitter and scalable graph neural network infrastructure. [Graph ML blog](https://blog.x.com/engineering/en_us/topics/insights/2020/graph-ml-at-twitter), [SIGN blog](https://blog.x.com/engineering/en_us/topics/insights/2021/simple-scalable-graph-neural-networks) | **[INFRASTRUCTURE/PAPER]** | Capability evidence, not direct live-feed evidence. |
| 2022 | TwHIN dense heterogeneous graph embeddings for users/posts and personalized recommendation. [paper](https://arxiv.org/abs/2202.05387), [official ML repo](https://github.com/twitter/the-algorithm-ml/tree/main/projects/twhin) | **[HISTORICAL]**; TwHIN feature hydrators appear in the 2025 snapshot | Do not present TwHIN as confirmed July 2026 production retrieval. |
| 2023 | Open-source stack: Earlybird/search for in-network, Tweet Mixer for out-of-network, UTEG/GraphJet, FRS, light ranker, ~6,000 hydrated features, heavy multi-task ranker, Home Mixer, heuristics, visibility filters. [official explainer](https://blog.x.com/engineering/en_us/topics/open-source/2023/twitter-recommendation-algorithm), [repo README](https://github.com/twitter/the-algorithm/blob/main/README.md), [Home Mixer README](https://github.com/twitter/the-algorithm/blob/main/home-mixer/README.md) | **[HISTORICAL]** | Valuable architecture baseline. Its fixed defaults, candidate shares, and named primary sources should not be treated as current. |
| Sept. 2025 | Large official code refresh adds Phoenix scoring/reranking, Grok annotations/topics, multimodal and transformer embeddings, numerous real-time aggregates, SimClusters/TwHIN/RealGraph features, category/media diversity, Grok safety filters, and feedback UI. [commit](https://github.com/twitter/the-algorithm/commit/c54bec0d) | **[TRANSITIONAL—2025]** | Strong evidence of migration and coexistence, but superseded by the 2026 xAI repository for current-mechanism claims. |
| Jan. 20 / May 15, 2026 | xAI release: Thunder in-network store + Phoenix ANN retrieval + Grok-derived Phoenix ranker, current Rust Home Mixer, Grox content understanding, visibility filters, ad blending, topics/MoE/legacy candidate sources, and an executable mini model. [repository](https://github.com/xai-org/x-algorithm), [May update commit](https://github.com/xai-org/x-algorithm/commit/0bfc2795) | **[CURRENT—DIRECT / REPRESENTATIVE]** | Primary public source as of research date. Last code push found via GitHub API: 2026-05-15. |

---

## Current For You mechanism map

### 1. Request and user-context hydration

**Mechanism**
- User action sequences are fetched separately for retrieval and scoring. Phoenix consumes recent post/author/action/product-surface events.
- Current query context also includes followed, blocked, muted and subscribed accounts; followed/inferred Grok topics; starter packs; mutual-follow data; impression Bloom filters; cached/served history; coarse user/device/location context; and experiments/feature switches.

**Evidence**
- **[CURRENT—DIRECT]** Current production wiring: [`phoenix_candidate_pipeline.rs`](https://github.com/xai-org/x-algorithm/blob/main/home-mixer/candidate_pipeline/phoenix_candidate_pipeline.rs).
- **[CURRENT—REPRESENTATIVE]** Phoenix input/attention design: [`phoenix/README.md`](https://github.com/xai-org/x-algorithm/blob/main/phoenix/README.md).
- **[POLICY/TRANSPARENCY]** X says signals include onboarding interests, accounts and Topics followed, likes, reposts and other engagement, plus content popular in one’s network: [2025 DSA systemic-risk report (PDF)](https://transparency.x.com/content/dam/transparency-twitter/dsa/2025-x-dsa-sra-summary-report.pdf), pp. 8–9.

**Interpretation**
- The explicit/implicit interaction stream is the fastest personalization feedback loop.
- Graph and preference data have not disappeared; they moved partly outside the neural ranker into retrieval, context, filtering, cold start, and policy controls.

### 2. Candidate generation

#### In-network: Thunder

- **[CURRENT—DIRECT]** Thunder consumes create/delete events, keeps recent per-author post stores in memory, and retrieves recent posts from followed accounts. It is the current replacement/alternative to treating Earlybird search as the canonical in-network source.
- Sources: [current README](https://github.com/xai-org/x-algorithm#thunder), [`thunder/`](https://github.com/xai-org/x-algorithm/tree/main/thunder), [`thunder_source.rs`](https://github.com/xai-org/x-algorithm/blob/main/home-mixer/sources/thunder_source.rs).

#### Out-of-network: Phoenix retrieval

- **[CURRENT—DIRECT]** Phoenix narrows a global corpus with a two-tower model: a transformer user tower encodes engagement history; an item/candidate tower produces normalized embeddings; approximate nearest-neighbor/dot-product search returns top candidates.
- **[CURRENT—REPRESENTATIVE]** The public mini model and sports corpus are a frozen demo. Production uses a larger model and continuously trained data.
- Sources: [Phoenix README](https://github.com/xai-org/x-algorithm/blob/main/phoenix/README.md), [`recsys_retrieval_model.py`](https://github.com/xai-org/x-algorithm/blob/main/phoenix/recsys_retrieval_model.py).

#### Other current sources in orchestration

- **[CURRENT—DIRECT CODE, CONFIGURATION UNCERTAIN]** The May 2026 production pipeline constructs sources for Thunder, Phoenix, Phoenix Topics, Phoenix MoE, cached posts, and a Tweet Mixer client; the outer feed also blends ads, Who to Follow, prompts, and push-to-home items.
- This matters because the top-level README’s simplified “Thunder + Phoenix” diagram is not exhaustive.
- Sources: [`phoenix_candidate_pipeline.rs`](https://github.com/xai-org/x-algorithm/blob/main/home-mixer/candidate_pipeline/phoenix_candidate_pipeline.rs), [`for_you_candidate_pipeline.rs`](https://github.com/xai-org/x-algorithm/blob/main/home-mixer/candidate_pipeline/for_you_candidate_pipeline.rs).

#### Legacy graph retrieval

- **[HISTORICAL]** UTEG traversed a weighted follow graph to find recently liked posts and retained 24–48 hours of interactions: [UTEG README](https://github.com/twitter/the-algorithm/blob/main/src/scala/com/twitter/recos/user_tweet_entity_graph/README.md).
- **[HISTORICAL]** SimClusters provided community-to-post ANN; FRS supplied posts from recommended accounts; Earlybird supplied roughly half of 2023 candidates.
- **Current conclusion:** legacy Tweet Mixer compatibility remains in current code, but there is no official basis to claim the old 2023 source mix, its “50%” split, or UTEG/SimClusters as the primary 2026 retrieval path.

### 3. Graph signals and embeddings

| Signal/representation | Historical role | Best current reading |
|---|---|---|
| Follow graph | SimClusters communities, RealGraph pair affinity, UTEG seeds, FRS | **Still current as context and candidate eligibility** through followed/blocked/muted/subscribed lists, Thunder retrieval, mutual-follow features, and cold-start controls. |
| RealGraph | GBDT/decayed interaction score for likelihood one user interacts with another. [README](https://github.com/twitter/the-algorithm/blob/main/src/scala/com/twitter/interaction_graph/README.md) | **[HISTORICAL/TRANSITIONAL]** RealGraph feature hydrators appeared in Sept. 2025, but the 2026 Phoenix design does not name it as the main model. |
| SimClusters | Sparse ~145k-community embeddings; long-term interests and post ANN | **[HISTORICAL/TRANSITIONAL]** useful conceptual predecessor, not confirmed main 2026 retrieval. |
| TwHIN | Dense user/post graph embedding trained from heterogeneous engagements | **[HISTORICAL/TRANSITIONAL]** present in the 2025 feature stack; not a stated core of 2026 Phoenix. |
| Phoenix hash embeddings | Multiple hashes for user, item/post, author, action, and surface tokens; transformer sequence modeling | **[CURRENT—REPRESENTATIVE]** core current public model design. |
| Grox multimodal/content embeddings | Classifies/summarizes text/media and creates multimodal post embeddings | **[CURRENT—DIRECT CODE, DOWNSTREAM USE PARTLY OPAQUE]** current service exists, but the public repo does not fully expose how every embedding is indexed or fed to production Phoenix. |

**Important nuance:** The released Phoenix ranker diagram shows post IDs, author IDs, actions and product surface—not raw post text—as its core sequence inputs. Grox separately performs multimodal content understanding. Therefore “Grok reads every post semantically and directly ranks it” is stronger than the public evidence supports.

### 4. Hydration and eligibility filtering

**Before scoring**
- Deduplicate post IDs and reposts.
- Drop candidates with missing core data, self-posts, old posts, previously seen/served posts, inaccessible subscription content, muted keywords, and blocked/muted authors.
- Apply video/topic/new-user conditions.

**Freshness**
- **[CURRENT—DIRECT]** Thunder is event-driven and retains a recent window; an age filter removes posts over a runtime maximum; previously seen/served history prevents immediate repetition.
- **Unknown:** The live maximum age and source quotas are runtime parameters, not trustworthy constants in the public release. There is no basis for a universal “X only ranks posts from the last N hours” rule.

Sources: [current README filtering section](https://github.com/xai-org/x-algorithm#filtering), [`age_filter.rs`](https://github.com/xai-org/x-algorithm/blob/main/home-mixer/filters/age_filter.rs), [`previously_seen_posts_filter.rs`](https://github.com/xai-org/x-algorithm/blob/main/home-mixer/filters/previously_seen_posts_filter.rs), [`author_socialgraph_filter.rs`](https://github.com/xai-org/x-algorithm/blob/main/home-mixer/filters/author_socialgraph_filter.rs).

### 5. Ranking objective

#### Phoenix prediction

- **[CURRENT—DIRECT/REPRESENTATIVE]** A Grok-derived transformer attends over user/history context and scores each candidate independently (“candidate isolation”). It predicts action probabilities rather than one monolithic quality score.
- Current public heads include likes/favorites, replies, reposts/quotes, clicks and profile clicks, photo expansion, qualified video view, shares/DM/copy-link, dwell/dwell time, following the author, and negative actions such as Not Interested, block, mute, report, and not-dwelled.
- Sources: [Phoenix README](https://github.com/xai-org/x-algorithm/blob/main/phoenix/README.md), [`ranking_scorer.rs`](https://github.com/xai-org/x-algorithm/blob/main/home-mixer/scorers/ranking_scorer.rs).

#### Score composition

- **[CURRENT—DIRECT]** The ranker computes a weighted sum of predicted action probabilities, normalizes it, applies author-diversity decay, then applies a configurable out-of-network factor. New users and topic requests can receive different OON treatment.
- The final weights are loaded from runtime feature-switch parameters. They are not hardcoded public production truths.
- A separate VM ranker is also invoked after Phoenix and weighted ranking in current pipeline wiring; its internals/configuration are not fully public.
- Sources: [`ranking_scorer.rs`](https://github.com/xai-org/x-algorithm/blob/main/home-mixer/scorers/ranking_scorer.rs), [`phoenix_candidate_pipeline.rs`](https://github.com/xai-org/x-algorithm/blob/main/home-mixer/candidate_pipeline/phoenix_candidate_pipeline.rs).

#### What the public evidence does *not* establish

- It does not reveal exact live action weights, cohort/experiment overrides, model size, all training labels, calibration, quotas, or VM ranker logic.
- It does not establish that a single observed engagement causally grants a fixed impression multiplier.
- It does not disclose a direct long-term objective such as retention or “time spent” in the current final formula. Dwell/watch predictions are present, but claims about optimizing outrage, subscriptions, revenue, or session length need separate evidence.

### 6. Diversity and balance

- **[CURRENT—DIRECT]** Author diversity: repeated posts from the same author receive progressively decayed scores with a floor.
- **[CURRENT—DIRECT]** Repost and conversation deduplication; previously seen/served removal.
- **[CURRENT—DIRECT]** In-network/out-of-network balance is influenced by an OON multiplier; topic/new-user contexts can differ.
- **[TRANSITIONAL—2025]** The 2025 Home Mixer snapshot also contained category diversity, cluster/media deduplication, CLIP/media cluster features, and richer listwise selectors. Their existence proves active experimentation/transition, not that all remain live in July 2026.
- **[POLICY/TRANSPARENCY]** X acknowledges personalization can elevate particular sources and reduce pluralism; non-profiled/reverse-chronological options are mitigation controls.

Sources: [`ranking_scorer.rs`](https://github.com/xai-org/x-algorithm/blob/main/home-mixer/scorers/ranking_scorer.rs), [2025 DSA report](https://transparency.x.com/content/dam/transparency-twitter/dsa/2025-x-dsa-sra-summary-report.pdf).

### 7. Safety, integrity and reach controls

#### Current code path

- Pre-ranking eligibility includes social-graph and preference filters.
- Post-selection visibility filtering can remove deleted, spam, violent/gore, and otherwise ineligible content; ancillary visibility and conversation-dedup filters also run.
- Grox contains post-safety, PTOS policy/category, spam-comment, reply-ranking, “banger” screening, summarization, and multimodal embedding plans.
- Ad blending tracks sensitive-content boundaries and brand-safety signals.

Sources: [`phoenix_candidate_pipeline.rs`](https://github.com/xai-org/x-algorithm/blob/main/home-mixer/candidate_pipeline/phoenix_candidate_pipeline.rs), [`vf_filter.rs`](https://github.com/xai-org/x-algorithm/blob/main/home-mixer/filters/vf_filter.rs), [`grox/`](https://github.com/xai-org/x-algorithm/tree/main/grox), [`safe_gap_blender.rs`](https://github.com/xai-org/x-algorithm/blob/main/home-mixer/ads/safe_gap_blender.rs).

#### Transparency/policy constraints

- **[POLICY/TRANSPARENCY]** Current X recommendations use safety models and eligibility requirements; content labeled under relevant policies becomes ineligible for recommendation. Minors receive additional sensitive-content/ad protections.
- **[POLICY/TRANSPARENCY]** X explicitly states that until an account/content is flagged as violative or potentially violative, it can remain eligible for amplification and accumulate engagement. Safety should therefore be modeled as an imperfect, delayed gate—not a perfect precondition.
- **[POLICY/TRANSPARENCY]** Civic-integrity enforcement can exclude a post from Search, Trends, recommended notifications, For You and Following, and downrank it in replies.

Sources: [2025 DSA report](https://transparency.x.com/content/dam/transparency-twitter/dsa/2025-x-dsa-sra-summary-report.pdf), [X approach to recommendations](https://help.x.com/en/rules-and-policies/recommendations), [X recommender systems index](https://help.x.com/en/resources/recommender-systems).

### 8. Feedback loops

1. **Behavior → model context:** likes, replies, reposts, clicks, profile visits, dwell/video views, follows, shares, Not Interested, block/mute/report are collected as action history and/or user controls.
2. **Impression/served loop:** current side effects publish seen IDs, served candidates, client events, reranking data, experiment data and scored statistics to Kafka/caches. Served/impression history affects subsequent filtering.
3. **Continuous training:** X says production Phoenix trains continuously on real-time engagement data; the OSS checkpoint is frozen.
4. **Popularity/social proof loop:** network engagement and predicted engagement increase distribution; more impressions produce more training data. The DSA report explicitly recognizes amplification and the pre-flagging eligibility window.
5. **Negative feedback loop:** negative-action heads lower expected score, while direct block/mute/Not Interested controls also alter eligibility/history.
6. **Safety feedback:** automated systems are validated and monitored against human-review agreement; anomalies can trigger retraining/adjustment. This is a moderation-model feedback loop, distinct from ranking engagement optimization.

Sources: [Phoenix README](https://github.com/xai-org/x-algorithm/blob/main/phoenix/README.md), [`side_effects/`](https://github.com/xai-org/x-algorithm/tree/main/home-mixer/side_effects), [2025 DSA report](https://transparency.x.com/content/dam/transparency-twitter/dsa/2025-x-dsa-sra-summary-report.pdf).

---

## Stale or misleading popular claims

| Popular claim | Assessment as of 2026-07-22 | Why |
|---|---|---|
| “A reply is worth 27 likes” / “author-engaged reply is worth 150 likes.” | **Stale and misleading.** | These ratios circulate from 2023-era defaults/config interpretations. Current scoring loads runtime parameters and predicts a much larger action set. Even in 2025 public code, exposed defaults are often zero placeholders with real values supplied remotely. A probability weight is not the same as a causal boost per observed action. |
| “Likes are 30×, reposts 20×, replies 1×.” | **Conflicting stale lore.** | Different posts inverted or misread model weights and engagement counts. The system ranks by predicted probabilities, calibration/debiasing, filters and rescoring—not by adding fixed points to a published post after each action. |
| “Posting links is penalized” or “images/videos get a guaranteed boost.” | **Unproven as a universal rule.** | Current heads include open-link, photo-expand, dwell and video-quality-view predictions, and eligibility depends on video duration. That supports format-specific modeling, not a universal media bonus or external-link penalty. |
| “X still uses the 2023 Earlybird + UTEG + SimClusters stack as the algorithm.” | **Historically accurate, currently incomplete.** | Phoenix and Thunder are now the explicit core. Current code retains Tweet Mixer compatibility and graph context, but old source shares and primary-component claims are stale. |
| “50% of For You is in-network and 50% out-of-network.” | **2023 snapshot, not a current guarantee.** | The old README called search-index roughly 50%. Current source mix, OON factor and experiments are remotely configured and cohort/context dependent. |
| “The algorithm has ~6,000 handcrafted features.” | **Historical.** | The 2023 Home Mixer README said ~6,000 features. Current xAI release says Phoenix removed hand-engineered relevance features; however, many non-neural filters, graph contexts, hydrators and business rules remain. |
| “The new feed is one Grok LLM that reads every post.” | **Overstatement.** | Phoenix is a recommender transformer adapted from Grok-1 and appears tokenized around IDs/actions/history; Grox handles multimodal semantic understanding separately. Public code does not prove every raw post is semantically read inline by one model. |
| “There are no heuristics or manual rules anymore.” | **False if read broadly.** | Current code has age/seen filters, social-graph exclusions, weighted heads, author diversity, OON factors, video/topic rules, safety eligibility, blending, and ads constraints. “No hand-engineered features” is a narrow model-feature claim. |
| “Blue/Premium accounts get a universal 4× ranking boost.” | **Not supported as a current universal rule.** | Verification/subscription status has existed as a feature/eligibility input and may affect product affordances, but the current public core formula does not disclose a universal 4× multiplier. Presence of a feature is not proof of a fixed boost. |
| “Shadowban means one hidden account-wide score.” | **Misleading simplification.** | Public evidence shows multiple eligibility rules, safety labels, surface-specific visibility policies, downranking clues and post/account controls—not one disclosed universal scalar. |
| “Following is always pure reverse chronology.” | **Needs surface/policy caveat.** | Following is the non-profiled account-follow feed, but ads/modules can be mixed and policy/visibility filters still apply; X’s civic-integrity report says enforced posts can be excluded from Following too. |
| “The source code shows the complete live algorithm.” | **False.** | Public repositories omit production weights, all runtime feature switches, remote services, model scale/optimizations, VM ranker internals, adversarial safety rules and experiment allocation. Open code is architecture evidence, not a reproducible mirror of every live decision. |

---

## Practical content-distribution model for an agentic X system

A defensible operational model is:

`eligible audience/corpus → candidate recall → predicted per-user action value → diversity/network rescoring → safety/visibility → blending/serving → observed feedback → future retrieval/ranking`

Implications:

- Optimize for **audience-action fit**, not one mythical global engagement ratio. The model estimates different actions for different viewers.
- Early distribution depends on both **in-network recency** and **out-of-network embedding retrieval**; clear author/audience consistency can help the system infer who should see a post, but the exact semantic contribution is opaque.
- **Negative signals are first-class.** Provoking replies can still lose if predicted blocks, mutes, reports, Not Interested, or non-dwell rise.
- Repetition is bounded by **author diversity, deduplication, and seen-history**; volume alone does not linearly buy feed slots.
- Freshness matters through real-time ingestion and age/served filters, but there is no verified universal posting-time or lifespan constant.
- Safety labels and eligibility can cut distribution across surfaces. Detection lag means risky virality may occur before enforcement, but exploiting it is neither durable nor safe.
- Treat weights, quotas and format tactics as **experiment-dependent**. Track impressions, follows, dwell/video completion, shares, negative feedback proxies and audience quality rather than optimizing only likes/replies.

---

## Primary source index

### Current official open source
- xAI current For You repository: https://github.com/xai-org/x-algorithm
- May 15, 2026 update commit: https://github.com/xai-org/x-algorithm/commit/0bfc2795
- Phoenix architecture/model caveats: https://github.com/xai-org/x-algorithm/blob/main/phoenix/README.md
- Current production pipeline wiring: https://github.com/xai-org/x-algorithm/blob/main/home-mixer/candidate_pipeline/phoenix_candidate_pipeline.rs
- Current weighted multi-action ranking/diversity/OON: https://github.com/xai-org/x-algorithm/blob/main/home-mixer/scorers/ranking_scorer.rs
- Current filters: https://github.com/xai-org/x-algorithm/tree/main/home-mixer/filters
- Current feedback side effects: https://github.com/xai-org/x-algorithm/tree/main/home-mixer/side_effects
- Grox content understanding/safety: https://github.com/xai-org/x-algorithm/tree/main/grox

### Historical and transitional official open source
- 2023/2025 `the-algorithm`: https://github.com/twitter/the-algorithm
- 2023 official architecture explainer: https://blog.x.com/engineering/en_us/topics/open-source/2023/twitter-recommendation-algorithm
- Sept. 2025 bridge snapshot: https://github.com/twitter/the-algorithm/commit/c54bec0d
- Historical ML models: https://github.com/twitter/the-algorithm-ml
- SimClusters code: https://github.com/twitter/the-algorithm/tree/main/src/scala/com/twitter/simclusters_v2
- RealGraph code: https://github.com/twitter/the-algorithm/tree/main/src/scala/com/twitter/interaction_graph
- UTEG code: https://github.com/twitter/the-algorithm/tree/main/src/scala/com/twitter/recos/user_tweet_entity_graph
- Visibility filtering: https://github.com/twitter/the-algorithm/tree/main/visibilitylib

### Papers and engineering
- SimClusters (KDD 2020): https://dl.acm.org/doi/10.1145/3394486.3403370
- TwHIN (KDD 2022): https://arxiv.org/abs/2202.05387
- GraphJet (VLDB 2016): http://www.vldb.org/pvldb/vol9/p1281-sharma.pdf
- Deep learning in timelines (2017): https://blog.x.com/engineering/en_us/topics/insights/2017/using-deep-learning-at-scale-in-twitters-timelines
- Graph ML at Twitter (2020): https://blog.x.com/engineering/en_us/topics/insights/2020/graph-ml-at-twitter

### Current transparency/help
- 2025 X DSA systemic-risk assessment: https://transparency.x.com/content/dam/transparency-twitter/dsa/2025-x-dsa-sra-summary-report.pdf
- X Transparency Center: https://transparency.x.com/
- X recommender-system disclosures: https://help.x.com/en/resources/recommender-systems
- For You disclosure: https://help.x.com/en/resources/recommender-systems/for-you-home-timeline-recommendations
- Approach to recommendations: https://help.x.com/en/rules-and-policies/recommendations

## Confidence and gaps

**High confidence:** overall 2026 pipeline shape, Phoenix/Thunder roles, current action-head families, runtime-weighted score composition, author diversity, OON rescoring, main filters, continuous training claim, and visibility/feedback side effects.  
**Medium confidence:** which optional current sources/features are enabled for each user, exact role of legacy Tweet Mixer, and how Grox embeddings enter production retrieval/ranking.  
**Low/unknown:** live numerical weights and thresholds, source quotas, model scale, complete training objective, VM ranker internals, experiment allocation, adversarial safety rules, and causal per-action “boosts.”
