#!/usr/bin/env python3
"""Persona registry and isolation helpers for Ved Viral OS.

Default legacy runs remain Ved-compatible. Explicit --persona runs use isolated
persona folders under data/personas/<id>/ and block non-ready personas instead of
accidentally carrying Ved's dogma into them.
"""
from __future__ import annotations

import json
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Dict, List, Optional

REPO = Path(__file__).resolve().parents[1]
PERSONAS_DIR = REPO / "personas"
VALID_PERSONA_RE = set("abcdefghijklmnopqrstuvwxyz0123456789_-")


@dataclass(frozen=True)
class Persona:
    id: str
    display_name: str
    approval_owner: str
    content_status: str
    can_generate_content: bool
    uses_ved_dogma: bool
    voice_profile_path: str
    raw: Dict[str, Any]

    @property
    def is_ready(self) -> bool:
        return self.content_status == "active" and self.can_generate_content


def normalize_persona_id(persona_id: str) -> str:
    persona_id = (persona_id or "").strip().lower()
    if not persona_id:
        return ""
    if any(ch not in VALID_PERSONA_RE for ch in persona_id):
        raise ValueError(f"Invalid persona id: {persona_id!r}")
    return persona_id


def list_persona_ids() -> List[str]:
    if not PERSONAS_DIR.exists():
        return []
    return sorted(p.name for p in PERSONAS_DIR.iterdir() if (p / "persona.json").exists())


def load_persona(persona_id: str = "ved") -> Persona:
    pid = normalize_persona_id(persona_id) or "ved"
    path = PERSONAS_DIR / pid / "persona.json"
    if not path.exists():
        known = ", ".join(list_persona_ids()) or "none"
        raise FileNotFoundError(f"Persona {pid!r} not found at {path}. Known personas: {known}")
    data = json.loads(path.read_text(encoding="utf-8"))
    return Persona(
        id=data["id"],
        display_name=data.get("display_name", data["id"]),
        approval_owner=data.get("approval_owner", data.get("display_name", data["id"])),
        content_status=data.get("content_status", "onboarding_required"),
        can_generate_content=bool(data.get("can_generate_content", False)),
        uses_ved_dogma=bool(data.get("uses_ved_dogma", False)),
        voice_profile_path=data.get("voice_profile_path", ""),
        raw=data,
    )


def assert_content_ready(persona: Persona) -> None:
    if persona.is_ready:
        return
    required = persona.raw.get("onboarding_required_fields", [])
    required_text = "\n".join(f"- {item}" for item in required) if required else "- Fill persona profile and voice/memory files."
    raise SystemExit(
        f"Persona '{persona.id}' ({persona.display_name}) is not ready for content generation.\n"
        f"Status: {persona.content_status}; can_generate_content={persona.can_generate_content}.\n"
        "This is intentional isolation: do not reuse Ved's dogma, phrases, stories, metrics, endpoints, or accounts.\n"
        f"Required before activation:\n{required_text}"
    )


def persona_data_root(persona_id: str) -> Path:
    pid = normalize_persona_id(persona_id)
    if not pid:
        raise ValueError("persona_id is required for persona_data_root")
    return REPO / "data" / "personas" / pid


def dated_dir(kind: str, run_date: str, persona_id: str = "") -> Path:
    pid = normalize_persona_id(persona_id)
    if pid:
        return persona_data_root(pid) / kind / run_date
    return REPO / "data" / kind / run_date


def latest_dated_file(kind: str, filename: str, persona_id: str = "") -> Optional[Path]:
    pid = normalize_persona_id(persona_id)
    base = (persona_data_root(pid) / kind) if pid else (REPO / "data" / kind)
    candidates = sorted(base.glob(f"*/{filename}"), reverse=True) if base.exists() else []
    return candidates[0] if candidates else None


def approval_gate(persona: Persona) -> str:
    return (
        "DRAFT ONLY — no auto-posting, no auto-comments, no DMs, no likes, no reposts, "
        f"no fake engagement. {persona.approval_owner} must approve manually."
    )


def output_summary_persona(persona_id: str) -> Dict[str, str]:
    if not normalize_persona_id(persona_id):
        return {"persona_id": "legacy_ved", "data_scope": "legacy data/* Ved-compatible outputs"}
    persona = load_persona(persona_id)
    return {"persona_id": persona.id, "display_name": persona.display_name, "data_scope": f"data/personas/{persona.id}/*"}
