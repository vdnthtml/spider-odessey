# Daily Workflow

## Daily platform-loop run
```text
08:30 — Public signal scan
09:00 — Trend diffusion + v4 source/entity/platform scoring
09:15 — Narrative arbitrage + content type routing
09:30 — Platform loop packaging + hook bank update
10:00 — Approval queue delivered
After manual decisions — parse approvals, write negative memory, recording queue, repurpose map
Weekly — build weekly review from publishing tracker + metrics
```

Runnable local sequence:

```bash
cd /Users/vedantswami/ved-viral-os
python3 scripts/daily_public_signal_scan.py --persona ved --limit-per-source 8 --top 20
python3 scripts/score_trend_diffusion.py --persona ved
python3 scripts/generate_platform_packages.py --persona ved
python3 scripts/generate_engagement_targets.py --persona ved
python3 scripts/build_daily_approval_queue.py --persona ved
# manually edit queue.md approve/revise/kill checkboxes
python3 scripts/parse_approval_decisions.py --persona ved
python3 scripts/build_recording_queue.py --persona ved
python3 scripts/build_repurpose_map.py --persona ved

python3 scripts/db_apply_schema.py
python3 scripts/db_healthcheck.py
python3 scripts/db_ingest_daily_outputs.py --date "$(date +%F)"
python3 scripts/db_daily_snapshot.py --date "$(date +%F)"
```

If `DATABASE_URL` / `SUPABASE_DB_URL` is missing, DB steps are skipped/WARN in QA. Content files still generate.

## Outputs
- Legacy Ved-compatible: `data/<kind>/YYYY-MM-DD/...`
- Explicit persona-scoped: `data/personas/<id>/<kind>/YYYY-MM-DD/...`
- `data/signals/YYYY-MM-DD/raw_signals.md`
- `data/signals/YYYY-MM-DD/scored_signals.json`
- `data/briefs/YYYY-MM-DD/daily_platform_brief.md`
- `data/content/YYYY-MM-DD/platform_packages.json`
- `data/engagement/YYYY-MM-DD/linkedin_targets.json`
- `data/engagement/YYYY-MM-DD/x_targets.json`
- `data/approval_queue/YYYY-MM-DD/queue.md`
- `data/snapshots/YYYY-MM-DD/db_snapshot.json` once DB env is configured
- `data/personas/<id>/memory/hook_bank.json`
- `data/personas/<id>/memory/negative_memory.json`
- `data/personas/<id>/publishing/published_posts.csv`
- `data/personas/<id>/targets/target_accounts.csv`
- `data/recording/YYYY-MM-DD/recording_queue.md` or `data/personas/<id>/recording/YYYY-MM-DD/recording_queue.md`
- `data/repurposing/YYYY-MM-DD/repurpose_map.json` or `data/personas/<id>/repurposing/YYYY-MM-DD/repurpose_map.json`
- `data/reviews/YYYY-WW/weekly_review.md` or `data/personas/<id>/reviews/YYYY-WW/weekly_review.md`

## Persona-scoped run
```bash
cd /Users/vedantswami/ved-viral-os
python3 scripts/daily_public_signal_scan.py --persona ved --limit-per-source 8 --top 20
python3 scripts/score_trend_diffusion.py --persona ved
python3 scripts/generate_platform_packages.py --persona ved
python3 scripts/build_daily_approval_queue.py --persona ved
```

`anish` and `jay` are intentionally onboarding-blocked until their own voice, endpoints, accounts, metrics, and values exist. Do not use Ved's dogma for them.

## Before Ved starts
1. Trend + Signal Hunter runs the public scanner.
2. Trend Diffusion Detector scores VRS and marks post / monitor / ignore.
3. Narrative Arbitrage finds consensus vs Ved-native missing angle.
4. Platform Intelligence maps the winning topic to the right platform loop.
5. LinkedIn Graph Agent creates manual engagement targets.
6. Instagram Experiment Agent creates hook/format tests.
7. X Community Agent creates one-liners, thread, and manual reply targets.
8. Company Page Agent converts Ved edge into calmer Helixar category POV.
9. Risk Guard reviews proof, claims, and approval gate.
10. Orchestrator writes daily platform brief and approval queue.

## Ved’s 30-minute workflow
- 0-3 min: Pick one approval queue item.
- 3-7 min: Edit the hook into Ved’s exact words.
- 7-18 min: Record 2-3 direct-camera takes.
- 18-23 min: Select best take.
- 23-28 min: Caption/basic cut.
- 28-30 min: Approve / revise / kill platform package.

## Platform rules
### LinkedIn
1 strong personal post/day, 1 company page post/repost/day, 10 thoughtful manual engagements/day. Optimize for serious comments, relevant commenter quality, saves, reposts with context, profile visits, inbound.

### Instagram
3-10 reels/day while testing if production is easy. Optimize for 3-second hold, completion, replay, sends, saves, follows/view, topic cluster consistency.

### X
5-10 posts/day, 10-20 serious manual replies/day, 1 thread/day when topic has depth. Optimize for target replies, reposts, quote posts, bookmarks, DMs, phrase adoption.

### Helixar company page
3-5 posts/week minimum plus manual amplification of Ved posts that support company worldview. Calm category POV, not PR.

## Approval rule
Nothing posts, comments, DMs, likes, shares, reposts, upvotes, or votes without Ved approval.
