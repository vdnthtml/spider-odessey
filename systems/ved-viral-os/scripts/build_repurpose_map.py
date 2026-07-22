#!/usr/bin/env python3
"""Build a manual repurpose map from approved content packages.

Creates the execution map only. It does not post or schedule anything.
"""
from __future__ import annotations

import argparse
import json
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, Optional

from persona_config import assert_content_ready, dated_dir, latest_dated_file, load_persona, normalize_persona_id, output_summary_persona

REPO = Path(__file__).resolve().parents[1]


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def load_json(path: Optional[Path]) -> Dict[str, Any]:
    if path and path.exists():
        return json.loads(path.read_text(encoding="utf-8"))
    return {}


def decisions_map(decisions_obj: Dict[str, Any]) -> Dict[str, str]:
    return {str(d.get("topic", "")).strip(): d.get("decision", "pending") for d in decisions_obj.get("decisions", [])}


def should_include(topic: str, decisions: Dict[str, str]) -> bool:
    if not decisions:
        return True
    return decisions.get(topic) in {"approve", "revise"}


def build(packages_path: Path, decisions_path: Optional[Path] = None, persona_id: str = "") -> Dict[str, Any]:
    obj = load_json(packages_path)
    run_date = obj["date"]
    dmap = decisions_map(load_json(decisions_path))
    repurpose = []
    for item in obj.get("platform_packages", []):
        topic = item.get("topic", "")
        if not should_include(topic, dmap):
            continue
        pk = item.get("packages", {})
        router = item.get("content_type_router", {})
        bridge = item.get("helixar_bridge", {})
        repurpose.append({
            "signal_id": item.get("signal_id", ""),
            "topic": topic,
            "decision": dmap.get(topic, "unreviewed"),
            "recommended_format": router.get("recommended_format", "direct_camera"),
            "assets": {
                "direct_camera_reel": pk.get("instagram", {}).get("final_draft", ""),
                "x_one_liner": pk.get("x", {}).get("final_draft", ""),
                "x_thread": pk.get("x", {}).get("thread", []),
                "linkedin_post": pk.get("linkedin", {}).get("final_draft", ""),
                "company_page_version": pk.get("company_page", {}).get("final_draft", "") if bridge.get("should_adapt", True) else "",
                "carousel": "Create carousel if format/framework-heavy or platform_fit.instagram/linkedin is high.",
            },
            "helixar_bridge": bridge,
            "manual_only": True,
        })
    out = dated_dir("repurposing", run_date, persona_id) / "repurpose_map.json"
    out.parent.mkdir(parents=True, exist_ok=True)
    out_obj = {"generated_at": now_iso(), "date": run_date, "persona_id": persona_id or "legacy_ved", "manual_only": True, "repurpose_items": repurpose}
    out.write_text(json.dumps(out_obj, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    result = {"date": run_date, "items": len(repurpose), "output": str(out)}
    result.update(output_summary_persona(persona_id))
    return result


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--input", default="", help="platform_packages.json path")
    parser.add_argument("--decisions", default="", help="decisions.json path")
    parser.add_argument("--persona", default="")
    args = parser.parse_args()
    if args.persona:
        persona = load_persona(args.persona)
        assert_content_ready(persona)
    inp = Path(args.input) if args.input else latest_dated_file("content", "platform_packages.json", args.persona)
    if inp is None:
        raise SystemExit("No platform_packages.json found")
    if not inp.is_absolute():
        inp = REPO / inp
    decisions = Path(args.decisions) if args.decisions else latest_dated_file("approval_queue", "decisions.json", args.persona)
    if decisions and not decisions.is_absolute():
        decisions = REPO / decisions
    print(json.dumps(build(inp, decisions, normalize_persona_id(args.persona)), indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
