# X recommendation algorithm findings

## Evidence boundary

The current repository snapshot is `xai-org/x-algorithm@0bfc2795d308` (2026-05-15). It describes itself as the core For You recommender, while the Phoenix README says the released code is representative except for scaling optimizations, uses a smaller frozen model, and is not the continuously trained production model. The historical/lineage snapshot is `twitter/the-algorithm@c54bec0d4e02` (2025-09-03). Exact live feature-switch weights, training mixtures, safety rules, and active experiments are not published.

## How the feed works

```text
viewer context + action history + graph/topic context
→ in-network and out-of-network candidate retrieval
→ candidate/post/author hydration
→ eligibility, age, seen, mute/block, duplication filters
→ Phoenix multi-action probability predictions
→ runtime-weighted action score
→ author-diversity and out-of-network adjustments
→ optional value-model reranking
→ top-K selection
→ visibility and conversation deduplication
→ feed blend
```

The 2026 code has more candidate paths than the simplified README diagram: Thunder, Tweet Mixer, Phoenix retrieval, Phoenix Topics, Phoenix mixture-of-experts, and cached posts. Query context includes action sequences, followed/muted/blocked/subscribed users, topics, starter packs, mutual follows, served/impression history, and other context.

## What the ranker predicts

The released Phoenix runner names 19 outputs:

- favorite, reply, repost, quote;
- photo expand, click, profile click, quoted click;
- video-quality view;
- share, DM share, copy-link share;
- dwell and dwell time;
- follow author;
- not interested, block author, mute author, report.

Current production-oriented scoring code adds more fields such as quoted-video view, click-dwell time, and not-dwelled. The score is a weighted combination of predicted actions. Runtime weights come from feature switches; the repository does not publish reliable live numeric values.

## What this means for content

These are bounded creator inferences, not direct weight disclosures:

| Code-level observation | Safe operating inference | Do not infer |
|---|---|---|
| Retrieval uses each viewer's history and network/context | Build repeated topical and audience coherence so the right viewers can form a clear history with the account | One niche or keyword guarantees distribution |
| Ranking predicts several positive and negative actions | Design for useful continuation: dwell, specific replies, repost/quote value, profile curiosity, follows, and low regret | Likes have a universal multiplier |
| Negative actions are modeled | Avoid bait, misleading framing, repetitive output, and irrelevant replies | Creator analytics reveal the full negative-feedback penalty |
| Age and already-seen/served filters exist | Timeliness and a steady flow of distinct ideas matter | A fixed first-hour threshold or exact post half-life is public |
| Author diversity attenuates repeated authors inside a feed response | More posts do not produce linearly more feed slots; each post needs a distinct job | Flooding X is a growth law |
| Out-of-network candidates are separately adjusted and retrieved | A post must be understandable and valuable beyond current followers | Follower count alone determines reach |
| Conversation deduplication and reply ranking exist | Replies should add standalone value and context, not generic applause | A reply-volume quota creates reach |
| Safety/spam/content-quality classifiers exist | Pass a factual, relevance, originality, and safety gate before publication | The `banger` classifier threshold is a creator-facing viral threshold |

## What the repositories do not answer

- No universal number of daily posts.
- No universal number of replies, follows, connections, or first-hour engagements.
- No stable public action weights.
- No guaranteed format winner.
- No proof that hashtags, links, X Premium, or a specific character count have a universal ranking effect across the For You feed.
- No creator-visible metric for `not interested`, block, mute, report, or every dwell signal.
- No basis for manufacturing engagement or coordinated interaction.

## Practical objective

Optimize a sequence, not a post:

```text
right viewer sees it
→ understands the promise quickly
→ spends intentional time
→ takes a high-intent action
→ experiences low regret
→ forms a useful history with the account
→ receives a coherent but non-repetitive next post
```

