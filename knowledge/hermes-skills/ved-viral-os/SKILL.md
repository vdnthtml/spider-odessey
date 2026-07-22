---
name: ved-viral-os
description: "Use when operating Vedant Swami’s Ved Viral OS content fleet: ingest signals, transform through Ved’s lens, draft scripts, package natively, risk-review, and approval-gate publishing."
version: 1.0.0
author: Hermes Agent
license: MIT
metadata:
  hermes:
    tags: [ved, viral, content, social-media, agents, approval-gated]
    related_skills: [xurl, youtube-content, hermes-agent]
---

# Ved Viral OS

## Overview
Ved Viral OS is Vedant Swami’s Ved-first content intelligence agent fleet — not a generic content generator. It makes Ved authoritative across Instagram Reels, TikTok, YouTube Shorts, X, LinkedIn, Reddit, Threads, and Bluesky by turning public/permitted signals into Ved-native belief-transfer content, then learning from metrics.

Local operating system files live at:

`/Users/vedantswami/ved-viral-os`

Daily signal scanner + v1 orchestrator:

```bash
cd /Users/vedantswami/ved-viral-os
python3 scripts/orchestrator_runner.py --scan
```

Platform-loop v3 sequence with Supabase persistence:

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

Outputs:
- `data/signals/YYYY-MM-DD/raw_signals.md`
- `data/signals/YYYY-MM-DD/scored_signals.json`
- `data/briefs/YYYY-MM-DD/daily_platform_brief.md`
- `data/content/YYYY-MM-DD/platform_packages.json`
- `data/engagement/YYYY-MM-DD/linkedin_targets.json`
- `data/engagement/YYYY-MM-DD/x_targets.json`
- `data/approval_queue/YYYY-MM-DD/queue.md`
- `data/snapshots/YYYY-MM-DD/db_snapshot.json` when DB env exists

DB setup: copy `.env.example` to `.env` or export `DATABASE_URL`/`SUPABASE_DB_URL`, then run `db_apply_schema.py` twice to verify apply/skip idempotency and `db_healthcheck.py`.

Daily cron job: `269cef6955d8` (`Ved Viral OS Daily Signal Brief`) runs at 08:30 IST and delivers to the origin chat. It scans public metadata, runs the platform-loop sequence, skips DB with WARN if env is missing, and never publishes or engages.

## When to Use
Use this skill when Ved asks for:
- daily viral brief
- Ved-native angle transformation
- script bundle creation
- platform packaging
- Reddit-native comments
- performance learning
- NotebookLM exports
- content risk review
- operating the Ved Viral OS fleet

## Doctrine
Ved is not an AI news account, motivation creator, generic LinkedIn founder, AI tool reviewer, or editing-first creator. Ved is a contrarian operator, systems thinker, and war-room founder.

Every strong output must contain at least 4 of 6:
1. contrarian observation
2. hidden incentive
3. founder scar / proximity
4. system map
5. practical takeaway
6. memorable phrase

Core phrases:
- Artificial credibility.
- Content is belief transfer.
- Stop copying the visible layer.
- Follow the incentive.
- The product is not always the product.
- AI makes average execution free.
- The bottleneck moved from labor to judgment.
- Structural virality is not views. It is transmission.
- Copy the trust path, not the feature.
- Marketing is becoming an operating system.
- Humans own taste. Agents own execution.
- No one gave me legitimacy, so I built a lens.

## Operating Procedure
1. Read `/Users/vedantswami/ved-viral-os/README.md` and `prompts/ved_voice_bible.md`.
2. Use `workflows/daily_workflow.md` for the day’s sequence.
3. Create or update a Daily Viral Brief using the Orchestrator schema.
4. Route raw inputs through the relevant agent spec in `/agents`.
5. Generate scripts using `prompts/script_generation_prompt.md`.
6. Package natively using `prompts/platform_packaging_prompt.md`.
7. Run Risk + Quality Guard before any approval queue.
8. Export NotebookLM memory files into `/exports`.
9. Never post/comment/DM/like/share/upvote without Ved approval.

## Approval Gate
Agents may draft, analyze, summarize, package, and report. Agents may not publish, comment, DM, like, share, upvote, create fake accounts, impersonate people, manipulate engagement, scrape against terms, copy creator wording, or make unverified accusations.

## Quick Paths
- Agents: `/Users/vedantswami/ved-viral-os/agents/`
- Prompts: `/Users/vedantswami/ved-viral-os/prompts/`
- Schemas: `/Users/vedantswami/ved-viral-os/schemas/`
- Workflows: `/Users/vedantswami/ved-viral-os/workflows/`
- Personas: `/Users/vedantswami/ved-viral-os/personas/`
- Persona isolation workflow: `/Users/vedantswami/ved-viral-os/workflows/persona_memory_isolation.md`
- Database: `/Users/vedantswami/ved-viral-os/database/`
- Tests: `/Users/vedantswami/ved-viral-os/tests/`
- 7-day queue: `/Users/vedantswami/ved-viral-os/workflows/first_7_day_execution_plan.md`

## Persona Isolation
The repo has isolated persona banks for `ved`, `anish`, and `jay`:
- `ved` is active and may use existing Ved dogma/legacy outputs.
- `anish` and `jay` are onboarding-required and must not inherit Ved's dogma, phrases, metrics, endpoints, accounts, stories, or approval assumptions.
- Per-persona runtime data goes to `data/personas/<id>/<kind>/<YYYY-MM-DD>/...`; legacy `data/<kind>/<date>/...` remains Ved-compatible for cron/tests.
- Use `--persona ved` on v3/v4 scripts for persona-scoped Ved runs. `--persona anish` / `--persona jay` should block content generation until their own banks are filled and activated.

## V4 Local Memory Workflow
V4 is local memory before APIs: source quality, entity familiarity, platform fit, content type router, hook bank, Ved phrase preservation, Helixar bridge, content risk classifier, `published_posts.csv`, approval decision parser, negative memory, recording queue, repurpose map, weekly review, and manual `target_accounts.csv`.

Core v4 sequence:
```bash
cd /Users/vedantswami/ved-viral-os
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

Initialize local memory/tracker files with `python3 scripts/init_v4_memory.py --persona ved` (also works for `anish`/`jay` scaffolds). Keep no auto-posting/no auto-engagement.

## Verification Checklist
- [ ] Daily output has top signals, patterns, ideas, scripts, packages, Reddit opportunities, risks, approvals, metrics learnings, and next actions.
- [ ] Every publishable draft passes Risk + Quality Guard.
- [ ] Reddit output is native and non-promotional.
- [ ] NotebookLM export files are dated.
- [ ] Publishing remains approval-gated.

## End-to-End QA
When Ved asks to test or verify the OS, run the deterministic QA runner rather than only inspecting files:

```bash
cd /Users/vedantswami/ved-viral-os
python3 scripts/run_full_qa.py
python3 scripts/validate_json.py
```

Then read and report `/Users/vedantswami/ved-viral-os/test_runs/latest/FINAL_TEST_REPORT.md`.

See `references/qa-runner.md` for the full QA contract, expected WARN conditions, golden-path test idea, and pitfalls.

See `references/orchestrator-runner-v1.md` for the exact v1 orchestrator contract: raw signals → Ved Lens top 10 → top 5 briefs → platform packages → approval queue, with no auto-posting.

See `references/v3-pipeline-audit.md` when Ved asks for a full audit/explanation of the current system. Use it to clearly separate: active local pipeline, public data sources, processing stages, outputs, cron delivery, Supabase/API gaps, required connections, and honest limitations. Do not imply live social analytics, automated platform testing, or Supabase memory are active until verified.
