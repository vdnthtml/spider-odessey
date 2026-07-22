# External Source-to-Value Architecture

Use this reference when a demand, market-radar, or personal-brand system needs to explain where its evidence comes from, what each source contributes, and which sources are actually connected versus merely configured.

## Governing separation

Never flatten these evidence classes into one score:

1. **Platform truth** — first-party production, policy, enforcement, or creator guidance.
2. **Market movement** — launches, releases, repositories, research, hiring, changelogs, and category narratives.
3. **Pain and workaround evidence** — repeated complaints, failed solutions, alternatives, support questions, and user workarounds.
4. **Owner proof** — the operator's interviews, decisions, repositories, artifacts, tests, and approved private evidence.
5. **Outcome evidence** — owner-authorized analytics, comments, conversions, and downstream movement.

A launch upvote is not demand. A repository star is not production adoption. A complaint is not a universal market. A benchmark correlation is not a platform rule. A public post reaction is not owner analytics.

## Source families and roles

| Source family | Primary role | Useful signals | Main boundary |
|---|---|---|---|
| Platform engineering/news/help/policy | Platform truth | live systems, objectives, recommendation limits, creator practices | guidance is not automatically a ranking factor; weights remain private |
| Research papers | Mechanism context | architecture, experiments, limitations, production status | verify version, withdrawal, population, and whether deployment is explicit |
| GitHub releases/issues/repos | Movement + proof + pain | releases, bugs, workarounds, adoption clues, contribution targets | popularity is volatile attention, not validated demand |
| Product Hunt | Early movement | launches, positioning, category language, launch questions | launch-day and maker-promotion bias |
| Hacker News / Ask HN / Show HN | Movement + skepticism + pain | technical objections, adoption friction, builder language | startup/technical audience bias |
| Reddit | Pain + language | repeated complaints, workarounds, switching reasons, emotional language | community specificity, anonymity, spam/astroturf risk |
| Stack Exchange | Precise technical pain | recurring implementation failures and accepted solutions | narrow problem population |
| G2/Capterra/reviews | Buyer pain | missing features, comparison criteria, switching reasons | review-selection and solicitation bias |
| Company changelogs/docs/blogs | Primary movement | releases, deprecations, incidents, positioning | company-authored framing; verify user response separately |
| Jobs/career pages | Demand prior | repeated roles, capabilities, operating needs | listings may be stale, duplicated, or never filled |
| RSS/newsletters/podcasts | Discovery | expert framing, source leads, narratives | follow secondary claims to primary evidence |
| Search trends | Timing prior | relative topic movement and query language | relative attention is not buyer intent or market size |
| Owner analytics/comments | Account-local outcome | delivery, resonance, questions, requests, qualified movement | owner authorization, date range, and content identity required |
| Operator memory/artifacts | Source ownership | incidents, beliefs, decisions, proof, privacy boundaries | private by default; never invent first-person evidence |

## Operational status ledger

A source registry is architecture, not proof that collection succeeded. Report source status using explicit states:

```text
CONFIGURED       // in the source universe or job contract
ATTEMPTED        // collector/search ran
RETAINED         // at least one packet passed evidence gates
SKIPPED          // unavailable, blocked, stale, duplicate, or too weak
OWNER_CONNECTED  // authorized private source is live
NOT_CONNECTED    // no owner authorization or adapter
```

For every run report:

```text
source_domain
configured
attempted
retained_packet_count
skip_reason
access_method
adapter_type: dedicated_api | public_web | owner_export | manual
last_success_at
```

Never describe a planned source, a JSON registry entry, or a generic web-search capability as a dedicated adapter. State the actual access path.

## Normalized signal

```yaml
signal_id:
source_name:
source_type:
source_url:
published_or_observed_at:
captured_at:
raw_evidence:
entity:
topic:
problem:
persona:
industry:
signal_type: trend | pain | launch | complaint | workaround | hiring | research | policy
public_engagement:
evidence_tier:
confidence:
population:
causal_status:
access_boundary:
limitations:
```

## Evidence packet

Promote a signal only when it can become an inspectable packet:

```yaml
source_url:
source_type:
published_or_observed_at:
exact_evidence:
problem_or_shift:
who_it_matters_to:
why_now:
operator_connection: confirmed | requires_interview | none
possible_claim:
claim_boundary:
proof_lead:
candidate_archetypes:
hook_tensions:
confidence:
expiry_or_recheck_at:
```

## Source-to-value pipeline

```text
capture permitted signal
→ normalize URL/date/population
→ deduplicate syndication
→ separate fact / observation / hypothesis
→ create evidence packet
→ attach owner source or mark it missing
→ choose product/content/career/client job
→ generate distinct candidate mechanisms
→ human judgment and approval
→ preserve published or shipped artifact
→ join owner-authorized outcomes
→ update a local decision without promoting correlation to platform fact
```

## Platform-algorithm corpus audit

When researching a platform's “new algorithm”:

1. Search the current first-party engineering/news/help/creator/policy surfaces.
2. Audit the platform's category/tag index and pagination, not search results alone.
3. Follow cited papers and inspect the latest version date, production-status language, online versus offline tests, and withdrawal status.
4. Classify each source as current decision-grade, historical mechanism context, or infrastructure-only.
5. Build a misinformation ledger for high-ranking secondary articles that overstate deployment, weights, or causality.
6. Compare creator guidance separately from production behavior.
7. Compare public studies by population, period, sample, exclusions, method, and applicability.
8. Preserve contradictions as experiments; do not force consensus.
9. If later research corrects a completed run, append a post-run correction and link the canonical map. Do not silently rewrite historical packet counts.

## Source-specific quality gates

- **Product Hunt:** retain the product and primary site even if reception data is unavailable; do not infer missing comments/upvotes.
- **HN/Reddit:** capture exact thread URL, date, public attention at capture, linked primary source, and counterarguments; attention is not market size.
- **GitHub:** use releases/issues/commits and README claims separately; reproduce material technical claims when feasible.
- **Reviews:** aggregate repeated themes and preserve review dates; avoid isolated anecdote-as-market claims.
- **Benchmarks:** retain sample, population, collection window, exclusions, outlier treatment, metric definition, and causal boundary.
- **Owner analytics:** freeze creative/content identity and metric window; unknown fields remain `null`; multiple checkpoints for one item are not multiple independent samples.

## Verification checklist

- [ ] Platform, movement, pain, owner proof, and outcomes are visibly separate.
- [ ] Every promoted claim has a primary URL and date.
- [ ] The access method and adapter status are truthful.
- [ ] Skipped sources and reasons are reported.
- [ ] Population and causality boundaries survive summarization.
- [ ] Secondary summaries do not outrank primary evidence.
- [ ] No public metric is mislabeled as owner analytics.
- [ ] No first-person operator claim exists without an operator-owned source.
- [ ] Historical receipts remain immutable except for appended corrections.
