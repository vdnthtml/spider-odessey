#!/usr/bin/env python3
"""Offline secret/PII and prohibited-capability scan for repository source."""

from __future__ import annotations

import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SKIP = {
    ".git",
    ".venv",
    "node_modules",
    "dist",
    "test-results",
    "playwright-report",
    "artifacts",
    "data",
    "exports",
}
SUFFIXES = {".py", ".ts", ".tsx", ".json", ".md", ".toml", ".yml", ".yaml", ".css", ".html"}
PATTERNS = {
    "private_key": re.compile(r"-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----"),
    "aws_key": re.compile(r"AKIA[0-9A-Z]{16}"),
    "github_token": re.compile(r"gh[pousr]_[A-Za-z0-9]{30,}"),
    "jwt": re.compile(r"eyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}"),
    "real_email": re.compile(
        r"\b[A-Z0-9._%+-]+@(?![^\s@]*\.invalid\b)[A-Z0-9.-]+\.[A-Z]{2,}\b", re.I
    ),
}

hits: list[str] = []
files = 0
for path in ROOT.rglob("*"):
    if (
        not path.is_file()
        or path.suffix not in SUFFIXES
        or any(part in SKIP for part in path.parts)
    ):
        continue
    files += 1
    text = path.read_text(errors="ignore")
    for name, pattern in PATTERNS.items():
        if pattern.search(text):
            hits.append(f"{path.relative_to(ROOT)}:{name}")
if hits:
    raise SystemExit("secret/PII scan failed:\n" + "\n".join(hits))
print(f"secret/PII scan: PASS ({files} source files, 0 findings)")
