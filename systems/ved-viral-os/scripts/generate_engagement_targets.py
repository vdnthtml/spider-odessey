#!/usr/bin/env python3
"""Generate manual LinkedIn and X engagement target plans.

Outputs:
- data/engagement/YYYY-MM-DD/linkedin_targets.json
- data/engagement/YYYY-MM-DD/x_targets.json
No auto-commenting, no auto-DMs, no API calls.
"""
from __future__ import annotations

import argparse
import json
from datetime import datetime, timezone
from pathlib import Path
from typing import Optional

from orchestrator_runner import REPO
from persona_config import assert_content_ready, dated_dir, latest_dated_file, load_persona, normalize_persona_id, output_summary_persona
from v4_intelligence import ensure_target_accounts_csv, load_target_accounts

DEFAULT_LINKEDIN = [
    ("AI founder", "posts about agent workflows", "Add permission/auditability as the enterprise blocker", "observe"),
    ("GTM/operator", "talks about marketing coordination", "Add point about workflow memory vs more tools", "observe"),
    ("CMO/marketing leader", "discusses AI adoption", "Ask which coordination layer is still manual", "engage"),
    ("VC/investor", "posts funding narratives", "Add credibility-stack lens, not valuation worship", "observe"),
    ("B2B creator", "talks content systems", "Add structural virality / belief transfer angle", "engage"),
]
DEFAULT_X = [
    ("AI agents community", "reply with permission/auditability angle"),
    ("founder build-in-public", "reply with trust path vs feature path"),
    ("marketing ops", "reply with coordination layer thesis"),
    ("creator systems", "reply with content is belief transfer"),
    ("startup funding debate", "reply with artificial credibility lens"),
]


def latest_packages_path(persona_id: str = "") -> Optional[Path]:
    if persona_id:
        return latest_dated_file("content", "platform_packages.json", persona_id)
    candidates = sorted((REPO / "data" / "content").glob("*/platform_packages.json"), reverse=True)
    return candidates[0] if candidates else None


def build(input_path: Optional[Path], date: Optional[str], persona_id: str = "") -> dict:
    topics = []
    run_date = date
    if input_path and input_path.exists():
        obj = json.loads(input_path.read_text())
        run_date = obj["date"]
        topics = [p["topic"] for p in obj.get("platform_packages", [])[:5]]
    run_date = run_date or datetime.now(timezone.utc).date().isoformat()
    linkedin = [
        {"person": p, "reason": r, "suggested_comment_angle": a, "relationship_stage": s, "manual_only": True}
        for p, r, a, s in DEFAULT_LINKEDIN
    ]
    x_targets = [
        {"community": c, "suggested_reply_angle": a, "manual_only": True}
        for c, a in DEFAULT_X
    ]
    for topic in topics[:5]:
        linkedin.append({
            "person": "topic-specific LinkedIn poster",
            "reason": f"posting about {topic}",
            "suggested_comment_angle": "Add Ved lens: surface narrative → hidden incentive → what to copy/ignore",
            "relationship_stage": "observe",
            "manual_only": True,
        })
        x_targets.append({
            "community": "topic-specific X thread",
            "suggested_reply_angle": f"Use {topic} to test a sharper phrase; do not spam links.",
            "manual_only": True,
        })

    target_csv = ensure_target_accounts_csv(persona_id)
    curated_targets = load_target_accounts(persona_id)
    for row in curated_targets:
        platform = (row.get("platform") or "").lower()
        if platform == "linkedin":
            linkedin.insert(0, {
                "person": row.get("handle") or row.get("name") or "curated LinkedIn target",
                "reason": row.get("why_relevant", "manually curated target account"),
                "suggested_comment_angle": "Manual only: read the post, add a useful systems/incentive angle, never spam links.",
                "relationship_stage": row.get("relationship_stage", "observe"),
                "manual_only": True,
                "source": str(target_csv),
            })
        elif platform == "x":
            x_targets.insert(0, {
                "community": row.get("handle") or row.get("name") or "curated X target",
                "suggested_reply_angle": "Manual only: add a precise phrase or useful disagreement; no auto-DMs/comments.",
                "manual_only": True,
                "source": str(target_csv),
            })
    base = dated_dir("engagement", run_date, persona_id)
    base.mkdir(parents=True, exist_ok=True)
    li_obj = {
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "date": run_date,
        "persona_id": persona_id or "legacy_ved",
        "approval_gate": "manual engagement only; no auto-comments",
        "target_accounts_source": str(target_csv),
        "daily_engagement_targets": linkedin[:10],
    }
    x_obj = {
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "date": run_date,
        "persona_id": persona_id or "legacy_ved",
        "approval_gate": "manual replies only; no auto-DMs",
        "target_accounts_source": str(target_csv),
        "daily_x_plan": {
            "original_posts": 5,
            "threads": 1,
            "target_replies": 15,
            "communities": ["AI agents", "founders", "marketing ops", "creator systems"],
            "relationship_targets": 10,
            "reply_targets": x_targets[:15],
        },
    }
    (base / "linkedin_targets.json").write_text(json.dumps(li_obj, indent=2, ensure_ascii=False) + "\n")
    (base / "x_targets.json").write_text(json.dumps(x_obj, indent=2, ensure_ascii=False) + "\n")
    result = {"date": run_date, "outputs": {"linkedin_targets": str(base / "linkedin_targets.json"), "x_targets": str(base / "x_targets.json")}}
    result.update(output_summary_persona(persona_id))
    return result


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--input", default="", help="platform_packages.json path")
    parser.add_argument("--date", default="")
    parser.add_argument("--persona", default="", help="Optional isolated persona id")
    args = parser.parse_args()
    if args.persona:
        persona = load_persona(args.persona)
        assert_content_ready(persona)
    pid = normalize_persona_id(args.persona)
    inp = Path(args.input) if args.input else latest_packages_path(pid)
    if inp and not inp.is_absolute():
        inp = REPO / inp
    print(json.dumps(build(inp, args.date or None, pid), indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
