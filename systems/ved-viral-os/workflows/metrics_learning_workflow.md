# Metrics + Learning Workflow

Capture metrics at 24h, 72h, 7d, and 30d. Do not worship views. The job is to detect authority, structural virality, and business gravity.

## 24-hour loop
1. Pull metrics from manual exports or official APIs where configured: Instagram Graph API, X API, LinkedIn Marketing/member post analytics, YouTube/TikTok exports if available.
2. Normalize by platform and content format.
3. Compute Structural Virality Score:
   `(shares + saves + reposts + quote_posts + high_intent_comments + DMs) / views`.
4. Compare each metric against platform/post-format median and the last 20 comparable posts.
5. Detect outliers: hook wins, phrase wins, wrong-audience spikes, low-view/high-save assets, and serious-comment assets.
6. Classify every post:
   - Kill: low views, low saves, low shares, weak comments.
   - Repackage: low views, high saves/shares.
   - Double down: high saves, high shares, serious comments.
   - Turn into series: repeated questions, strong phrase recall, repeatable structure.
   - Turn into LinkedIn: high seriousness, founder/operator comments.
   - Turn into Reel: strong hook, emotional tension, direct-camera potential.
7. Write memory objects for winning phrases, rejected hooks, audience objections, platform performance, and pillar performance.
8. Send next variations to Orchestrator and Script Manifestation.

## Track
- views, watch time, completion rate
- likes, comments, shares, saves/bookmarks
- profile visits, follows
- reposts, quote posts
- DMs and high-intent comments
- people repeating Ved phrases
- inbound from founders/operators/investors
- Helixar interest only as secondary signal

## Weekly loop
1. Aggregate 7-day and 30-day performance by platform, pillar, series, hook type, and memorable phrase.
2. Identify the 10 highest structural virality posts, not just highest views.
3. Extract the exact phrase/comment language people repeated.
4. Generate next 25 hook tests and 10 content briefs.
5. Update `exports/lessons_YYYY-MM-DD.md` and NotebookLM weekly memory.

## Output
- what worked
- what failed
- what phrase carried
- which platform carried
- what to repeat
- what to kill
- what to rewrite
- next 10 variations
- memory objects to update

## Manual CSV ingestion
Before API credentials exist, import metrics manually:

```bash
python3 scripts/import_manual_metrics_csv.py path/to/metrics.csv --date YYYY-MM-DD
```

Expected columns:
`platform, post_id, date, views, shares, saves, reposts, quote_posts, high_intent_comments, dms, comments, likes, profile_visits, follows, completion_rate, watch_time_sec, topic, pillar, hook`.

The importer writes `data/metrics/YYYY-MM-DD/manual_metrics.json`, computes Structural Virality Score, and classifies each post as kill / repackage / double_down / turn_into_series / monitor.

## API credential reality
The agent can draft the pull jobs now. Actual API pulling requires credentials/scopes:
- Instagram Graph API: account/media insights permissions.
- X API: post/media metrics scopes.
- LinkedIn Marketing APIs/member post statistics access.
Until those exist, use CSV/manual export ingestion without pretending metrics were pulled.
