# Helixar Sherlock + Moriarty Build Notes

Session-specific reference for the first Helixar Demand Intelligence Engine implementation.

## Naming and product frame

- **Sherlock** = Trend Radar agent.
- **Moriarty** = Arbitrage / Market Gap Radar agent.
- Together they form a **Demand Intelligence Engine**.

Core framing:

> Sherlock finds where the market is moving. Moriarty finds where that movement creates unsolved pain. Together they produce validated demand bets.

Sharper line:

> Trend Radar tells us where the wind is blowing. Arbitrage Radar tells us where people are still stuck. The opportunity is where wind meets friction.

## MVP package shape used

```text
demand_intelligence/
  __init__.py
  __main__.py
  models.py      # Signal, TrendThesisCard, ArbitrageOpportunityCard, EngineResult
  scoring.py     # trend, pain, solution gap, distribution, opportunity scores
  sherlock.py    # Trend Radar agent
  moriarty.py    # Arbitrage / Market Gap Radar agent
  sources.py     # live source radars and normalization
  engine.py      # Sherlock → Moriarty → DemandBet orchestration
  cli.py         # terminal interface

tests/test_demand_intelligence.py
examples/demand_intelligence_signals.json
DEMAND_INTELLIGENCE.md
```

## Tests that caught real issues

Follow TDD. Useful tests:

- Sherlock rejects single-source noise.
- Sherlock emits one Trend Thesis Card from diverse behavioral sources.
- Moriarty rejects theoretical pain without workaround evidence.
- Moriarty emits an opportunity when trend + repeated pain + workaround overlap.
- Engine reads both object-wrapped and plain-list signal JSON files.
- Result serializes cleanly to JSON.

A real bug caught by tests: file ingestion initially assumed `payload.get(...)` and failed when the signals file was a plain JSON list. Fix: branch on `isinstance(payload, list)` before accessing `.get`.

## Source radars used in MVP

Live MVP sources:

- Hacker News via Algolia search for practical query search.
- GitHub repository search API.
- Tech/news RSS feeds.
- Stack Exchange advanced search.
- Reddit search when accessible/permitted.
- Product Hunt GraphQL only if `PRODUCT_HUNT_TOKEN` is set.
- Serper/Google pain queries only if `SERPER_API_KEY` is available.

Important behavior: live runs may produce a valid Sherlock trend but no Moriarty opportunity. Do not weaken the hard filters just to force an output. Report that pain evidence was insufficient.

## Google/Chrome account lesson

For setting up Drive/Sheets/Docs reporting, do not rely on the automation browser being logged into Google. Google may reject embedded/automation sign-in as insecure. Durable operation should use:

```text
Dedicated Google account
        ↓
Google Cloud OAuth Desktop client
        ↓
Hermes Google Workspace token
        ↓
API access to Drive, Sheets, Docs
```

Browser login can still be useful for manual web setup, but recurring agents should use OAuth/API credentials.

Helixar dedicated account captured in user memory: `hlx1vessel@gmail.com`.

## Suggested operating assets

Drive folder:

- `Helixar Demand Intelligence`

Sheet tabs:

- `signals`
- `trend_cards`
- `opportunity_cards`
- `demand_bets`
- `runs`

Docs:

- Daily Sherlock brief.
- Moriarty opportunity brief.
- Weekly demand bets report.

## Scoring defaults from the session

Trend Score:

- 25% velocity
- 20% source diversity
- 20% adoption proof
- 15% novelty
- 10% commercial relevance
- 10% credibility

Pain Score:

- 25% pain intensity
- 20% frequency
- 20% solution scarcity
- 15% buyer clarity
- 10% workaround evidence
- 10% reachability

Opportunity Score:

- 40% Pain Score
- 30% Trend Score
- 20% Solution Gap
- 10% Distribution Advantage

## Implementation pitfalls

- Do not blend Sherlock and Moriarty into one agent.
- Do not let social/link volume override hard filters.
- Do not turn one live smoke test into a fabricated opportunity.
- Do not store credentials in docs, examples, or skill references.
- Keep live source failures as `skipped_sources` in the result rather than crashing the run.
- Provide deterministic fixture mode because live source availability changes.
