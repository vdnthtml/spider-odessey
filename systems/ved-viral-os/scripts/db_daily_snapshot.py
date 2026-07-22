#!/usr/bin/env python3
"""Export DB-backed daily memory snapshot for next Ved Viral OS run.

Output: data/snapshots/YYYY-MM-DD/db_snapshot.json
"""
from __future__ import annotations

import argparse
import json
import os
import sys
from pathlib import Path
from typing import Any, Dict, List

REPO = Path(__file__).resolve().parents[1]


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
    print("Missing DATABASE_URL or SUPABASE_DB_URL; cannot build DB snapshot.", file=sys.stderr)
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
            print("Missing psycopg driver. Install psycopg[binary] first.", file=sys.stderr)
            raise SystemExit(2)


def rows(cur: Any, sql: str, params: tuple = ()) -> List[Dict[str, Any]]:
    cur.execute(sql, params)
    names = [d[0] for d in cur.description]
    return [dict(zip(names, r)) for r in cur.fetchall()]


def scalar(cur: Any, sql: str, params: tuple = ()) -> Any:
    cur.execute(sql, params)
    row = cur.fetchone()
    return row[0] if row else None


def normalize(obj: Any) -> Any:
    if hasattr(obj, "isoformat"):
        return obj.isoformat()
    if isinstance(obj, list):
        return [normalize(x) for x in obj]
    if isinstance(obj, dict):
        return {str(k): normalize(v) for k, v in obj.items()}
    return obj


def build_snapshot(run_date: str) -> Dict[str, Any]:
    conn = connect(db_url())
    try:
        with conn:
            with conn.cursor() as cur:
                top_signals = rows(cur, """
                    select s.signal_external_id, s.topic, s.source, s.source_url, s.pillar, s.series,
                           coalesce(t.viral_relevance_score, s.score) as viral_relevance_score,
                           t.verdict, t.recommended_action,
                           s.payload
                    from signal_cards s
                    left join trend_diffusion_scores t
                      on t.run_date=s.run_date and t.signal_external_id=s.signal_external_id
                    where s.run_date=%s and coalesce(t.viral_relevance_score, s.score, 0) >= 0
                    order by coalesce(t.viral_relevance_score, s.score, 0) desc nulls last
                    limit 10
                """, (run_date,))
                approved_content = rows(cur, """
                    select item_index, signal_external_id, topic, approval_status, decision, payload
                    from approval_queue_items
                    where run_date=%s and lower(coalesce(approval_status, decision, '')) in ('approved','approve')
                    order by item_index
                """, (run_date,))
                killed_content = rows(cur, """
                    select item_index, signal_external_id, topic, approval_status, decision, payload
                    from approval_queue_items
                    where run_date=%s and lower(coalesce(approval_status, decision, '')) in ('killed','kill','rejected','reject')
                    order by item_index
                """, (run_date,))
                best_hooks = rows(cur, """
                    select platform, post_id, hook, topic, pillar, structural_virality_proxy, hook_score, platform_loop_score, classification
                    from manual_metrics_imports
                    where run_date=%s and hook is not null
                    order by structural_virality_proxy desc nulls last, hook_score desc nulls last
                    limit 10
                """, (run_date,))
                weak_hooks = rows(cur, """
                    select platform, post_id, hook, topic, pillar, structural_virality_proxy, hook_score, classification
                    from manual_metrics_imports
                    where run_date=%s and hook is not null and coalesce(structural_virality_proxy,0) < 0.01
                    order by structural_virality_proxy asc nulls first
                    limit 10
                """, (run_date,))
                platform_notes = rows(cur, """
                    select platform,
                           count(*) as posts,
                           avg(structural_virality_proxy) as avg_structural_virality_proxy,
                           avg(platform_loop_score) as avg_platform_loop_score,
                           avg(authority_score) as avg_authority_score
                    from manual_metrics_imports
                    where run_date=%s
                    group by platform
                    order by avg(platform_loop_score) desc nulls last
                """, (run_date,))
                target_accounts_touched = rows(cur, """
                    select platform, handle, display_name, category, relevance_reason, suggested_comment_angle, relationship_stage
                    from target_accounts
                    where last_seen_run_date=%s
                    order by platform, handle
                    limit 50
                """, (run_date,))
                content_pillar_performance = rows(cur, """
                    select platform, pillar, count(*) as posts,
                           avg(structural_virality_proxy) as avg_structural_virality_proxy,
                           avg(platform_loop_score) as avg_platform_loop_score,
                           avg(authority_score) as avg_authority_score
                    from manual_metrics_imports
                    where run_date=%s and pillar is not null
                    group by platform, pillar
                    order by avg(structural_virality_proxy) desc nulls last
                """, (run_date,))
                memory_updates = rows(cur, """
                    select platform, memory_type, memory_key, summary, confidence, score, payload
                    from memory_objects
                    where run_date=%s
                    order by score desc nulls last, updated_at desc
                    limit 50
                """, (run_date,))
                snapshot = normalize({
                    "date": run_date,
                    "top_signals": top_signals,
                    "approved_content": approved_content,
                    "killed_content": killed_content,
                    "best_hooks": best_hooks,
                    "weak_hooks": weak_hooks,
                    "platform_notes": platform_notes,
                    "target_accounts_touched": target_accounts_touched,
                    "content_pillar_performance": content_pillar_performance,
                    "memory_updates": memory_updates,
                })
                out = REPO / "data" / "snapshots" / run_date / "db_snapshot.json"
                out.parent.mkdir(parents=True, exist_ok=True)
                out.write_text(json.dumps(snapshot, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
                cur.execute(
                    """
                    insert into db_daily_snapshots(run_date, snapshot, output_path)
                    values (%s,%s::jsonb,%s)
                    on conflict (run_date)
                    do update set snapshot=excluded.snapshot, output_path=excluded.output_path, updated_at=now()
                    """,
                    (run_date, json.dumps(snapshot, ensure_ascii=False), str(out)),
                )
                return {"date": run_date, "output": str(out), "counts": {k: len(v) for k, v in snapshot.items() if isinstance(v, list)}}
    finally:
        conn.close()


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--date", required=True, help="YYYY-MM-DD")
    args = parser.parse_args()
    print(json.dumps(build_snapshot(args.date), indent=2, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
