---
name: demand-intelligence-engine
description: Build demand-intelligence systems that connect emerging market movement to underserved pain and commercial demand bets.
version: 1.1.0
author: Hermes Agent
license: MIT
platforms: [linux, macos]
metadata:
  hermes:
    tags: [research, market-intelligence, agents, trend-detection, arbitrage, demand-generation]
    related_skills: [test-driven-development, blogwatcher, github-repo-management]
---

# Demand Intelligence Engine

## When to use

Use this skill when the user asks to build, refine, or operate agents that detect market trends, market gaps, pain signals, commercial opportunities, content wedges, open-source bets, or client-ready market briefs.

Also use it when the user asks to deeply study an operator, founder, company, or competitor's public corpus (site, blogs, social posts, newsletters, jobs, podcasts) to infer their growth machine, agent architecture, content strategy, or operating model. In that case, follow `references/operator-architecture-teardown.md` and return an actionable Helixar playbook, not a generic summary. When the teardown must become a connected Dystopia research graph, one build brief per agent, agent-specific source banks, and copy-paste prompts for parallel coding agents, also follow `references/connected-competitor-agent-build-program.md`.

Also use it when Vedant asks how larger companies buy marketing infrastructure, what enterprise/mid-market marketing teams need, how to sell a Helixar-style "company brain" or marketing operating layer, or how to map the agentic marketing / martech competitive landscape. In that case, use `references/enterprise-marketing-operating-layer.md` and produce ICP, buying-committee, wedge-offer, competitor, and outreach recommendations — not broad market commentary.

Also use it when Vedant asks for sellable account lists, ICP companies, buyer/contact mapping, or outbound targets for Helixar. In that case, use `references/target-account-list-building.md` and produce an actionable CSV-backed account list with prerequisite signals, wedge offers, buyer roles, LinkedIn/company/search URLs, and only verified public contact data. Never guess emails.

This is not generic web browsing. The output must be **commercially useful demand intelligence**: a demand bet, client insight, campaign wedge, product experiment, lead list, public artifact, market brief, competitor/operator operating model, or evidence-backed personal-brand content portfolio.

When market intelligence feeds a founder or operator's personal brand, do not reduce the system to one ICP or one generated post. Follow `references/personal-brand-distribution-systems.md`: separate profile identity, brand pillars, TOFU/MOFU/BOFU jobs, optional ICP, explicit voice/story/proof sources, reference-to-candidate variation, human champion selection, owner-authorized analytics, and deterministic next actions. Keep platform access and public evidence boundaries explicit.

When the user asks where data comes from, how external sources create value, whether sources such as Product Hunt/Hacker News/Reddit/GitHub are actually connected, or how to audit a platform's “new algorithm,” also follow `references/external-source-to-value-architecture.md`. Separate platform truth, market movement, pain/workarounds, owner proof, and account-local outcomes. Report each source as configured, attempted, retained, skipped, owner-connected, or not connected; never imply that a registry entry or public-web search is a dedicated adapter.

## Core frame

```text
Raw internet signals
        ↓
Trend Radar / Sherlock
"What is starting to move?"
        ↓
Arbitrage Radar / Moriarty
"Where is this movement creating painful unmet demand?"
        ↓
Demand Bet
"What should we build, write, open-source, sell, or test?"
```

For Helixar specifically:

- **Sherlock** = Trend Radar. Detects emerging market movement before it becomes obvious.
- **Moriarty** = Arbitrage / Market Gap Radar. Finds underserved pain created by that movement.
- The system only produces opportunities when both overlap.

Sharp framing:

> Sherlock finds where the market is moving. Moriarty finds where that movement creates unsolved pain. Together they produce validated demand bets.

## Non-negotiable output standard

Do **not** return "interesting ideas." Return structured cards with evidence and next commercial action.

A valid result satisfies at least one:

1. **Client-value layer** — can become a deliverable, insight, campaign, product strategy, lead list, or market brief for clients.
2. **Helixar-growth layer** — can create content, open-source assets, public experiments, founder conversations, or inbound leads.

## MVP source strategy

Do not build all radars first. Start with the smallest useful source set.

Trend sources:

1. Hacker News
2. Product Hunt
3. GitHub
4. Curated X accounts, if available
5. Tech/news feeds

Pain sources:

1. Reddit
2. HN comments / Ask HN
3. Stack Exchange
4. G2/Capterra reviews, if accessible
5. Search/alternatives queries

Treat gated APIs as optional integrations. The engine must report skipped sources honestly instead of faking coverage.

## Shared signal schema

Normalize all source data into a shared `signals` shape before generating cards:

```text
signals
- id
- source
- source_type
- url
- timestamp
- raw_text
- author/entity
- engagement
- detected_topic
- detected_problem
- detected_persona
- detected_geo
- detected_industry
- signal_type: trend | pain | launch | complaint | workaround | hiring | funding | review
- confidence
```

## Sherlock hard filters

Reject a trend if any of these are true:

- Only one source mentions it.
- No builder/user behavior exists.
- It is just a funding announcement.
- It has no identifiable user segment.
- It cannot lead to content, product, open-source, outreach, or client work.
- It is already mainstream and saturated.

Sherlock should output a **Trend Thesis Card**, not a link list.

Minimum fields:

```json
{
  "trend_name": "AI agents for browser-based workflows",
  "movement": "Operators are using browser agents to automate SaaS tasks without API access.",
  "why_now": "LLM tool-use, browser automation, and workflow fatigue are converging.",
  "source_evidence": [],
  "adoption_stage": "early_acceleration",
  "affected_personas": ["founders", "operators", "agencies"],
  "related_industries": ["SaaS", "sales", "marketing ops"],
  "commercial_relevance": "Can become content, templates, consulting wedge, or product experiment.",
  "confidence_score": 76,
  "recommended_next_step": "Send to Moriarty for pain matching."
}
```

## Moriarty hard filters

Reject an opportunity if any of these are true:

- Pain is only theoretical.
- Posts are mostly vendors marketing themselves.
- Users are not trying workarounds.
- There are already many good solutions.
- Buyer is unclear.
- Users cannot be reached.
- Testing requires massive infrastructure before any demand validation.

A valid arbitrage opportunity needs five things:

1. Repeated pain
2. Clear user segment
3. Existing workaround
4. Few satisfying solutions
5. Trend tailwind from Sherlock

Moriarty should output an **Arbitrage Opportunity Card**.

Minimum fields:

```json
{
  "opportunity_name": "AI reporting agent for Indian performance marketing agencies",
  "pain_statement": "Agencies manually create client reports from WhatsApp, Sheets, Meta Ads, and payment data.",
  "affected_users": ["Indian marketing agencies", "growth operators"],
  "existing_reference_solution": "Generic reporting/automation SaaS",
  "market_gap": "Workflow/geographic gap: existing tools do not fit local agency workflows.",
  "evidence": [],
  "solution_scarcity": "medium",
  "pain_intensity": "high",
  "willingness_to_pay": "medium-high",
  "trend_link": "AI browser agents for business workflows",
  "possible_wedge": "Comparison content + open-source workflow + outbound to agencies",
  "first_action": "Publish practical brief and collect 20 pain confirmations.",
  "opportunity_score": 82
}
```

## Scoring

Use separate scores and preserve the weighting unless the user changes the strategy.

Trend Score:

```text
25% velocity
20% source diversity
20% adoption proof
15% novelty
10% commercial relevance
10% credibility
```

Pain Score:

```text
25% pain intensity
20% frequency
20% solution scarcity
15% buyer clarity
10% workaround evidence
10% reachability
```

Opportunity Score:

```text
40% Pain Score
30% Trend Score
20% Solution Gap
10% Distribution Advantage
```

Pain gets the highest weight: a trend without pain produces content; pain with timing creates business.

## Implementation workflow

1. Use TDD for production code. Write failing tests for hard filters, schema output, scoring, and end-to-end trend→pain→demand-bet flow.
2. Build a deterministic fixture first. It should prove Sherlock creates a trend card and Moriarty creates an opportunity card from known signals.
3. Implement source radars as pluggable collectors that return normalized signals.
4. Keep gated/paid APIs optional. Report skipped sources in output.
5. Add a CLI that supports both live queries and `--signals-file` fixture runs.
6. Verify with both unit tests and one live smoke run.
7. Document run commands, sources, skipped-source behavior, and output fields.

## Pitfalls

- Do not overbuild all ten radars before the cards work.
- Do not let Sherlock output generic trends like "AI agents are trending."
- Do not let Moriarty output startup ideas without pain/workaround evidence.
- Do not fabricate source coverage when APIs are blocked, gated, or missing credentials.
- Do not confuse source architecture with live ingestion. A configured source, attempted search, retained packet, dedicated adapter, and owner-connected source are different states; report the actual access method and skipped-source receipt.
- When auditing a platform algorithm, inspect first-party category pagination and the latest linked paper version, then classify current production, historical mechanism, and infrastructure-only sources. Search-result articles alone are not a corpus.
- If deeper research corrects a completed run, append a post-run correction linked to the canonical map; do not silently rewrite historical packet counts.
- Do not make live-source flakiness the only test path; fixture tests are mandatory.
- Do not collapse Sherlock and Moriarty into one vague research agent. They are separate roles with separate hard filters.
- For target-account/contact work, do not output guessed emails or weak public-search matches as verified contacts. Use `not found / not verified`, include LinkedIn/search URLs, and mark ambiguous accounts or contacts for manual verification.

## References

- `references/sherlock-moriarty-architecture.md` — Helixar-specific architecture, naming, schemas, source radars, and build notes from the original session.
- `references/competitor-agent-os-teardowns.md` — workflow for reverse-engineering AI-agent operators/competitors (e.g. Single Grain/Eric Siu) into a 1:1 Helixar agent OS map, then improving it with demand intelligence, guardrails, scorecards, and low-cost Claude/Codex execution.
- `references/connected-competitor-agent-build-program.md` — expanded workflow for turning a public operator teardown into a connected Dystopia control center, evidence ledger, sitemap snapshot, per-agent data banks/build briefs, one copy-paste coding prompt per agent, safe four-worker sequencing, and automated integrity checks.
- `references/enterprise-marketing-operating-layer.md` — July 2026 research bank and playbook for Helixar's enterprise/mid-market marketing operating layer thesis: buyer needs, buying committee, competitor landscape, ICP, wedge offers, and diagnostic outreach.
- `references/target-account-list-building.md` — workflow for producing CSV-backed Helixar target-account and contact-enrichment lists: ICP scoring, prerequisites, wedge mapping, LinkedIn/search URLs, and verified-public-data rules.
- `references/external-source-to-value-architecture.md` — source-family roles, operational connection states, normalized signals/evidence packets, source-to-value conversion, platform-algorithm corpus audits, source-specific quality gates, and correction-safe run receipts.
