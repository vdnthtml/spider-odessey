#!/usr/bin/env python3
"""Parse manual approval queue decisions into machine-readable memory.

Reads checkbox decisions from queue.md and writes decisions.json. Killed items are
also appended to local negative_memory.json so rejection becomes training data.
No posting or engagement action is performed.
"""
from __future__ import annotations

import argparse
import json
import re
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional

from persona_config import assert_content_ready, dated_dir, latest_dated_file, load_persona, normalize_persona_id, output_summary_persona
from v4_intelligence import append_negative_memory

REPO = Path(__file__).resolve().parents[1]


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def latest_queue_path(persona_id: str = "") -> Optional[Path]:
    return latest_dated_file("approval_queue", "queue.md", persona_id)


def checkbox_state(section: str, label: str) -> bool:
    return bool(re.search(rf"-\s*\[[xX]\]\s*{re.escape(label)}\b", section, flags=re.I))


def reason_from_section(section: str) -> str:
    m = re.search(r"(?:kill|decision)\s*reason\s*:\s*([^\n]+)", section, flags=re.I)
    if m:
        return m.group(1).strip().lower()
    m = re.search(r"reason\s*:\s*(generic|weak Ved fit|unknown entity|no social heat|too risky|boring|too newsy)", section, flags=re.I)
    if m:
        return m.group(1).strip().lower()
    if "generic" in section.lower():
        return "generic"
    return "unspecified"


def hook_from_section(section: str) -> str:
    m = re.search(r"###\s+4\.\s+Hook options\s*\n\s*1\.\s*([^\n]+)", section, flags=re.I)
    if m:
        return m.group(1).strip()
    m = re.search(r"1\.\s*([^\n]+)", section)
    return m.group(1).strip() if m else ""


def parse_queue_text(text: str) -> List[Dict[str, Any]]:
    sections = re.split(r"\n(?=##\s+\d+\.\s+)", text)
    decisions: List[Dict[str, Any]] = []
    for section in sections:
        heading = re.search(r"##\s+(\d+)\.\s+(.+)", section)
        if not heading:
            continue
        index = int(heading.group(1))
        topic = heading.group(2).strip()
        if checkbox_state(section, "Approve"):
            decision = "approve"
        elif checkbox_state(section, "Revise"):
            decision = "revise"
        elif checkbox_state(section, "Kill"):
            decision = "kill"
        else:
            m = re.search(r"\*\*Decision:\*\*\s*([^\n]+)", section, flags=re.I)
            decision_text = m.group(1).strip().lower() if m else ""
            decision = decision_text if decision_text in {"approve", "revise", "kill"} else "pending"
        decisions.append({
            "item_index": index,
            "topic": topic,
            "decision": decision,
            "reason": reason_from_section(section) if decision == "kill" else "",
            "hook": hook_from_section(section),
            "manual_only": True,
        })
    return decisions


def decisions_to_negative_memory(decisions: List[Dict[str, Any]], run_date: str, persona_id: str = "") -> List[Dict[str, Any]]:
    return [
        {
            "persona_id": persona_id or "legacy_ved",
            "date": run_date,
            "killed_topic": d.get("topic", ""),
            "killed_hook": d.get("hook", ""),
            "reason": d.get("reason") or "unspecified",
            "source": "approval_queue",
        }
        for d in decisions
        if d.get("decision") == "kill"
    ]


def output_path_for_queue(queue_path: Path, persona_id: str = "") -> Path:
    run_date = queue_path.parent.name
    return dated_dir("approval_queue", run_date, persona_id) / "decisions.json" if persona_id else queue_path.parent / "decisions.json"


def build(queue_path: Path, run_date: str = "", persona_id: str = "") -> Dict[str, Any]:
    text = queue_path.read_text(encoding="utf-8")
    date = run_date or queue_path.parent.name
    decisions = parse_queue_text(text)
    out_obj = {
        "generated_at": now_iso(),
        "date": date,
        "persona_id": persona_id or "legacy_ved",
        "source_file": str(queue_path),
        "manual_only": True,
        "decisions": decisions,
    }
    out = output_path_for_queue(queue_path, persona_id)
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(out_obj, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    negative = decisions_to_negative_memory(decisions, date, persona_id)
    neg_path = append_negative_memory(negative, persona_id) if negative else None
    result = {"date": date, "decisions": len(decisions), "kills": len(negative), "output": str(out), "negative_memory": str(neg_path) if neg_path else ""}
    result.update(output_summary_persona(persona_id))
    return result


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--input", default="", help="queue.md path")
    parser.add_argument("--date", default="")
    parser.add_argument("--persona", default="", help="Optional isolated persona id: ved, anish, jay")
    args = parser.parse_args()
    if args.persona:
        persona = load_persona(args.persona)
        assert_content_ready(persona)
    inp = Path(args.input) if args.input else latest_queue_path(args.persona)
    if inp is None:
        raise SystemExit("No queue.md found")
    if not inp.is_absolute():
        inp = REPO / inp
    print(json.dumps(build(inp, args.date, normalize_persona_id(args.persona)), indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
