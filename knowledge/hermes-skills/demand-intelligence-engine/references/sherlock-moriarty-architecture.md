# Sherlock + Moriarty Architecture Notes

## Naming and positioning

- **Demand Intelligence Engine** = overall system.
- **Sherlock** = Trend Radar. Detects emerging market movement before it becomes obvious.
- **Moriarty** = Arbitrage / Market Gap Radar. Finds underserved pain where market movement creates friction.

Core framing:

> Trend Radar finds where the market is moving. Arbitrage Radar finds where that movement creates unsolved pain. The connection between them produces validated demand bets.

Sharper Helixar phrasing:

> Sherlock finds where the market is moving. Moriarty finds where that movement creates unsolved pain. Together they produce validated demand bets.

## Thesis

The system is not "agents that browse the internet." It produces commercially useful demand intelligence.

Valid outputs include:

- client briefs
- content bets
- market wedges
- open-source templates/repos
- outbound lists
- product experiments
- founder conversations
- lead magnets

## Radars

Think in signal categories, not websites.

Trend-side radars:

1. Tech News Radar — mainstream narrative confirmation; usually late.
2. Startup Launch Radar — Product Hunt, YC Launches, BetaList, Indie Hackers; supply-side movement.
3. Founder / Investor X Radar — curated high-signal accounts; fastest narrative velocity but noisy.
4. Hacker News Radar — technical debate/building/complaints.
5. Developer Adoption Radar — GitHub, npm/PyPI, stars, forks, issues, docs updates.
6. Search Demand Radar — Trends, Ahrefs/Semrush/autocomplete/PAA; often lagging but validates broader demand.
7. Funding / Company Formation Radar — Crunchbase/PitchBook/etc.; category formation, not necessarily customer demand.
8. Hiring Radar — job postings reveal budget/capability demand.
9. Community Pain Radar — Reddit, forums, Discord/Slack where permitted, Stack Exchange.
10. Review / Alternative Radar — G2, Capterra, Trustpilot, app/extension reviews, alternatives threads.

MVP should start with:

- HN
- Product Hunt
- GitHub
- curated X if available
- tech/news feeds
- Reddit
- HN comments / Ask HN
- Stack Exchange
- reviews/search alternatives where accessible

## Sherlock output

Sherlock answers:

- What is moving?
- Who is adopting it?
- Why now?
- How strong is the evidence?
- Is it early enough to exploit?
- Where should Moriarty search for pain?

Example trend card fields:

```json
{
  "trend_name": "AI agents for browser-based workflows",
  "movement": "Operators are using browser agents to automate SaaS tasks without API access.",
  "why_now": "LLM tool-use, browser automation, and workflow fatigue are converging.",
  "source_evidence": [
    {"source": "HN", "type": "discussion", "signal": "Repeated comments about automating repetitive SaaS workflows"},
    {"source": "GitHub", "type": "developer adoption", "signal": "New browser-agent repos gaining stars"},
    {"source": "Product Hunt", "type": "startup launches", "signal": "Multiple launches around AI task automation"}
  ],
  "adoption_stage": "early_acceleration",
  "affected_personas": ["founders", "operators", "agencies", "RevOps teams"],
  "related_industries": ["SaaS", "sales", "marketing ops", "customer support"],
  "commercial_relevance": "Can become content, open-source templates, consulting wedge, or product experiment.",
  "confidence_score": 76,
  "recommended_next_step": "Send to Moriarty for pain matching."
}
```

## Moriarty output

Moriarty detects pain gaps, not startup ideas. Pain gap types:

- geographic gap
- vertical gap
- regulatory gap
- pricing gap
- workflow gap
- integration gap
- trust gap
- language/culture gap
- distribution gap

Example opportunity fields:

```json
{
  "opportunity_name": "Stripe-like payment abstraction for Indian SaaS founders",
  "pain_statement": "Indian founders struggle to accept international SaaS payments with Stripe-like ease.",
  "affected_users": ["Indian SaaS founders", "freelancers", "agencies", "digital product sellers"],
  "existing_reference_solution": "Stripe",
  "market_gap": "India access is limited/invite-based, and compliance/onboarding creates friction.",
  "evidence": ["forum complaints", "searches for Stripe alternatives", "foreign incorporation workarounds"],
  "solution_scarcity": "medium",
  "pain_intensity": "high",
  "willingness_to_pay": "medium-high",
  "trend_link": "Global SaaS exports, creator monetization, embedded payments, AI micro-SaaS growth",
  "possible_wedge": "Comparison content + integration guide + lightweight payment orchestration toolkit",
  "first_action": "Publish 'Stripe for Indian SaaS founders: practical alternatives and compliance map'",
  "opportunity_score": 82
}
```

## Bidirectional loop

Direction 1 — Trend → Pain:

```text
Sherlock finds a trend.
Moriarty checks whether real users have unresolved pain around it.
```

Direction 2 — Pain → Trend:

```text
Moriarty finds repeated pain.
Sherlock checks whether a broader trend makes now the right time.
```

Only care about overlap. Some pains are real but not timely. Some trends are hot but not painful.

## Implementation notes from session

A working Python package was built under an existing Ultron/OpenClaw workspace with:

```text
demand_intelligence/
  models.py
  scoring.py
  sherlock.py
  moriarty.py
  sources.py
  engine.py
  cli.py
  __main__.py

tests/test_demand_intelligence.py
examples/demand_intelligence_signals.json
DEMAND_INTELLIGENCE.md
```

Useful design choices:

- Keep `Signal`, `TrendThesisCard`, `ArbitrageOpportunityCard`, and `EngineResult` as serializable dataclasses.
- Build deterministic fixture tests before live-source integration.
- CLI should support both `--signals-file` and live query mode.
- Live sources should report `skipped_sources` for blocked/gated APIs instead of hiding failures.
- Use `python3 -m unittest discover -s tests -v` for stdlib unittest verification.

Observed live-source behavior in the session:

- HN, GitHub, Stack Exchange, RSS, and Serper-backed search can produce useful smoke-test coverage.
- Reddit may return HTTP 403 from non-browser clients.
- Product Hunt GraphQL requires `PRODUCT_HUNT_TOKEN`.

Do not persist those as permanent tool limitations; treat them as setup/gating conditions and report them per run.
