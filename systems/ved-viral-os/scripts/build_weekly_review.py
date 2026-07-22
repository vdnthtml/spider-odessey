#!/usr/bin/env python3
"""Build weekly Ved Viral OS review from local decisions, publishing log, metrics, and hook bank.

This is v4 local learning before APIs. It does not post, schedule, DM, comment, or like.
"""
from __future__ import annotations

import argparse
import csv
import json
from collections import Counter, defaultdict
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, Iterable, List

from persona_config import assert_content_ready, load_persona, normalize_persona_id, output_summary_persona
from v4_intelligence import structural_virality_score, classify_performance

REPO = Path(__file__).resolve().parents[1]


def data_root(root: Path, persona_id: str = "") -> Path:
    return root / "data" / "personas" / persona_id if persona_id else root / "data"


def read_csv(path: Path) -> List[Dict[str, str]]:
    if not path.exists():
        return []
    with path.open(newline="", encoding="utf-8") as f:
        return [dict(row) for row in csv.DictReader(f)]


def read_json(path: Path) -> Dict[str, Any]:
    if not path.exists():
        return {}
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except Exception:
        return {}


def iter_metric_posts(base: Path) -> Iterable[Dict[str, Any]]:
    metrics_dir = base / "metrics"
    if not metrics_dir.exists():
        return []
    posts: List[Dict[str, Any]] = []
    for path in sorted(metrics_dir.glob("*/manual_metrics.json")):
        obj = read_json(path)
        for post in obj.get("posts", []):
            p = dict(post)
            p.setdefault("date", path.parent.name)
            posts.append(p)
    return posts


def iter_decisions(base: Path) -> Iterable[Dict[str, Any]]:
    qdir = base / "approval_queue"
    if not qdir.exists():
        return []
    out: List[Dict[str, Any]] = []
    for path in sorted(qdir.glob("*/decisions.json")):
        obj = read_json(path)
        for d in obj.get("decisions", []):
            dd = dict(d)
            dd.setdefault("date", obj.get("date") or path.parent.name)
            out.append(dd)
    return out


def join_metrics(published: List[Dict[str, str]], metrics: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    by_id = {str(m.get("content_package_id") or m.get("post_id") or ""): m for m in metrics}
    joined = []
    for row in published:
        cid = row.get("content_package_id", "")
        m = by_id.get(cid, {})
        score = structural_virality_score(m) if m else 0.0
        joined.append({**row, "metrics": m, "structural_virality_score": score, "recommendation": classify_performance(score)})
    return joined


def md_list(items: Iterable[str]) -> str:
    values = [x for x in items if x]
    return "\n".join(f"- {x}" for x in values) if values else "- None yet"


def build_review(root: Path, week: str, persona_id: str = "") -> Dict[str, Any]:
    base = data_root(root, persona_id)
    published = read_csv(base / "publishing" / "published_posts.csv")
    metrics = list(iter_metric_posts(base))
    decisions = list(iter_decisions(base))
    hook_bank = read_json(base / "memory" / "hook_bank.json")
    joined = join_metrics(published, metrics)

    best = sorted(joined, key=lambda x: x.get("structural_virality_score", 0), reverse=True)[:5]
    worst = sorted(joined, key=lambda x: x.get("structural_virality_score", 0))[:5]
    killed = [d for d in decisions if d.get("decision") == "kill"]
    approved = [d for d in decisions if d.get("decision") == "approve"]
    pillar_counts = Counter(row.get("pillar", "unknown") for row in published if row.get("pillar"))
    platform_scores: Dict[str, List[float]] = defaultdict(list)
    for row in joined:
        platform_scores[row.get("platform", "unknown")].append(float(row.get("structural_virality_score", 0)))
    platform_avg = {p: round(sum(vals) / len(vals), 4) for p, vals in platform_scores.items() if vals}
    winner_hooks = [h.get("hook", "") for h in hook_bank.get("hooks", []) if h.get("status") == "winner"]
    loser_hooks = [h.get("hook", "") for h in hook_bank.get("hooks", []) if h.get("status") == "loser"]

    lines = [
        f"# Weekly Viral Review — {week}",
        "",
        "Local v4 review. Uses manual publishing tracker, manual/API metrics when present, hook bank, approval decisions, and negative memory. No auto-posting or engagement.",
        "",
        "## Best topics",
    ]
    lines += [f"- {x.get('topic')} — Structural Virality Score {x.get('structural_virality_score')} — {x.get('recommendation')}" for x in best] or ["- None yet"]
    lines += ["", "## Worst topics"]
    lines += [f"- {x.get('topic')} — Structural Virality Score {x.get('structural_virality_score')} — {x.get('recommendation')}" for x in worst] or ["- None yet"]
    lines += [
        "", "## Best hooks", md_list(winner_hooks or [x.get("hook", "") for x in best]),
        "", "## Weak hooks", md_list(loser_hooks),
        "", "## Best platform", md_list([f"{p}: avg Structural Virality Score {s}" for p, s in sorted(platform_avg.items(), key=lambda kv: kv[1], reverse=True)]),
        "", "## Pillar performance", md_list([f"{p}: {c} tracked posts" for p, c in pillar_counts.items()]),
        "", "## Series to double down", md_list([x.get("pillar", "") for x in best if x.get("recommendation") in {"double_down", "turn_into_series"}]),
        "", "## Topics to kill", md_list([f"{d.get('topic')} — {d.get('reason', 'unspecified')}" for d in killed]),
        "", "## Approval decision stats", f"- Approved: {len(approved)}", f"- Killed: {len(killed)}", f"- Total decisions: {len(decisions)}",
        "", "## Next week's experiments",
        "- Repackage any high-save/high-share topic into a second format.",
        "- Turn winner hooks into variants before inventing new hooks.",
        "- Kill generic AI news unless source_quality + known_entity + Ved angle are all strong.",
        "- Add one manually curated target account per platform per day.",
    ]
    out = base / "reviews" / week / "weekly_review.md"
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text("\n".join(lines) + "\n", encoding="utf-8")
    result = {"week": week, "published_posts": len(published), "metrics_posts": len(metrics), "decisions": len(decisions), "output": str(out)}
    result.update(output_summary_persona(persona_id))
    return result


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--week", required=True, help="YYYY-WW")
    parser.add_argument("--persona", default="")
    args = parser.parse_args()
    if args.persona:
        persona = load_persona(args.persona)
        assert_content_ready(persona)
    print(json.dumps(build_review(REPO, args.week, normalize_persona_id(args.persona)), indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
