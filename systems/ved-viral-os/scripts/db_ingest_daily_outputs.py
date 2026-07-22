#!/usr/bin/env python3
"""Ingest Ved Viral OS daily generated outputs into Supabase/Postgres.

Critical inputs:
- data/signals/YYYY-MM-DD/scored_signals.json
- data/content/YYYY-MM-DD/platform_packages.json

Optional inputs WARN, not crash:
- data/engagement/YYYY-MM-DD/linkedin_targets.json
- data/engagement/YYYY-MM-DD/x_targets.json
- data/metrics/YYYY-MM-DD/manual_metrics.json
- data/approval_queue/YYYY-MM-DD/queue.md

Idempotent: uses natural unique keys and upserts. No deletes.
"""
from __future__ import annotations

import argparse
import json
import os
import re
import sys
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, Iterable, List, Optional, Tuple

REPO = Path(__file__).resolve().parents[1]
CRITICAL = ["scored_signals", "platform_packages"]
OPTIONAL = ["linkedin_targets", "x_targets", "manual_metrics", "approval_queue"]


def load_dotenv() -> None:
    env_path = REPO / ".env"
    if not env_path.exists():
        return
    for raw in env_path.read_text(encoding="utf-8").splitlines():
        line = raw.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        key = key.strip()
        if key and key not in os.environ:
            os.environ[key] = value.strip().strip('"').strip("'")


def db_url() -> str:
    load_dotenv()
    value = os.environ.get("DATABASE_URL") or os.environ.get("SUPABASE_DB_URL")
    if value:
        return value
    print("FAIL: Missing DATABASE_URL or SUPABASE_DB_URL. Run db_apply_schema.py after setting DB env.", file=sys.stderr)
    raise SystemExit(2)


def connect(url: str) -> Any:
    try:
        import psycopg  # type: ignore
        return psycopg.connect(url)
    except ImportError:
        try:
            import psycopg2  # type: ignore
            return psycopg2.connect(url)
        except ImportError:
            print("FAIL: missing psycopg driver. Install psycopg[binary] in the active environment.", file=sys.stderr)
            raise SystemExit(2)


def j(obj: Any) -> str:
    return json.dumps(obj, ensure_ascii=False, default=str)


def load_json(path: Path) -> Any:
    return json.loads(path.read_text(encoding="utf-8"))


def file_map(run_date: str) -> Dict[str, Path]:
    return {
        "scored_signals": REPO / "data" / "signals" / run_date / "scored_signals.json",
        "platform_packages": REPO / "data" / "content" / run_date / "platform_packages.json",
        "linkedin_targets": REPO / "data" / "engagement" / run_date / "linkedin_targets.json",
        "x_targets": REPO / "data" / "engagement" / run_date / "x_targets.json",
        "manual_metrics": REPO / "data" / "metrics" / run_date / "manual_metrics.json",
        "approval_queue": REPO / "data" / "approval_queue" / run_date / "queue.md",
    }


def signal_external_id(row: Dict[str, Any]) -> str:
    return str(row.get("signal_id") or row.get("id") or row.get("topic") or "unknown")[:200]


def slug(value: str) -> str:
    text = re.sub(r"[^a-zA-Z0-9_@.-]+", "-", value.strip().lower()).strip("-")
    return text[:160] or "unknown"


def n(row: Dict[str, Any], key: str) -> float:
    try:
        return float(row.get(key) or 0)
    except Exception:
        return 0.0


def metric_scores(row: Dict[str, Any]) -> Dict[str, float]:
    views = max(n(row, "views"), 1.0)
    impressions = max(n(row, "impressions") or views, 1.0)
    comments = n(row, "comments")
    shares = n(row, "shares")
    saves = n(row, "saves")
    reposts = n(row, "reposts")
    quote_posts = n(row, "quote_posts")
    bookmarks = n(row, "bookmarks")
    profile_visits = n(row, "profile_visits")
    follows = n(row, "follows")
    dms = n(row, "dm_count") or n(row, "dms")
    high_intent = n(row, "high_intent_comments")
    likes = n(row, "likes")
    completion = n(row, "completion_rate")
    hold = n(row, "three_sec_hold_rate")
    engagement_rate = (likes + comments + shares + saves + reposts + quote_posts + bookmarks) / impressions
    structural = (shares + saves + reposts + quote_posts + bookmarks + high_intent + dms) / views
    share_rate = shares / views
    save_rate = saves / views
    comment_rate = comments / views
    follow_rate = follows / views
    profile_visit_rate = profile_visits / views
    platform = str(row.get("platform", "")).lower()
    if platform == "linkedin":
        loop = comment_rate * 30 + (reposts / views) * 25 + save_rate * 20 + profile_visit_rate * 15 + follow_rate * 10
    elif platform in {"instagram", "tiktok", "youtube_shorts"}:
        loop = hold * 20 + completion * 25 + share_rate * 25 + save_rate * 20 + follow_rate * 10
    elif platform in {"x", "twitter"}:
        loop = comment_rate * 25 + (reposts / views) * 20 + (quote_posts / views) * 20 + (bookmarks / views) * 15 + profile_visit_rate * 10 + (dms / views) * 10
    elif platform in {"company_page", "helixar_company_page", "linkedin_company"}:
        loop = follow_rate * 25 + (reposts / views) * 25 + high_intent / views * 25 + profile_visit_rate * 25
    else:
        loop = structural * 100
    hook_score = min(100.0, structural * 1000 + completion * 20 + hold * 20)
    authority_score = min(100.0, profile_visit_rate * 800 + follow_rate * 1200 + high_intent / views * 800)
    business_score = min(100.0, (high_intent + dms + profile_visits) / views * 1000)
    return {
        "engagement_rate": engagement_rate,
        "share_rate": share_rate,
        "save_rate": save_rate,
        "comment_rate": comment_rate,
        "follow_rate": follow_rate,
        "profile_visit_rate": profile_visit_rate,
        "structural_virality_proxy": structural,
        "hook_score": hook_score,
        "platform_loop_score": min(100.0, loop * 100),
        "authority_score": authority_score,
        "business_relevance_score": business_score,
    }


def classification(row: Dict[str, Any], scores: Dict[str, float]) -> str:
    views = n(row, "views")
    if views <= 0:
        return "monitor"
    if views < 1000 and (scores["save_rate"] + scores["share_rate"] >= 0.03):
        return "repackage"
    if views >= 1000 and scores["follow_rate"] < 0.002:
        return "weak_authority_signal"
    if scores["comment_rate"] >= 0.02 and scores["save_rate"] < 0.01:
        return "debate_content"
    if scores["save_rate"] >= 0.02 and n(row, "high_intent_comments") >= 2:
        return "expand_to_linkedin_thread"
    if scores["share_rate"] >= 0.02 and scores["comment_rate"] < 0.01:
        return "instagram_identity_post"
    if scores["structural_virality_proxy"] >= 0.05:
        return "double_down"
    if views < 200 and scores["structural_virality_proxy"] < 0.01:
        return "kill"
    return "monitor"


def upsert_signals(cur: Any, run_date: str, obj: Dict[str, Any]) -> int:
    rows = obj.get("scored_signals", [])
    sql = """
    insert into signal_cards(run_date, signal_external_id, topic, signal, source, source_type, source_url, status, score, final_priority, content_pillar, pillar, series, possible_hook, risk_level, payload)
    values (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s::jsonb)
    on conflict (run_date, signal_external_id) where run_date is not null and signal_external_id is not null
    do update set topic=excluded.topic, signal=excluded.signal, source=excluded.source, source_type=excluded.source_type, source_url=excluded.source_url,
      status=excluded.status, score=excluded.score, final_priority=excluded.final_priority, content_pillar=excluded.content_pillar,
      pillar=excluded.pillar, series=excluded.series, possible_hook=excluded.possible_hook, risk_level=excluded.risk_level, payload=excluded.payload, updated_at=now()
    """
    for row in rows:
        sid = signal_external_id(row)
        cur.execute(sql, (
            run_date, sid, row.get("topic"), row.get("summary") or row.get("surface_narrative"), row.get("source"), row.get("source_type"), row.get("source_url"),
            row.get("recommended_action") or row.get("status") or "captured", row.get("viral_relevance_score") or row.get("final_score"), row.get("priority"),
            row.get("pillar"), row.get("pillar"), row.get("series"), row.get("possible_hook"), row.get("risk_level"), j(row)
        ))
    return len(rows)


def upsert_trend_scores(cur: Any, run_date: str, obj: Dict[str, Any]) -> int:
    rows = obj.get("scored_signals", [])
    sql = """
    insert into trend_diffusion_scores(run_date, signal_external_id, topic, cross_platform_heat, audience_familiarity, ved_lens_fit, novel_angle_delta, debate_potential, business_relevance, timing_urgency, fluff_risk, viral_relevance_score, verdict, recommended_action, payload)
    values (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s::jsonb)
    on conflict (run_date, signal_external_id) where run_date is not null and signal_external_id is not null
    do update set topic=excluded.topic, cross_platform_heat=excluded.cross_platform_heat, audience_familiarity=excluded.audience_familiarity,
      ved_lens_fit=excluded.ved_lens_fit, novel_angle_delta=excluded.novel_angle_delta, debate_potential=excluded.debate_potential,
      business_relevance=excluded.business_relevance, timing_urgency=excluded.timing_urgency, fluff_risk=excluded.fluff_risk,
      viral_relevance_score=excluded.viral_relevance_score, verdict=excluded.verdict, recommended_action=excluded.recommended_action, payload=excluded.payload, updated_at=now()
    """
    for row in rows:
        scores = row.get("diffusion_scores", {}) or {}
        cur.execute(sql, (
            run_date, signal_external_id(row), row.get("topic"), scores.get("cross_platform_heat"), scores.get("audience_familiarity"), scores.get("ved_lens_fit"),
            scores.get("novel_angle_delta"), scores.get("debate_potential"), scores.get("business_relevance"), scores.get("timing_urgency"), scores.get("fluff_risk"),
            row.get("viral_relevance_score") or scores.get("viral_relevance_score"), row.get("trend_verdict"), row.get("recommended_action"), j(row)
        ))
    return len(rows)


def upsert_platform_packages(cur: Any, run_date: str, obj: Dict[str, Any]) -> Tuple[int, int, int]:
    items = obj.get("platform_packages", [])
    brief_sql = """
    insert into content_briefs(run_date, signal_external_id, topic, pillar, series, best_hook, approval_status, score, payload)
    values (%s,%s,%s,%s,%s,%s,'pending',%s,%s::jsonb)
    on conflict (run_date, signal_external_id) where run_date is not null and signal_external_id is not null
    do update set topic=excluded.topic, pillar=excluded.pillar, series=excluded.series, best_hook=excluded.best_hook, score=excluded.score, payload=excluded.payload, updated_at=now()
    """
    package_sql = """
    insert into platform_content_packages(run_date, signal_external_id, platform, content_type, platform_loop_target, loop_goal, hook_options, final_draft, visual_direction, caption, cta, expected_metric, approval_status, score, payload)
    values (%s,%s,%s,%s,%s,%s,%s::jsonb,%s,%s,%s,%s,%s,'pending',%s,%s::jsonb)
    on conflict (run_date, signal_external_id, platform) where run_date is not null and signal_external_id is not null and platform is not null
    do update set content_type=excluded.content_type, platform_loop_target=excluded.platform_loop_target, loop_goal=excluded.loop_goal, hook_options=excluded.hook_options,
      final_draft=excluded.final_draft, visual_direction=excluded.visual_direction, caption=excluded.caption, cta=excluded.cta, expected_metric=excluded.expected_metric,
      score=excluded.score, payload=excluded.payload, updated_at=now()
    """
    company_sql = """
    insert into company_page_content(run_date, signal_external_id, company_angle, draft, content_type, approval_status, payload)
    values (%s,%s,%s,%s,%s,'pending',%s::jsonb)
    on conflict (run_date, signal_external_id) where run_date is not null and signal_external_id is not null
    do update set company_angle=excluded.company_angle, draft=excluded.draft, content_type=excluded.content_type, payload=excluded.payload, updated_at=now()
    """
    package_count = 0
    company_count = 0
    for item in items:
        sid = str(item.get("signal_id"))
        packages = item.get("packages", {}) or {}
        hooks = packages.get("instagram", {}).get("hook_options") or packages.get("linkedin", {}).get("hook_options") or []
        cur.execute(brief_sql, (run_date, sid, item.get("topic"), item.get("pillar"), item.get("series"), hooks[0] if hooks else None, item.get("viral_relevance_score"), j(item)))
        for platform, package in packages.items():
            cur.execute(package_sql, (
                run_date, sid, package.get("platform") or platform, package.get("content_type") or "draft", package.get("platform_loop_target"), package.get("loop_goal"),
                j(package.get("hook_options") or []), package.get("final_draft"), package.get("visual_direction"), package.get("caption"), package.get("cta"),
                package.get("expected_metric"), item.get("viral_relevance_score"), j(package)
            ))
            package_count += 1
        company = packages.get("company_page")
        if company:
            cur.execute(company_sql, (run_date, sid, company.get("hook_options", [None])[0], company.get("final_draft") or "", company.get("content_type"), j(company)))
            company_count += 1
    return len(items), package_count, company_count


def upsert_targets(cur: Any, run_date: str, linkedin_obj: Optional[Dict[str, Any]], x_obj: Optional[Dict[str, Any]]) -> int:
    sql = """
    insert into target_accounts(platform, handle, display_name, category, relevance_reason, suggested_comment_angle, relationship_stage, last_seen_run_date, payload)
    values (%s,%s,%s,%s,%s,%s,%s,%s,%s::jsonb)
    on conflict (platform, handle)
    do update set display_name=excluded.display_name, category=excluded.category, relevance_reason=excluded.relevance_reason,
      suggested_comment_angle=excluded.suggested_comment_angle, relationship_stage=excluded.relationship_stage, last_seen_run_date=excluded.last_seen_run_date,
      payload=excluded.payload, updated_at=now()
    """
    count = 0
    for row in (linkedin_obj or {}).get("daily_engagement_targets", []):
        name = row.get("person") or "linkedin-target"
        cur.execute(sql, ("linkedin", slug(name), name, row.get("person"), row.get("reason"), row.get("suggested_comment_angle"), row.get("relationship_stage") or "observe", run_date, j(row)))
        count += 1
    reply_targets = ((x_obj or {}).get("daily_x_plan", {}) or {}).get("reply_targets", [])
    for row in reply_targets:
        name = row.get("community") or "x-target"
        cur.execute(sql, ("x", slug(name), name, row.get("community"), row.get("community"), row.get("suggested_reply_angle"), "observe", run_date, j(row)))
        count += 1
    return count


def upsert_approval_queue(cur: Any, run_date: str, queue_text: Optional[str], platform_obj: Dict[str, Any]) -> int:
    items = platform_obj.get("platform_packages", [])
    sql = """
    insert into approval_queue_items(run_date, item_index, signal_external_id, topic, approval_status, queue_markdown, payload)
    values (%s,%s,%s,%s,'pending',%s,%s::jsonb)
    on conflict (run_date, item_index)
    do update set signal_external_id=excluded.signal_external_id, topic=excluded.topic, queue_markdown=excluded.queue_markdown, payload=excluded.payload, updated_at=now()
    """
    for idx, item in enumerate(items, 1):
        cur.execute(sql, (run_date, idx, item.get("signal_id"), item.get("topic"), queue_text or "", j(item)))
    return len(items)


def upsert_metrics(cur: Any, run_date: str, metrics_obj: Optional[Dict[str, Any]]) -> int:
    if not metrics_obj:
        return 0
    rows = metrics_obj.get("rows", [])
    sql = """
    insert into manual_metrics_imports(run_date, metric_date, platform, account_type, post_id, content_package_id, url, content_type, pillar, series, topic, hook,
      views, impressions, reach, likes, comments, shares, saves, reposts, quote_posts, bookmarks, profile_visits, follows, dm_count, avg_watch_time,
      completion_rate, three_sec_hold_rate, high_intent_comments, engagement_rate, share_rate, save_rate, comment_rate, follow_rate, profile_visit_rate,
      structural_virality_proxy, hook_score, platform_loop_score, authority_score, business_relevance_score, classification, notes, payload)
    values (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s::jsonb)
    on conflict (run_date, platform, post_id)
    do update set metric_date=excluded.metric_date, account_type=excluded.account_type, content_package_id=excluded.content_package_id, url=excluded.url,
      content_type=excluded.content_type, pillar=excluded.pillar, series=excluded.series, topic=excluded.topic, hook=excluded.hook, views=excluded.views,
      impressions=excluded.impressions, reach=excluded.reach, likes=excluded.likes, comments=excluded.comments, shares=excluded.shares, saves=excluded.saves,
      reposts=excluded.reposts, quote_posts=excluded.quote_posts, bookmarks=excluded.bookmarks, profile_visits=excluded.profile_visits, follows=excluded.follows,
      dm_count=excluded.dm_count, avg_watch_time=excluded.avg_watch_time, completion_rate=excluded.completion_rate, three_sec_hold_rate=excluded.three_sec_hold_rate,
      high_intent_comments=excluded.high_intent_comments, engagement_rate=excluded.engagement_rate, share_rate=excluded.share_rate, save_rate=excluded.save_rate,
      comment_rate=excluded.comment_rate, follow_rate=excluded.follow_rate, profile_visit_rate=excluded.profile_visit_rate, structural_virality_proxy=excluded.structural_virality_proxy,
      hook_score=excluded.hook_score, platform_loop_score=excluded.platform_loop_score, authority_score=excluded.authority_score, business_relevance_score=excluded.business_relevance_score,
      classification=excluded.classification, notes=excluded.notes, payload=excluded.payload, updated_at=now()
    """
    for row in rows:
        scores = metric_scores(row)
        cls = row.get("classification") or classification(row, scores)
        post_id = str(row.get("post_id") or row.get("url") or row.get("hook") or f"row-{len(rows)}")[:200]
        cur.execute(sql, (
            run_date, row.get("date") or run_date, row.get("platform") or "unknown", row.get("account_type"), post_id, row.get("content_package_id"), row.get("url"),
            row.get("content_type"), row.get("pillar"), row.get("series"), row.get("topic"), row.get("hook"), n(row,"views"), n(row,"impressions"), n(row,"reach"),
            n(row,"likes"), n(row,"comments"), n(row,"shares"), n(row,"saves"), n(row,"reposts"), n(row,"quote_posts"), n(row,"bookmarks"),
            n(row,"profile_visits"), n(row,"follows"), n(row,"dm_count") or n(row,"dms"), n(row,"avg_watch_time") or n(row,"watch_time_sec"), n(row,"completion_rate"),
            n(row,"three_sec_hold_rate"), n(row,"high_intent_comments"), scores["engagement_rate"], scores["share_rate"], scores["save_rate"], scores["comment_rate"],
            scores["follow_rate"], scores["profile_visit_rate"], row.get("structural_virality_proxy") or row.get("structural_virality_score") or scores["structural_virality_proxy"],
            scores["hook_score"], scores["platform_loop_score"], scores["authority_score"], scores["business_relevance_score"], cls, row.get("notes"), j(row)
        ))
    return len(rows)


def upsert_memory(cur: Any, run_date: str, signals_obj: Dict[str, Any], metrics_obj: Optional[Dict[str, Any]]) -> int:
    sql = """
    insert into memory_objects(run_date, platform, memory_type, memory_key, summary, confidence, score, payload, last_updated)
    values (%s,%s,%s,%s,%s,%s,%s,%s::jsonb,now())
    on conflict (memory_type, memory_key) where memory_type is not null and memory_key is not null
    do update set run_date=excluded.run_date, platform=excluded.platform, summary=excluded.summary, confidence=excluded.confidence,
      score=excluded.score, payload=excluded.payload, last_updated=now(), updated_at=now()
    """
    count = 0
    for row in signals_obj.get("scored_signals", [])[:10]:
        sid = signal_external_id(row)
        summary = f"{row.get('topic')} — VRS {row.get('viral_relevance_score')}; angle: {row.get('why_ved_should_care') or row.get('ved_angle')}"
        cur.execute(sql, (run_date, None, "trend_memory", f"{run_date}:{sid}", summary, 0.7, row.get("viral_relevance_score"), j(row)))
        count += 1
    if metrics_obj:
        for row in metrics_obj.get("rows", []):
            hook = row.get("hook")
            if not hook:
                continue
            scores = metric_scores(row)
            kind = "best_hook" if scores["structural_virality_proxy"] >= 0.03 else "weak_hook"
            key = f"{row.get('platform')}:{hook}"[:200]
            summary = f"{kind}: {hook} on {row.get('platform')} scored SVP {scores['structural_virality_proxy']:.4f}."
            cur.execute(sql, (run_date, row.get("platform"), kind, key, summary, 0.8, scores["hook_score"], j({"row": row, "scores": scores})))
            count += 1
    return count


def update_ingestion_run(cur: Any, run_date: str, status: str, counts: Dict[str, int], warnings: List[str], payload: Dict[str, Any]) -> None:
    cur.execute(
        """
        insert into daily_ingestion_runs(run_date, status, counts, warnings, payload)
        values (%s,%s,%s::jsonb,%s::jsonb,%s::jsonb)
        on conflict (run_date)
        do update set status=excluded.status, counts=excluded.counts, warnings=excluded.warnings, payload=excluded.payload, updated_at=now()
        """,
        (run_date, status, j(counts), j(warnings), j(payload)),
    )


def db_count(cur: Any, table: str, run_date: str) -> int:
    cur.execute(f"select count(*) from {table} where run_date=%s", (run_date,))
    return int(cur.fetchone()[0])


def ingest(run_date: str) -> Dict[str, Any]:
    paths = file_map(run_date)
    missing_critical = [k for k in CRITICAL if not paths[k].exists()]
    if missing_critical:
        raise SystemExit(f"FAIL: missing critical files: {', '.join(str(paths[k]) for k in missing_critical)}")
    warnings = [f"WARN: optional file missing: {paths[k]}" for k in OPTIONAL if not paths[k].exists()]
    scored = load_json(paths["scored_signals"])
    packages = load_json(paths["platform_packages"])
    linkedin = load_json(paths["linkedin_targets"]) if paths["linkedin_targets"].exists() else None
    x_targets = load_json(paths["x_targets"]) if paths["x_targets"].exists() else None
    metrics = load_json(paths["manual_metrics"]) if paths["manual_metrics"].exists() else None
    queue_text = paths["approval_queue"].read_text(encoding="utf-8") if paths["approval_queue"].exists() else None
    url = db_url()
    conn = connect(url)
    counts: Dict[str, int] = {}
    try:
        with conn:
            with conn.cursor() as cur:
                counts["signal_cards_source"] = upsert_signals(cur, run_date, scored)
                counts["trend_diffusion_scores_source"] = upsert_trend_scores(cur, run_date, scored)
                brief_count, package_count, company_count = upsert_platform_packages(cur, run_date, packages)
                counts["content_briefs_source"] = brief_count
                counts["platform_content_packages_source"] = package_count
                counts["company_page_content_source"] = company_count
                counts["target_accounts_source"] = upsert_targets(cur, run_date, linkedin, x_targets)
                counts["approval_queue_items_source"] = upsert_approval_queue(cur, run_date, queue_text, packages)
                counts["manual_metrics_imports_source"] = upsert_metrics(cur, run_date, metrics)
                counts["memory_objects_written"] = upsert_memory(cur, run_date, scored, metrics)
                update_ingestion_run(cur, run_date, "ingested", counts, warnings, {"paths": {k: str(v) for k, v in paths.items()}})
                db_counts = {
                    "signal_cards_db": db_count(cur, "signal_cards", run_date),
                    "trend_diffusion_scores_db": db_count(cur, "trend_diffusion_scores", run_date),
                    "content_briefs_db": db_count(cur, "content_briefs", run_date),
                    "platform_content_packages_db": db_count(cur, "platform_content_packages", run_date),
                    "approval_queue_items_db": db_count(cur, "approval_queue_items", run_date),
                    "manual_metrics_imports_db": db_count(cur, "manual_metrics_imports", run_date),
                }
                counts.update(db_counts)
        return {"date": run_date, "status": "PASS", "counts": counts, "warnings": warnings}
    finally:
        conn.close()


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--date", required=True, help="YYYY-MM-DD")
    args = parser.parse_args()
    result = ingest(args.date)
    print(json.dumps(result, indent=2, ensure_ascii=False))
    # Strict count checks for core source -> DB tables.
    mismatches = []
    pairs = [
        ("signal_cards_source", "signal_cards_db"),
        ("trend_diffusion_scores_source", "trend_diffusion_scores_db"),
        ("content_briefs_source", "content_briefs_db"),
        ("platform_content_packages_source", "platform_content_packages_db"),
        ("approval_queue_items_source", "approval_queue_items_db"),
    ]
    if result["counts"].get("manual_metrics_imports_source", 0) > 0:
        pairs.append(("manual_metrics_imports_source", "manual_metrics_imports_db"))
    for src, db in pairs:
        if result["counts"].get(src, 0) != result["counts"].get(db, 0):
            # target/memory can be cumulative; these core run_date tables should match source counts.
            mismatches.append(f"{src}!={db}: {result['counts'].get(src)} vs {result['counts'].get(db)}")
    if mismatches:
        print("FAIL: DB count mismatch: " + "; ".join(mismatches), file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
