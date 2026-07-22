# Operator Architecture Teardown Pattern

Use this reference when the user asks to study a specific operator/company/founder deeply (blogs, site, social posts, newsletters, jobs, product pages) and convert it into an actionable operating model for Helixar.

## Goal

Do not return a generic biography or link summary. Build a mental model of the operator's growth machine:

```text
Public positioning
  ↓
Site/content architecture
  ↓
Product/service portfolio
  ↓
Internal operating system / agent architecture
  ↓
Distribution loops
  ↓
Proof/case-study loops
  ↓
What Helixar should copy, avoid, and adapt
```

## Research steps

1. **Map the owned-site corpus**
   - Check robots.txt and sitemap index.
   - Count unique URLs by sitemap/type.
   - If WordPress REST is open, pull posts, pages, categories, custom post types, titles, metadata, word counts, and recent URLs.
   - Cluster categories and URL patterns: blog, services, locations, case studies, tools, pSEO pages, glossary, comparison pages.

2. **Extract strategic pages**
   - Homepage positioning.
   - Product pages.
   - Service pages.
   - Case studies.
   - Hiring pages/job posts — these often reveal internal architecture, KPIs, and operating philosophy.
   - Free tools or calculators — these reveal lead-capture strategy.

3. **Extract founder/operator narrative**
   - Public X/LinkedIn articles, newsletter posts, podcast descriptions/transcripts, YouTube descriptions.
   - Prefer direct sources; use search-visible excerpts when authenticated APIs are unavailable.
   - Separate verified facts from self-reported claims.

4. **Reconstruct architecture**
   - Named agents/systems and their responsibilities.
   - Shared memory/brain layer.
   - Orchestration layer.
   - Scheduled jobs/crons.
   - Human approval surfaces.
   - Feedback loops and learning mechanisms.
   - Risk controls / permissions / blast-radius limits.

5. **Synthesize into a Helixar playbook**
   - What to steal.
   - What not to copy.
   - Which content clusters to build.
   - Which agents/workflows map to Helixar architecture.
   - First 30/60/90 day implementation moves.

## Output format

Lead with the outcome, then structure the teardown:

1. What was verified
2. Core mental model
3. Site/content architecture
4. Product/service architecture
5. Operator/agent architecture
6. Operating principles
7. Numbers and claims (clearly mark as self-reported if needed)
8. What Helixar should copy
9. What Helixar should avoid
10. Direct Helixar playbook

## Pitfalls

- Do not claim to have read “everything” if you sampled or used public search excerpts; say what was actually verified.
- Do not preserve session-specific errors like missing local tools as durable conclusions.
- Do not over-index on the operator's vocabulary; translate into Helixar's architecture and naming.
- Do not stop at content summary. The value is the operating model and commercial action.
- Be careful with public social excerpts: X/LinkedIn search results often contain partial article text. Treat them as signals unless direct extraction succeeds.
