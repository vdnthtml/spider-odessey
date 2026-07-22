# Ved Viral OS v3 Pipeline Audit Reference

Use this when Ved asks: “explain the pipeline,” “audit the system,” “what exists right now,” or “what do I need to connect?”

## Current System Shape

```text
Public signals
→ raw signal cards
→ Ved Lens / VRS scoring
→ platform-native packages
→ manual approval queue
→ optional Supabase persistence
→ optional DB snapshot memory
→ manual metrics import
→ learning loop
```

## Active Local Project

`/Users/vedantswami/ved-viral-os`

Core scripts:
- `scripts/daily_public_signal_scan.py`
- `scripts/score_trend_diffusion.py`
- `scripts/generate_platform_packages.py`
- `scripts/generate_engagement_targets.py`
- `scripts/build_daily_approval_queue.py`
- `scripts/db_apply_schema.py`
- `scripts/db_healthcheck.py`
- `scripts/db_ingest_daily_outputs.py`
- `scripts/db_daily_snapshot.py`
- `scripts/import_manual_metrics_csv.py`
- `scripts/run_full_qa.py`
- `scripts/validate_json.py`

## Current Data Sources

The scanner uses public metadata only. No login, private scraping, posting, comments, DMs, likes, reposts, or engagement automation.

Current sources:
- TechCrunch AI RSS
- The Verge AI RSS
- VentureBeat AI RSS
- MIT Technology Review AI RSS
- Axios AI RSS (may 403; treat as warning, not blocker)
- CNBC Technology RSS
- arXiv cs.AI RSS
- arXiv cs.LG RSS
- Product Hunt Daily RSS
- Hacker News Firebase top stories API
- GitHub Trending public HTML
- Hugging Face trending models public HTML

Not connected yet:
- LinkedIn creator feed / analytics
- X trends/discourse / analytics
- Instagram Graph API
- TikTok Creative Center / TikTok One
- Google Trends API
- YouTube Shorts analytics
- real competitor creator monitoring
- live account-level DMs/profile visits/comments

## Processing Stages

1. `daily_public_signal_scan.py`
   - fetches RSS/JSON/public HTML
   - dedupes by URL/title
   - creates raw signal cards
   - adds surface narrative, hidden incentive, Ved relevance, pillar, hook, risk, evidence
   - outputs `data/signals/YYYY-MM-DD/raw_signals.json` and `.md`

2. `score_trend_diffusion.py`
   - reads raw signals
   - computes VRS:

```text
VRS =
0.20 cross_platform_heat
+ 0.20 audience_familiarity
+ 0.20 Ved Lens fit
+ 0.15 novel_angle_delta
+ 0.10 debate_potential
+ 0.10 business_relevance
+ 0.05 timing_urgency
- 0.20 fluff_risk
```

   - verdicts: `create_today`, `create_if_angle_strong`, `monitor`, `ignore`
   - outputs `data/signals/YYYY-MM-DD/scored_signals.json`

3. `generate_platform_packages.py`
   - creates platform-native packages for LinkedIn, Instagram, X, TikTok, YouTube Shorts, Helixar company page
   - outputs `data/content/YYYY-MM-DD/platform_packages.json`
   - outputs `data/briefs/YYYY-MM-DD/daily_platform_brief.md`

4. `generate_engagement_targets.py`
   - creates manual target categories and suggested angles
   - no auto-comments, no DMs, no API calls
   - outputs `data/engagement/YYYY-MM-DD/linkedin_targets.json` and `x_targets.json`
   - current limitation: targets are category-level, not real named accounts

5. `build_daily_approval_queue.py`
   - converts packages into a manual approve/revise/kill queue
   - outputs `data/approval_queue/YYYY-MM-DD/queue.md`
   - approval rule: nothing posts/comments/DMs/likes/shares/reposts/upvotes without Ved approval

6. Supabase persistence, when configured
   - `db_apply_schema.py`: idempotent migrations; refuses destructive SQL
   - `db_healthcheck.py`: connection/table/write/read checks
   - `db_ingest_daily_outputs.py`: upserts daily generated files into DB
   - `db_daily_snapshot.py`: exports `data/snapshots/YYYY-MM-DD/db_snapshot.json`

7. Metrics + learning
   - current path is manual CSV first via `import_manual_metrics_csv.py`
   - computes Structural Virality Score:

```text
(shares + saves + reposts + quote_posts + high_intent_comments + dms) / views
```

   - classifications include `kill`, `repackage`, `double_down`, `turn_into_series`, `monitor`

## Delivery

Cron job:
- ID: `269cef6955d8`
- Name: `Ved Viral OS Daily Signal Brief`
- Schedule: `08:30 IST daily`
- Script: `~/.hermes/scripts/ved_viral_daily_signal_scan.sh`
- Workdir: `/Users/vedantswami/ved-viral-os`

Known delivery pitfall:
- If cron shows `last_delivery_error: no delivery target resolved for deliver=origin`, the pipeline may have run but the message was not delivered. Fix by updating/recreating the cron with an explicit delivery target or from a resolvable active origin.

## Required Connections / Next Setup

1. Supabase/Postgres
   - Add `DATABASE_URL` or `SUPABASE_DB_URL` in `.env`
   - Install a Postgres driver in the runtime environment, e.g. `psycopg[binary]`
   - Verify with:

```bash
python3 scripts/db_apply_schema.py
python3 scripts/db_apply_schema.py
python3 scripts/db_healthcheck.py
python3 scripts/db_ingest_daily_outputs.py --date YYYY-MM-DD
python3 scripts/db_daily_snapshot.py --date YYYY-MM-DD
python3 scripts/run_full_qa.py
```

2. Cron delivery
   - Fix `deliver=origin` if unresolved.

3. Manual metrics first
   - Export platform metrics CSV and run `import_manual_metrics_csv.py`.

4. Later APIs
   - Instagram Graph API, X API, LinkedIn analytics, YouTube Analytics if Shorts matter.

5. Richer platform signals
   - X discourse search, LinkedIn creator/account monitoring where allowed, TikTok Creative Center, Google Trends, richer Product Hunt/funding feeds.

## Current Audit Summary Pattern

When reporting to Ved, be direct and separate:
- What works now
- What is only DB/API-ready but not connected
- What outputs exist
- Where data comes from
- What processing does
- What delivery does
- What needs connection
- Honest limitations
- Next 5 moves

Never imply live social analytics, automated platform testing, or Supabase memory are active until verified by real tool output.