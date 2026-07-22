---
name: demand-intelligence-systems
description: "Build Demand Intelligence Engines: separate trend-detection and market-gap agents that convert raw signals into validated commercial demand bets."
version: 1.0.0
author: Hermes Agent
license: MIT
platforms: [linux, macos, windows]
metadata:
  hermes:
    tags: [research, market-intelligence, agents, demand-generation, product-strategy]
    related_skills: [google-workspace, test-driven-development]
---

# Demand Intelligence Systems

## When to use

Use this when building or operating systems that:

- monitor internet/source signals for market movement,
- detect underserved pain or arbitrage gaps,
- connect trends to pain to produce commercial demand bets,
- create client briefs, content angles, open-source wedges, outbound lists, or product experiments.

This is not a generic “browse the internet for ideas” workflow. The output must be commercially useful demand intelligence.

## Core architecture

Keep the trend agent and market-gap agent separate:

```text
Raw internet signals
        ↓
Source radars
        ↓
Signal normalizer
        ↓
Trend Radar agent
“What is starting to move?”
        ↓
Trend Thesis Card
        ↓
Arbitrage / Market Gap agent
“Where is this movement creating painful unmet demand?”
        ↓
Arbitrage Opportunity Card
        ↓
Demand Bet
“What should we build, write, open-source, sell, or test?”
```

For Helixar, the standard names are:

- **Sherlock** = Trend Radar
- **Moriarty** = Arbitrage / Market Gap Radar
- System = **Demand Intelligence Engine**

Reference detail from the original Helixar build is in `references/helixar-sherlock-moriarty.md`.

For packet-driven, isolated fixture-only agent-and-UI builds, use `references/fixture-only-mvp.md`. It covers the typed backend/UI boundary, fixture oracle classes, deterministic replay, browser evidence, safety checks, commit/Dystopia handoff, and the distinction between fixture acceptance and live readiness.

## Output discipline

Do not produce “interesting ideas.” Produce one or more of:

- client brief,
- content wedge,
- open-source asset,
- public experiment,
- outbound target list,
- partnership map,
- product experiment,
- market brief,
- validated demand bet.

A useful shorthand:

> Trend Radar tells where the wind is blowing. Arbitrage Radar tells where people are still stuck. The opportunity is where wind meets friction.

## Evidence packets before synthesis

Do not jump from a URL or search snippet directly to a trend, demand bet, or publishable post. Every retained item should first become an evidence packet:

```text
source_url
source_type
published_or_observed_at
exact_evidence
problem_or_shift
who_it_matters_to
why_now
operator_or_creator_connection
possible_claim
claim_boundary
proof_lead
candidate_actions[]
hook_or_message_tensions[]
confidence
expiry_or_recheck_at
```

Define where each source gets its data and what value it may contribute:

- official product/engineering/help pages → verified product or policy disclosure;
- GitHub releases, issues, and repositories → inspectable implementation movement, defects, workarounds, and proof leads;
- Product Hunt and launch directories → supply-side category movement and positioning, not demand by themselves;
- Hacker News and permitted public communities → objections, workaround language, and attention at capture time, not market size;
- company product, pricing, changelog, research, careers, and customer pages → category direction, buying/hiring signals, and claims requiring independent validation;
- owner-added references → exact mechanisms and hypotheses, never hidden platform analytics;
- owner-authorized account/outcome data → local learning, with date range, provenance, sample size, and unknowns preserved.

If a source is gated, stale, weakly matched, or methodologically insufficient, retain a skipped-source receipt instead of filling the gap with plausible claims.

For content systems, the radar supplies evidence packets and proof leads, not final first-person prose. Final generation still requires a creator-owned source, explicit claim boundary, reader job, and value/proof gate.

## Recommended implementation sequence

1. **Define schemas first**
   - `Signal`
   - `TrendThesisCard`
   - `ArbitrageOpportunityCard`
   - `DemandBet`
   - `EngineResult`

2. **Write failing tests first**
   - Trend agent rejects single-source noise.
   - Trend agent emits a thesis card only from diverse behavioral signals.
   - Arbitrage agent rejects theoretical pain without workaround evidence.
   - Arbitrage agent creates an opportunity only when trend + repeated pain overlap.
   - CLI/file ingestion handles saved signal fixtures.

3. **Build source radars as replaceable ingestion modules**
   Start with a small MVP before adding all possible sources:
   - Hacker News
   - GitHub
   - Product Hunt if token exists
   - tech/news RSS
   - Reddit or permitted community sources
   - Stack Exchange
   - Search/Serper alternatives and complaint queries

4. **Normalize every raw item into a `Signal`**
   Required fields should include source, source type, URL, timestamp, raw text, author/entity, engagement, detected topic, detected problem, persona, geo, industry, signal type, and confidence.

5. **Run Trend Radar**
   Cluster by topic and output Trend Thesis Cards only when hard filters pass.

6. **Run Arbitrage Radar**
   Match trend cards against pain/workaround/review signals and output Arbitrage Opportunity Cards only when hard filters pass.

7. **Create demand bets downstream**
   For each validated opportunity, generate:
   - content angle,
   - open-source angle,
   - outbound angle,
   - client angle,
   - first action,
   - SEO/GEO execution plan: competitor anchor, keyword expansion sources, media-rich content architecture, backlink/linkable-asset plan, Reddit/LLM capture angles, internal links, and monetization hypothesis.

8. **Add a CLI and saved-signal mode**
   Live internet sources are noisy/gated. Always support a deterministic `--signals-file` path for tests, fixtures, demos, and repeatable debugging.

9. **Verify at the authorized readiness level**
   - Fixture-only MVP: the deterministic fixture pack must produce the expected trends/opportunities/bets, receipts, hashes, and UI states with zero external reads/writes. Exercise the real local UI and capture screenshot evidence.
   - Live/shadow phase: only when separately authorized, run a lawful live smoke that reports skipped/gated sources honestly. It may produce no demand bet when pain evidence is insufficient.
   - Never add live access merely to satisfy a generic checklist when the approved scope is explicitly fixture-only.

## Trend Radar hard filters

Reject a trend if:

- only one source mentions it,
- no builder/user behavior exists,
- it is just a funding announcement,
- no identifiable user segment exists,
- it cannot lead to content, product, outreach, or client value,
- it is already mainstream and saturated.

## Arbitrage Radar hard filters

Reject an opportunity if:

- pain is theoretical,
- posts are mostly vendor marketing,
- users are not trying workarounds,
- many good solutions already exist,
- buyer is unclear,
- users cannot be reached,
- testing requires massive infrastructure before any wedge can be validated.

## Scoring model

Use separate scores; do not collapse everything into one vague confidence number.

### Trend Score

- 25% velocity
- 20% source diversity
- 20% adoption proof
- 15% novelty
- 10% commercial relevance
- 10% credibility

### Pain Score

- 25% pain intensity
- 20% frequency
- 20% solution scarcity
- 15% buyer clarity
- 10% workaround evidence
- 10% reachability

### Opportunity Score

```text
Opportunity Score =
40% Pain Score
30% Trend Score
20% Solution Gap
10% Distribution Advantage
```

Pain should be weighted highest: a trend without pain mostly produces content; pain plus timing creates business.

## Google/Workspace operating layer

If the system needs Sheets, Docs, Drive, or scheduled reporting, prefer OAuth/API access over relying on Chrome login state.

Recommended operating layer:

```text
Dedicated Google account
        ↓
OAuth / Google Cloud credentials
        ↓
Hermes Google Workspace token
        ↓
Drive folder + Sheets database + Docs reports
        ↓
Scheduled engine runs
```

Use browser login only for tasks that genuinely require visual/manual web setup. For durable operation, set up API credentials and tokens.

Suggested Google assets:

- Drive folder: `Helixar Demand Intelligence`
- Sheet tabs: `signals`, `trend_cards`, `opportunity_cards`, `demand_bets`, `runs`
- Docs: daily Sherlock brief, Moriarty opportunity briefs, weekly demand bet report

## Pitfalls

- Do not merge the two agents into one “idea generator.” Trend detection and pain-gap validation are different jobs.
- Do not trust one-source trends.
- Do not treat launch volume as demand by itself; it is supply-side movement only.
- Do not create opportunities from complaints alone; require workaround or switching behavior.
- Do not depend on gated platforms unless API/token constraints are explicit.
- If live sources produce no demand bet, do not fabricate one. Report that pain evidence was insufficient and collect more pain signals.
- Do not store credentials in docs or examples. Prefer environment variables or established credential stores.

## Verification checklist

### Fixture-only MVP

- [ ] Unit tests cover hard-filter rejections and positive trend+pain overlap.
- [ ] The complete approved fixture oracle passes with deterministic ordering/hashes.
- [ ] Approval and replay idempotency produce no duplicate effects.
- [ ] Every displayed score/reason resolves to permitted evidence or counterevidence.
- [ ] UI unit/build tests and one real browser flow pass.
- [ ] A screenshot is captured outside the knowledge vault and linked from the receipt.
- [ ] Application external reads/writes are both zero.
- [ ] Secret/PII scan is zero and generated artifacts are ignored before commit.
- [ ] Output serializes cleanly to JSON.
- [ ] Docs explain fixture mode, score limitations, and source/API gates.
- [ ] No fake data is presented as live evidence.

### Additional live/shadow readiness

- [ ] Live source access is explicitly authorized and source terms/retention are reviewed.
- [ ] A live smoke run collects real signals and reports skipped/gated sources.
- [ ] No-demand-bet output is accepted when hard filters reject insufficient pain evidence.
- [ ] Fixture acceptance is not described as predictive accuracy or production readiness.
