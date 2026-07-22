#!/usr/bin/env python3
"""Import manual platform analytics CSV and compute Structural Virality Score.

Expected columns:
platform,post_id,date,views,shares,saves,reposts,quote_posts,high_intent_comments,dms,comments,likes,profile_visits,follows,completion_rate,watch_time_sec,topic,pillar,hook

Missing numeric columns default to 0. No API calls.
"""
from __future__ import annotations

import argparse
import csv
import json
from datetime import datetime, timezone
from pathlib import Path

from orchestrator_runner import REPO

NUMERIC_COLUMNS = [
    "views", "shares", "saves", "reposts", "quote_posts", "high_intent_comments", "dms",
    "comments", "likes", "profile_visits", "follows", "completion_rate", "watch_time_sec",
]


def num(row: dict, key: str) -> float:
    try:
        return float(row.get(key) or 0)
    except Exception:
        return 0.0


def classify(row: dict) -> str:
    views = max(num(row, "views"), 1)
    svs = row["structural_virality_score"]
    if views < 100 and svs < 0.01:
        return "kill"
    if views < 1000 and svs >= 0.03:
        return "repackage"
    if svs >= 0.05:
        return "double_down"
    if num(row, "high_intent_comments") >= 3:
        return "turn_into_series"
    return "monitor"


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("csv_path")
    parser.add_argument("--date", default="")
    args = parser.parse_args()
    path = Path(args.csv_path)
    rows = []
    with path.open(newline="", encoding="utf-8-sig") as handle:
        for raw in csv.DictReader(handle):
            row = dict(raw)
            for col in NUMERIC_COLUMNS:
                row[col] = num(row, col)
            views = max(float(row["views"]), 1.0)
            numerator = (
                float(row["shares"]) + float(row["saves"]) + float(row["reposts"]) +
                float(row["quote_posts"]) + float(row["high_intent_comments"]) + float(row["dms"])
            )
            row["structural_virality_score"] = round(numerator / views, 6)
            row["classification"] = classify(row)
            rows.append(row)
    run_date = args.date or datetime.now(timezone.utc).date().isoformat()
    out = REPO / "data" / "metrics" / run_date / "manual_metrics.json"
    out.parent.mkdir(parents=True, exist_ok=True)
    obj = {
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "date": run_date,
        "source_csv": str(path),
        "rows": rows,
        "summary": {
            "count": len(rows),
            "double_down": sum(1 for r in rows if r["classification"] == "double_down"),
            "repackage": sum(1 for r in rows if r["classification"] == "repackage"),
            "kill": sum(1 for r in rows if r["classification"] == "kill"),
        },
    }
    out.write_text(json.dumps(obj, indent=2, ensure_ascii=False) + "\n")
    print(json.dumps({"rows": len(rows), "output": str(out)}, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
