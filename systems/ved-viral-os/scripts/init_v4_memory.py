#!/usr/bin/env python3
"""Initialize local v4 memory files for publishing, hooks, and target accounts.

Creates empty local files only. No APIs, no posting, no engagement.
"""
from __future__ import annotations

import argparse
import json
from pathlib import Path

from persona_config import normalize_persona_id, output_summary_persona
from v4_intelligence import ensure_hook_bank, ensure_published_posts_csv, ensure_target_accounts_csv, append_negative_memory


def build(persona_id: str = "") -> dict:
    hook_bank = ensure_hook_bank(persona_id)
    publishing = ensure_published_posts_csv(persona_id)
    targets = ensure_target_accounts_csv(persona_id)
    negative = append_negative_memory([], persona_id)
    result = {
        "hook_bank": str(hook_bank),
        "published_posts": str(publishing),
        "target_accounts": str(targets),
        "negative_memory": str(negative),
    }
    result.update(output_summary_persona(persona_id))
    return result


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--persona", default="", help="Optional persona id; omit for legacy Ved-compatible files")
    args = parser.parse_args()
    print(json.dumps(build(normalize_persona_id(args.persona)), indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
