#!/usr/bin/env python3
"""Validate JSON artifacts under Ved Viral OS."""
import json
from pathlib import Path

root = Path(__file__).resolve().parents[1]
folders = ["schemas", "tests", "content_queue", "workflows"]
for folder in folders:
    for path in (root / folder).glob("*.json"):
        json.loads(path.read_text(encoding="utf-8"))
        print("ok", path.relative_to(root))
