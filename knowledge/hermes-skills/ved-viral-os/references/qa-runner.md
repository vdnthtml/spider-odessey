# Ved Viral OS QA Runner Reference

Use this when Ved asks to test, verify, or QA the Ved Viral OS repository end-to-end.

## Canonical repo paths
- Repo: `/Users/vedantswami/ved-viral-os`
- QA runner: `/Users/vedantswami/ved-viral-os/scripts/run_full_qa.py`
- Latest final report: `/Users/vedantswami/ved-viral-os/test_runs/latest/FINAL_TEST_REPORT.md`
- Golden path output: `/Users/vedantswami/ved-viral-os/test_runs/latest/e2e_content_is_belief_transfer/`

## Required QA behavior
Do not just inspect files. Run the deterministic QA runner and verify its report:

```bash
cd /Users/vedantswami/ved-viral-os
python3 scripts/run_full_qa.py
python3 scripts/validate_json.py
```

The runner covers:
1. structure/files/folders
2. all 14 agent contracts
3. JSON/schema syntax and obvious sample contracts
4. database table/index static dry test
5. golden-path content flow: Ingestion → Lens → Idea → Script → Platform Packaging → Reddit → Risk Review → Approval Queue → NotebookLM Export → Daily Brief
6. quality guard scoring
7. platform-native packaging checks
8. generic bad-input rejection/rewrite
9. Reddit safety
10. mock metrics learning
11. NotebookLM export
12. orchestrator daily brief
13. final PASS/WARN/FAIL report

## Expected acceptance baseline
A healthy manual-orchestrated repo should return no FAIL phases. WARN is acceptable when:
- `jsonschema` is unavailable and only JSON syntax/obvious field checks ran.
- local Postgres execution is skipped and DB is statically inspected.
- orchestration is still manual, ingestion is local/source-provided, or metrics are mock-only.

## Golden-path test idea
`Content is not posting. Content is belief transfer.`

Expected direction:
If someone consumes Ved’s content and cannot explain how he sees the world, he does not have a content brand; he has uploads. Content should transfer belief, not just fill platforms.

## Quality thresholds
- Quality Guard pass: 7/10 minimum.
- Strong pass: 9/10.
- Doctrine marker pass: at least 4/6 of contrarian observation, hidden incentive, founder scar/proximity, system map, practical takeaway, memorable phrase.

## Pitfalls
- Do not mark the repo PASS just because files exist; produce and inspect the E2E bundle.
- Do not auto-publish/comment/DM/like/upvote/share during QA.
- Do not treat WARN as failure if the only warnings are intentionally manual integrations or unavailable optional validators.
- If a test generates generic content or lazy crossposts, patch content/test logic and rerun.
