# Target-account list building for Helixar enterprise marketing infrastructure

Use this reference when Vedant asks for sellable accounts, ICP lists, buyer mapping, or outbound-ready lead research for Helixar's marketing operating layer / company-brain / GEO / agentic marketing infrastructure offers.

## Output standard

Produce a working artifact, not only prose:

- CSV path in `/Users/vedantswami/` when operating locally.
- 100+ accounts when requested, ranked and scored.
- Separate contacts CSV if contact enrichment is attempted.
- Do not fabricate emails. If no public/verified email is found, write `not found / not verified`.
- Include direct LinkedIn/company/profile/search URLs where available so Vedant can act immediately.

## Account CSV columns

Recommended columns:

```csv
priority_rank,priority_score,fit_status,company,website,company_linkedin,careers_url,segment,approx_size,hq,founded,funding_signal,what,prerequisite_signals,likely_pain,wedge_offer,buyer_titles,linkedin_people_search,public_email,primary_contact_name,primary_contact_title,primary_contact_buyer_type,primary_contact_linkedin,primary_contact_email_status,source
```

## Fit scoring logic

Prioritize companies that match Helixar's current reachable ICP:

- 50-1000 employees, especially 51-500.
- B2B SaaS, devtools, data/analytics, cybersecurity, fintech, vertical SaaS, GTM/martech/salestech.
- Funding/scale signal: Series A-D, recent raise, valuation, active careers page.
- Has a public content/web/social footprint and likely CRM/analytics/content workflows.
- Has channel/category complexity where marketing intelligence, GEO, attribution, or campaign ops can create leverage.

Deprioritize:

- Pure consumer/ecommerce/marketplace brands unless the user explicitly wants them.
- Very early 1-10 employee companies unless recent funding makes founder-led buying likely.
- Huge 1000+ employee enterprises unless the ask is explicitly enterprise-only.
- Weak-fit records must be marked `weak-fit` instead of silently mixed into the top list.

## Segmentation to use

Map each company into one of:

- `security / compliance / identity`
- `devtools / cloud / infrastructure`
- `data / analytics`
- `GTM / martech / salestech`
- `fintech / finance ops`
- `healthtech / vertical SaaS`
- `HR / workforce SaaS`
- `B2B SaaS / vertical SaaS`

## Wedge mapping

- Security/compliance/identity → AI-search/category authority + buyer-committee content OS for trust/compliance narratives.
- Devtools/cloud/infrastructure → developer-category authority + GEO visibility + technical narrative intelligence.
- Data/analytics → marketing ROI control tower + content/GEO engine around category education.
- GTM/martech/salestech → campaign control tower + attribution/competitive intelligence layer.
- Fintech/healthtech → governed marketing intelligence + trust/compliance content engine.
- General B2B SaaS → 30-day marketing operating layer pilot + weekly decision memo.

## Contact enrichment rules

Allowed:

- Public LinkedIn profile URLs from web search results.
- Company LinkedIn pages.
- LinkedIn people-search URLs with buyer keywords.
- Public/professional emails only if verifiably shown by a public source or user-provided enrichment tool.

Do not:

- Guess email formats.
- Invent contacts.
- Keep low-confidence contacts where the search result company/title does not clearly match.
- Treat generic names like `Pilot`, `Front`, `Coda`, `Courier`, `Hex`, `Clay`, or `Graphite` as verified without explicit company evidence.

Best contact roles:

- Primary: CMO, VP Marketing, Head of Marketing, Head of Growth, Demand Gen, Marketing Ops, Product Marketing.
- Secondary/economic buyer: CEO/founder for <200 employee companies; CRO/VP Sales if GTM/revenue wedge.
- Technical approver: RevOps, Marketing Ops, CTO/security/data leader.

## Practical workflow

1. Gather candidate companies from startup/funding/directories and web search.
2. Parse into a structured table; dedupe by company + domain.
3. Score by size, segment, funding/scale, public footprint, and Helixar wedge fit.
4. Add company LinkedIn and careers URLs where available.
5. Generate a LinkedIn people-search URL for every account using buyer-title keywords.
6. Enrich the top 25-50 accounts with public LinkedIn profiles.
7. Filter contact rows aggressively for company/title match.
8. Merge the best contact back into the account CSV.
9. Return file paths, counts, top segments, and a short priority outreach plan.

## Verification note

Public search snippets can be stale or ambiguous. Mark contact verification as `public search result matched company + title; verify once before sending at scale`. Do not promise that every contact is current unless manually checked on LinkedIn or a contact database.
