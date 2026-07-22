# Orchestrator Runner V1 Reference

Use this when Ved asks to build, verify, or extend the Ved Viral OS v1 loop.

## Mission
The useful v1 is not auto-publishing. It is:

```text
public scan → Ved-native briefs → approval queue
```

## Required runner
Path:

```bash
/Users/vedantswami/ved-viral-os/scripts/orchestrator_runner.py
```

Run:

```bash
cd /Users/vedantswami/ved-viral-os
python3 scripts/orchestrator_runner.py --scan
```

## Required pipeline
```text
raw_signals.md
→ parse signals
→ score through Ved Lens
→ generate top 10 signal cards
→ convert top 5 into content briefs
→ create platform packages
→ write approval queue
```

## Required outputs
```text
data/briefs/YYYY-MM-DD/daily_viral_brief.md
data/content/YYYY-MM-DD/content_packages.json
data/approval_queue/YYYY-MM-DD/queue.md
```

## Approval queue required sections
Every queue item must include:

1. Topic
2. Why now
3. Ved angle
4. Hook options
5. IG script
6. X post/thread
7. LinkedIn post
8. Visual recommendation
9. Risk check
10. Approve / revise / kill

## Hard guardrail
Do **not** build auto-posting yet. No likes, comments, DMs, reposts, publishing, fake engagement, or platform automation. The runner stops at manual approval.

## Build order after v1
1. Orchestrator runner
2. Supabase execution
3. Manual metrics import CSV
4. Metrics learner from CSV
5. API credentials later

## Verification pattern
After edits, run:

```bash
cd /Users/vedantswami/ved-viral-os
python3 scripts/orchestrator_runner.py --scan
python3 scripts/validate_json.py
python3 -m json.tool data/content/$(date -u +%F)/content_packages.json >/tmp/content_packages.validated.json
python3 scripts/run_full_qa.py
python3 -m py_compile scripts/orchestrator_runner.py
```

Expected useful result:
- scan produces raw signals
- orchestrator reports 10 top signal cards, 5 content briefs, 5 platform packages
- queue contains all required sections
- approval gate says draft only / Ved must approve manually
- QA can be WARN if Supabase and real metrics are not connected yet; all phases should PASS
