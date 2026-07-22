# Competitor Agent-OS Teardowns

Use this reference when the user asks to study an operator/company that is publicly building AI-agent infrastructure and turn it into a Helixar-style agent architecture.

## Trigger pattern

User asks to “read everything,” “make a mental model,” “copy the brain/infrastructure,” “map their agents/jobs/data sources,” or “make ours better.”

## Workflow

1. **Map the public footprint**
   - Company domains and product subdomains.
   - Sitemap counts and content types where available.
   - Blog/category/service/case-study structure.
   - Product pages, job posts, newsletters, podcasts, X/LinkedIn articles.

2. **Identify the operating system, not just the content**
   - Shared brain / memory layer.
   - Named agents and functional lanes.
   - Data sources feeding the brain.
   - Scheduled jobs / cron loops.
   - Human approval surfaces.
   - Guardrails and cost-control patterns.
   - Proof loop: how internal dogfooding becomes public content and case studies.

3. **Extract content wedges that are working**
   - Category-definition pages.
   - “Best tools/agencies/platforms” pages.
   - Service x city / service x industry pSEO pages.
   - Founder proof posts with numbers.
   - Case studies tied to new category claims.
   - Newsletter/webinar topics used to create demand before search volume exists.

4. **Map 1:1 before improving**
   - Create a table: competitor agent → Helixar equivalent → mission → inputs → jobs → outputs → approval gates → success metric.
   - Preserve the underlying job-to-be-done, not their public name.

5. **Then make Helixar superior**
   - Add Sherlock/Moriarty demand validation before content or outreach.
   - Add source confidence, claim ledger, contradiction detection, and approval/rejection memory.
   - Add agent scorecards: useful outputs, approval rate, rejection reasons, revenue influence, cost, quality/risk incidents.
   - Use cheap deterministic collectors before LLM reasoning to reduce token burn.
   - Route expensive work to subscription-based Claude/Codex/agent CLIs when the user has them, rather than API-heavy always-on agents.

## Single Grain / Eric Siu teardown pattern captured

Public model observed:

```text
Media + SEO + Single Brain + named agents + crons + Telegram/Slack approval UX + case studies
```

Agent/brain elements to copy structurally:

- **Single Brain / World Brain**: shared company memory; data ingested from Slack, CRM, call transcripts, GA/GSC, deliverables, meetings, finance, content performance.
- **Alfred**: CEO/chief-of-staff/orchestrator.
- **Arrow**: sales, lead scoring, outbound, deal revival, meeting prep.
- **Oracle**: SEO, keyword research, content gaps, ranking reports, analytics.
- **Flash**: social/content repurposing, distribution, performance tracking.
- **Cyborg**: recruiting/sourcing/screening.
- **AutoResearch**: continuous pattern mining.
- **AutoGrowth**: A/B tests and feedback loops.

Helixar superior mapping:

- **Ultron**: command orchestrator and approval packet owner.
- **Sherlock**: trend radar.
- **Moriarty**: pain/arbitrage radar.
- **Oracle**: SEO/AEO/GEO agent.
- **Forge**: content production.
- **Echo**: distribution/repurposing.
- **Arrow**: sales/pipeline.
- **Midas**: ROI/revenue-per-employee/cost control.
- **Cyborg**: AI-native hiring.
- **Sentinel**: QA, claims, risk, guardrails.
- **Prometheus**: experimentation.
- **Atlas**: competitor/category map.
- **Cassandra**: drift/failure prediction.
- **Janus**: attribution/journey mapping.

Low-cost execution principle:

```text
Scripts collect → Hermes routes/memorizes/schedules → Claude/Codex subscriptions handle deep work → human approves → memory learns
```

Do not let the output stop at a conceptual summary. Save a durable architecture artifact in the user’s chosen workspace/vault when appropriate.
