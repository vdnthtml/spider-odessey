# Content Intelligence Agent Architecture

This system is not a content generator. It is a content intelligence agent.

Mission:

```text
World signals
→ Ved Lens
→ Strong angles
→ Platform-native content
→ Metrics feedback
→ Better hooks
→ Better formats
→ Stronger authority
→ More repeatable virality
→ Helixar narrative gravity
```

## Operating thesis
The agent should never ask only: "what is trending?"

It should ask:

> What trend reveals a system Ved can explain better than everyone else?

Ved's goal is not to become an AI news account. The goal is to make people say: "I never thought about it like that."

## Agent loop

### 1. Collect
Daily collector pulls permitted public metadata from:
- RSS/news: TechCrunch, The Verge, MIT Tech Review, VentureBeat, Axios, CNBC, Product Hunt.
- Developer/AI surfaces: Hacker News, GitHub Trending, Hugging Face, arXiv.
- Manual/API inputs: X debates, LinkedIn creator posts, Instagram/Reels trends, TikTok Creative Center, Google Trends exports/API where available.
- Personal performance data: Instagram, X, LinkedIn, YouTube/TikTok exports or official APIs when credentials/scopes exist.

Runnable collector:

```bash
cd /Users/vedantswami/ved-viral-os
python3 scripts/daily_public_signal_scan.py --limit-per-source 8 --top 20
```

### 2. Turn every input into a signal card
Schema: `schemas/signal_card.schema.json`.

Every card must include:
- what happened
- why people care
- surface narrative
- hidden incentive
- contrarian angle
- Ved relevance
- content pillar
- possible hook
- evidence links
- risk level
- scores

### 3. Score relevance
Score 1-10:
- Ved Lens Fit
- Audience Pain
- Contrarian Potential
- Timeliness
- Platform Fit
- Shareability
- Founder Credibility Fit
- Helixar Bridge
- Evidence Strength
- Risk Level

Only priority >= 7 becomes a content candidate unless Ved overrides.

### 4. Generate five angles per winner
For every winning signal:
1. Bullshit Audit angle
2. Founder Reality angle
3. Systems Behind Success angle
4. Future Belief angle
5. Structural Virality angle

### 5. Create content briefs
Schema: `schemas/content_brief.schema.json`.

Each brief must include:
- why this topic matters now
- why it fits Ved
- target platform
- hook options
- script/post draft
- visual direction
- caption
- CTA
- expected metric
- risk check
- repurpose plan

### 6. Run hook experiments
Schema: `schemas/hook_experiment.schema.json`.

Daily minimum: 5 hooks per promoted idea.
Weekly batch mode: 100+ hooks/scripts/posts across pillars, but only top-scored, risk-passed drafts reach approval queue.

### 7. Apply visual intelligence
Use direct camera when:
- belief-heavy
- Ved's face adds conviction
- raw founder energy matters

Use carousel when:
- framework/steps/layers
- audience will save it

Use generated image when:
- metaphor needs visual memory
- premium Helixar-style asset helps
- no text/logos/people unless explicitly requested

### 8. Feedback loop
Every 24h/72h/7d:

```text
Structural Virality Score =
(Shares + Saves + Reposts + Quote Posts + High-Intent Comments + DMs) / Views
```

Classify each post:
- Kill
- Repackage
- Double down
- Turn into series
- Turn into LinkedIn
- Turn into Reel

### 9. Memory loop
Schema: `schemas/memory_object.schema.json`.

Maintain:
- Ved Dogma Memory
- Voice Memory
- Best Hooks Memory
- Rejected Hooks Memory
- Winning Phrases Memory
- Audience Objection Memory
- Platform Performance Memory
- Content Pillar Performance Memory
- Founder Story Bank
- Helixar Narrative Bank
- Startup Audit Bank
- Trend Memory
- Competitor Content Memory

## Publishing constraints
Thought can be sharp. Publishing must be precise.

Never:
- make unproven fraud claims
- personally attack individuals
- confuse inference with fact
- publish raw bitterness
- create empty rage bait
- copy creators
- fake metrics
- violate platform APIs/ToS
- automate fake engagement

Everything that posts, comments, DMs, likes, shares, votes, or mentions Helixar remains approval-gated.
