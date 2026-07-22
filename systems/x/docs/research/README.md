# X research library

Frozen research packets captured on 2026-07-22. These support the local learning system but do not replace owner-account evidence.

## Start here

1. [Feed ranking mechanism map](X_FEED_RANKING_MECHANISM_MAP_2026-07-22.md) — historical-to-current candidate generation, ranking, filtering, diversity, feedback and misinformation corrections.
2. [X Help recommendation disclosures](X_RECOMMENDATION_HELP_DISCLOSURES_2026-07-22.md) — For You, accounts, search, trends, notifications, eligibility, controls and negative feedback.
3. [xAI public-repository inventory](XAI_ORG_PUBLIC_REPOSITORY_INVENTORY_2026-07-22.md) — all 9 public repositories and all 43 README files, commit-pinned.
4. [Research-first personal-brand specification](X_PERSONAL_BRAND_RESEARCH_SPEC_2026-07-22.md) — schemas, evidence tiers, metrics, experiments, gates and automation boundaries.
5. [2025 DSA systemic-risk report text extract](sources/2025_X_DSA_SYSTEMIC_RISK_REPORT_EXTRACT.txt) and [source PDF](sources/2025_X_DSA_SYSTEMIC_RISK_REPORT.pdf) — X's official report; canonical URL: <https://transparency.x.com/content/dam/transparency-twitter/dsa/2025-x-dsa-sra-summary-report.pdf>.
6. [Research archive manifest](MANIFEST.json) — byte sizes and SHA-256 hashes for every frozen packet/source.

## Evidence boundary

- Current `xai-org/x-algorithm` architecture is the strongest present public evidence.
- The public Phoenix artifacts are smaller, frozen and representative—not the live continuously trained production system.
- X Help/blog pages were Cloudflare-protected in direct access; reports label indexed or transported first-party text accordingly.
- Current runtime weights, thresholds, source quotas, experiment assignments and VM-ranker internals are unknown.
- These packets may shape hypotheses. Only owner-authorized Vedant account outcomes can justify account-local repetition.

## Operating implications added after parallel reconciliation

- Current source wiring is broader than the simplified Thunder + Phoenix diagram: Phoenix Topics, Phoenix MoE, cached posts and legacy Tweet Mixer compatibility also appear.
- Ranking weights come from runtime feature switches; repository values are not live universal truths.
- Current wiring includes an additional VM ranker whose complete logic is not public.
- Grox performs content understanding separately; public evidence does not prove one LLM semantically reads every raw post inline during ranking.
- X private/organic/promoted metrics currently have a 30-day post-age limit in official API documentation; Analytics CSV exports are also bounded and should be rechecked before connector work.
