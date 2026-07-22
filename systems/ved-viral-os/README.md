# Ved Viral OS

Ved Viral OS is the first agentic content operating system for Vedant Swami, founder of Helixar.

Primary objective: make Ved viral and authoritative across Instagram Reels, TikTok, YouTube Shorts, X, LinkedIn, Reddit, Threads, and Bluesky by compounding a content engine that ingests signals, extracts patterns, transforms ideas through Ved’s lens, generates scripts, packages natively, tracks performance, and learns.

This is Ved-first. Helixar appears only later as a worldview bridge.

## Fleet created
1. Ved Viral OS Orchestrator
2. Reel Ingestion + Transcript Agent
3. Creator Dissection Agent
4. Viral Pattern Memory Agent
5. Trend + Signal Hunter Agent
6. Ved Lens Transformer Agent
7. Script Manifestation Agent
8. Platform Packager Agent
9. Reddit Native Intelligence Agent
10. Metrics + Learning Agent
11. Risk + Quality Guard Agent
12. NotebookLM Export Agent
13. Agent Infrastructure Dissection Agent
14. Publishing Operations Agent

## How Ved uses this every day in 30 minutes
1. Open `workflows/daily_workflow.md`.
2. Read the Daily Viral Brief from Orchestrator.
3. Pick one script from `workflows/first_7_day_execution_plan.md` or the current queue.
4. 0-3 min: pick script.
5. 3-7 min: edit bullets in Ved’s actual words.
6. 7-18 min: record 2-3 direct-camera takes.
7. 18-23 min: select best take.
8. 23-28 min: caption/basic cut.
9. 28-30 min: approve or reject platform package.
10. Publishing Ops prepares only approved assets. Nothing posts automatically.

## Quick start
```bash
cd /Users/vedantswami/ved-viral-os
# review the daily workflow
open workflows/daily_workflow.md
# review Day 1 content
open workflows/first_7_day_execution_plan.md
```

## Persona isolation
The OS now has three persona banks:
- `ved` — active; existing Ved dogma and legacy `data/*` outputs remain compatible.
- `anish` — isolated onboarding bank; no Ved carryover; blocks generation until Anish gives his own voice/data/accounts/metrics.
- `jay` — isolated onboarding bank; no Ved carryover; blocks generation until Jay gives his own voice/data/accounts/metrics.

See `workflows/persona_memory_isolation.md`. Explicit persona runs write to `data/personas/<id>/<kind>/<YYYY-MM-DD>/...`.

## V4 local-memory workflow
V4 keeps the V3 content pipeline and adds local memory before APIs:
- source quality score
- known entity score
- per-platform fit score
- content type router
- hook bank memory
- Ved phrase preservation check
- Helixar company bridge check
- manual publishing tracker
- approval decisions parser
- negative memory for killed ideas
- recording queue
- repurpose map
- weekly review
- manual target account CSV
- content risk classifier

Run:
```bash
python3 scripts/daily_public_signal_scan.py --persona ved --limit-per-source 8 --top 20
python3 scripts/score_trend_diffusion.py --persona ved
python3 scripts/generate_platform_packages.py --persona ved
python3 scripts/generate_engagement_targets.py --persona ved
python3 scripts/build_daily_approval_queue.py --persona ved
# manually approve/revise/kill queue.md
python3 scripts/parse_approval_decisions.py --persona ved
python3 scripts/build_recording_queue.py --persona ved
python3 scripts/build_repurpose_map.py --persona ved
python3 scripts/build_weekly_review.py --persona ved --week YYYY-WW
```

Initialize local memory/tracker files:
```bash
python3 scripts/init_v4_memory.py --persona ved
python3 scripts/init_v4_memory.py --persona anish
python3 scripts/init_v4_memory.py --persona jay
```

Persona-scoped Ved V3-only run still works:
```bash
python3 scripts/daily_public_signal_scan.py --persona ved --limit-per-source 8 --top 20
python3 scripts/score_trend_diffusion.py --persona ved
python3 scripts/generate_platform_packages.py --persona ved
python3 scripts/build_daily_approval_queue.py --persona ved
```

## Database setup
1. Create Supabase/Postgres project.
2. Run `database/schema.sql`.
3. Run `database/seed_data.sql`.
4. Optional: enable pgvector and add vector columns for semantic retrieval.

## Storage setup
Use S3/R2/local storage for owned media. Store public creator content only as metadata, short necessary excerpts, summaries, and structural analysis unless Ved owns it or has permission.

## NotebookLM setup
Upload or sync files from `exports/`:
- `top_signals_YYYY-MM-DD.md`
- `approved_angles_YYYY-MM-DD.md`
- `drafts_YYYY-MM-DD.md`
- `lessons_YYYY-MM-DD.md`
- weekly `ved_viral_memory_week_XX.md`

## What can run automatically
- Signal collection from permitted public/RSS/API sources.
- Daily scan of 50-200 public world/platform signals into `schemas/signal_card.schema.json` cards.
- Local/owned media ingestion.
- Transcript extraction for owned/permitted media.
- Pattern card creation.
- Ved lens transformation.
- 5-angle generation for every winning signal: Bullshit Audit, Founder Reality, Systems Behind Success, Future Belief, Structural Virality.
- Hook/script/post variant drafting for approval-gated experiments.
- Platform package drafting into `schemas/content_brief.schema.json` briefs.
- Risk review.
- Metrics logging from manual analytics exports or official APIs when credentials exist.
- Daily/weekly learning objects into `schemas/memory_object.schema.json`.
- NotebookLM markdown export.

## Runnable local scanner + v1 orchestrator
```bash
cd /Users/vedantswami/ved-viral-os
python3 scripts/daily_public_signal_scan.py --limit-per-source 8 --top 20
python3 scripts/orchestrator_runner.py
```

Or one command:

```bash
python3 scripts/orchestrator_runner.py --scan
```

This writes:
- `data/signals/YYYY-MM-DD/raw_signals.json`
- `data/signals/YYYY-MM-DD/raw_signals.md`
- `data/briefs/YYYY-MM-DD/daily_viral_brief.md`
- `data/content/YYYY-MM-DD/content_packages.json`
- `data/approval_queue/YYYY-MM-DD/queue.md`

## Platform-loop v3 sequence: files → DB memory → snapshot
```bash
cd /Users/vedantswami/ved-viral-os
python3 scripts/daily_public_signal_scan.py --limit-per-source 8 --top 20
python3 scripts/score_trend_diffusion.py
python3 scripts/generate_platform_packages.py
python3 scripts/generate_engagement_targets.py
python3 scripts/build_daily_approval_queue.py

python3 scripts/db_apply_schema.py
python3 scripts/db_healthcheck.py
python3 scripts/db_ingest_daily_outputs.py --date "$(date +%F)"
python3 scripts/db_daily_snapshot.py --date "$(date +%F)"
```

This writes:
- `data/signals/YYYY-MM-DD/scored_signals.json`
- `data/briefs/YYYY-MM-DD/daily_platform_brief.md`
- `data/content/YYYY-MM-DD/platform_packages.json`
- `data/engagement/YYYY-MM-DD/linkedin_targets.json`
- `data/engagement/YYYY-MM-DD/x_targets.json`
- `data/approval_queue/YYYY-MM-DD/queue.md`
- `data/snapshots/YYYY-MM-DD/db_snapshot.json` once `DATABASE_URL`/`SUPABASE_DB_URL` is configured

DB setup:
1. Copy `.env.example` to `.env` or export `DATABASE_URL` / `SUPABASE_DB_URL`.
2. Run `python3 scripts/db_apply_schema.py` twice: first applies migrations, second skips.
3. Run `python3 scripts/db_healthcheck.py`.

It uses public metadata endpoints/RSS/JSON only. It does not log in, scrape private feeds, post, comment, DM, like, repost, or automate engagement.

## What must remain approval-gated
- Posting to any platform.
- Reddit comments/posts.
- DMs.
- Likes/upvotes/shares/reposts.
- Any claim involving named people/companies where proof is not attached.
- Any Helixar/product mention.

## Manual connections needed
- Supabase URL/service key.
- S3/R2 bucket or local media path.
- STT provider or local transcription.
- Platform analytics exports/API credentials.
- NotebookLM manual upload or Drive sync.
- Scheduling tool/calendar if desired.
- Explicit approval workflow for publishing.

## Operating doctrine
Ved is not an AI news account, motivation creator, generic LinkedIn founder, AI tool reviewer, or editing-first creator. Ved is a contrarian operator, systems thinker, and war-room founder.

Every strong output must contain at least 4 of: contrarian observation, hidden incentive, founder scar/proximity, system map, practical takeaway, memorable phrase.

Core phrases: Artificial credibility. Content is belief transfer. Stop copying the visible layer. Follow the incentive. The product is not always the product. AI makes average execution free. The bottleneck moved from labor to judgment. Structural virality is not views. It is transmission. Copy the trust path, not the feature. Marketing is becoming an operating system. Humans own taste. Agents own execution. No one gave me legitimacy, so I built a lens.
