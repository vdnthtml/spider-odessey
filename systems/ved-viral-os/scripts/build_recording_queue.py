#!/usr/bin/env python3
"""Build a manual recording queue from approved platform packages.

No posting/scheduling. Converts approved intelligence into a creator execution list.
"""
from __future__ import annotations

import argparse
import json
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional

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


def bullet_script(text: str, max_lines: int = 5) -> List[str]:
    lines = [x.strip(" -") for x in text.splitlines() if x.strip()]
    out: List[str] = []
    for line in lines:
        if len(line) > 140:
            line = line[:137].rstrip() + "..."
        out.append(line)
        if len(out) >= max_lines:
            break
    return out or ["Open with the hook.", "Name the surface narrative.", "Expose the hidden incentive.", "Say what to copy/ignore.", "Close with the core phrase."]


def select_items(packages: List[Dict[str, Any]], decisions: Dict[str, str]) -> List[Dict[str, Any]]:
    if not decisions:
        return packages[:5]
    approved = [p for p in packages if decisions.get(p.get("topic", "")) == "approve"]
    revised = [p for p in packages if decisions.get(p.get("topic", "")) == "revise"]
    return (approved + revised)[:5]


def build(packages_path: Path, decisions_path: Optional[Path] = None, persona_id: str = "") -> Dict[str, Any]:
    obj = load_json(packages_path)
    run_date = obj["date"]
    decisions_obj = load_json(decisions_path)
    dmap = decisions_map(decisions_obj)
    items = select_items(obj.get("platform_packages", []), dmap)
    lines = [
        f"# Recording Queue — {run_date}",
        "",
        "Manual recording only. Nothing posts from this file.",
        "",
        f"Record these {len(items)} videos today:",
    ]
    for i, item in enumerate(items, 1):
        pk = item.get("packages", {})
        ig = pk.get("instagram", {})
        hook = (ig.get("hook_options") or [item.get("topic", "")])[0]
        script = ig.get("final_draft", "")
        lines += [
            "",
            f"## {i}. {item.get('topic', '')}",
            f"Decision status: {dmap.get(item.get('topic', ''), 'unreviewed')}",
            f"Hook: {hook}",
            "5-bullet script:",
        ]
        lines += [f"- {b}" for b in bullet_script(script)]
        phrase = item.get("ved_phrase_check", {}).get("suggested_phrase") or item.get("ved_phrase_check", {}).get("inserted_phrase") or "Follow the incentive"
        router = item.get("content_type_router", {})
        fit = item.get("platform_fit", {})
        priority = ", ".join([p for p, _ in sorted(fit.items(), key=lambda kv: kv[1], reverse=True)[:3]]) if fit else "instagram, linkedin, x"
        lines += [
            f"Closing line: {phrase}",
            f"Platform priority: {priority}",
            f"Recommended format: {router.get('recommended_format', 'direct_camera')}",
            f"Visual setup: {item.get('visual_prompt') or ig.get('visual_direction', 'Direct camera, clean audio, strong captions.')}",
        ]
    out = dated_dir("recording", run_date, persona_id) / "recording_queue.md"
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text("\n".join(lines) + "\n", encoding="utf-8")
    result = {"date": run_date, "items": len(items), "output": str(out)}
    result.update(output_summary_persona(persona_id))
    return result


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--input", default="", help="platform_packages.json path")
    parser.add_argument("--decisions", default="", help="decisions.json path")
    parser.add_argument("--persona", default="", help="Optional isolated persona id")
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
