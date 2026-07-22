#!/usr/bin/env python3
"""Build manual approval queue from platform packages.

Output: data/approval_queue/YYYY-MM-DD/queue.md
"""
from __future__ import annotations

import argparse
import json
from pathlib import Path
from typing import Any, Dict, Optional

from orchestrator_runner import REPO
from persona_config import approval_gate, assert_content_ready, dated_dir, latest_dated_file, load_persona, output_summary_persona

APPROVAL_GATE = "DRAFT ONLY — no auto-posting, no auto-comments, no DMs, no likes, no reposts. Ved must approve manually."


def latest_packages_path() -> Optional[Path]:
    candidates = sorted((REPO / "data" / "content").glob("*/platform_packages.json"), reverse=True)
    return candidates[0] if candidates else None


def write_queue(obj: Dict[str, Any], persona_id: str = "") -> Path:
    run_date = obj["date"]
    obj_persona = obj.get("persona_id", "")
    effective_persona_id = persona_id or ("" if obj_persona == "legacy_ved" else obj_persona)
    persona = load_persona(effective_persona_id or "ved")
    if effective_persona_id:
        assert_content_ready(persona)
    gate = approval_gate(persona) if effective_persona_id else APPROVAL_GATE
    path = dated_dir("approval_queue", run_date, effective_persona_id) / "queue.md"
    path.parent.mkdir(parents=True, exist_ok=True)
    lines = [
        f"# Platform Loop Approval Queue — {run_date}",
        "",
        gate,
        "",
        "For each item choose: **approve / revise / kill**. Manual execution only.",
    ]
    for i, item in enumerate(obj["platform_packages"], 1):
        pk = item["packages"]
        li = pk["linkedin"]
        ig = pk["instagram"]
        x = pk["x"]
        company = pk["company_page"]
        risk = item["risk_check"]
        lines += [
            f"\n---\n\n## {i}. {item['topic']}",
            "",
            "**Decision:** approve / revise / kill",
            "",
            "### 1. Topic",
            item["topic"],
            "",
            "### 2. Why now",
            str(item.get("why_now", "")),
            "",
            "### 3. Ved angle",
            str(item.get("why_ved_should_talk", "")),
            "",
            "### 4. Hook options",
        ]
        for n, hook in enumerate(ig["hook_options"][:5], 1):
            lines.append(f"{n}. {hook}")
        lines += [
            "",
            "### 5. IG script",
            ig["final_draft"],
            "",
            "### 6. X post/thread",
            "**Post:**",
            x["final_draft"],
            "",
            "**Thread:**",
        ]
        for n, tweet in enumerate(x.get("thread", []), 1):
            lines.append(f"{n}/ {tweet}")
        lines += [
            "",
            "### 7. LinkedIn post",
            li["final_draft"],
            "",
            "### 8. Visual recommendation",
            f"- LinkedIn: {li['visual_direction']}",
            f"- Instagram: {ig['visual_direction']}",
            f"- X: {x['visual_direction']}",
            f"- Company page: {company['visual_direction']}",
        ]
        if item.get("visual_prompt"):
            lines.append(f"- Optional image prompt: {item['visual_prompt']}")
        lines += [
            "",
            "### 9. Risk check",
            f"- Risk level: {risk.get('risk_level', 'low')}",
            f"- Flags: {'; '.join(risk.get('flags', [])) if risk.get('flags') else 'None'}",
            f"- Proof links: {', '.join(risk.get('proof_links', [])) if risk.get('proof_links') else 'Verify before publishing'}",
            "- Constraints:",
        ]
        for constraint in risk.get("publishing_constraints", []):
            lines.append(f"  - {constraint}")
        lines += [
            "",
            "### 10. Approve / revise / kill",
            "- [ ] Approve",
            "- [ ] Revise",
            "- [ ] Kill",
            "",
            "### Company page adaptation",
            company["final_draft"],
        ]
    path.write_text("\n".join(lines) + "\n", encoding="utf-8")
    return path


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--input", default="", help="platform_packages.json path")
    parser.add_argument("--persona", default="", help="Optional isolated persona id: ved, anish, jay")
    args = parser.parse_args()
    if args.persona:
        persona = load_persona(args.persona)
        assert_content_ready(persona)
    inp = Path(args.input) if args.input else (latest_dated_file("content", "platform_packages.json", args.persona) if args.persona else latest_packages_path())
    if inp is None:
        raise SystemExit("No platform_packages.json found")
    if not inp.is_absolute():
        inp = REPO / inp
    obj = json.loads(inp.read_text())
    out = write_queue(obj, args.persona)
    result = {"date": obj["date"], "items": len(obj["platform_packages"]), "output": str(out)}
    effective = args.persona or ("" if obj.get("persona_id") == "legacy_ved" else obj.get("persona_id", ""))
    result.update(output_summary_persona(effective))
    print(json.dumps(result, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
