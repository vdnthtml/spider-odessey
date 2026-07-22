Ved Viral OS v4 is built and QA’d.

What changed:
- Kept V3 public-signal → VRS → packages → approval queue pipeline.
- Added local memory before integrations: source quality, entity familiarity, platform fit, content router, hook bank, phrase preservation, Helixar bridge, risk classifier.
- Added manual execution loop: published_posts.csv, approval decisions parser, negative memory, recording queue, repurpose map, weekly review.
- Added manual target account CSV support.
- Preserved approval gate: no auto-posting, auto-comments, DMs, likes, reposts, or engagement.
- Three profiles now work cleanly: Ved active; Anish/Jay isolated onboarding-required with no Ved dogma/metrics/accounts/endpoints carryover.

Verification:
- Unit tests: PASS.
- JSON validation: PASS.
- Full QA: WARN only because Supabase DB env is not set.
- V4 local memory QA: PASS.

Next operating sequence:
1. Run daily v4 pipeline for Ved.
2. Manually approve/revise/kill queue.md.
3. Parse decisions.
4. Record from recording_queue.md.
5. Repurpose from repurpose_map.json.
6. Manually post and log URLs in published_posts.csv.
7. Add manual metrics.
8. Run weekly review.

Do not connect APIs yet. First make the system remember decisions and performance locally.