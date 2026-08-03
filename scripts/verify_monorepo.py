#!/usr/bin/env python3
"""Fast, dependency-free integrity gate for the public Spider Odessey monorepo."""

from __future__ import annotations

import json
import os
from pathlib import Path
import re
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]
MAX_TRACKED_BYTES = 50 * 1024 * 1024
FORBIDDEN_PARTS = {
    ".env",
    ".aws",
    ".ssh",
    "node_modules",
    ".venv",
    "__pycache__",
    ".pytest_cache",
    "test-results",
    "playwright-report",
}
FORBIDDEN_SUFFIXES = {".pem", ".p12", ".pfx", ".sqlite", ".sqlite3", ".db"}
SECRET_PATTERNS = {
    "private key": re.compile(rb"-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----"),
    "GitHub token": re.compile(rb"gh[pousr]_[A-Za-z0-9_]{30,}"),
    "AWS access key": re.compile(rb"AKIA[0-9A-Z]{16}"),
    "Google API key": re.compile(rb"AIza[0-9A-Za-z_-]{30,}"),
    "Slack token": re.compile(rb"xox[baprs]-[A-Za-z0-9-]{10,}"),
}


def tracked_files() -> list[Path]:
    result = subprocess.run(
        ["git", "ls-files", "-z"],
        cwd=ROOT,
        check=True,
        capture_output=True,
    )
    return [ROOT / os.fsdecode(item) for item in result.stdout.split(b"\0") if item]


def main() -> int:
    errors: list[str] = []
    counts = {"files": 0, "json": 0, "python": 0, "symlinks": 0, "bytes": 0}

    for path in tracked_files():
        counts["files"] += 1
        relative = path.relative_to(ROOT)
        parts = set(relative.parts)
        if parts & FORBIDDEN_PARTS:
            errors.append(f"forbidden tracked path: {relative}")
            continue
        if path.suffix.lower() in FORBIDDEN_SUFFIXES:
            errors.append(f"forbidden tracked runtime/secret file: {relative}")
            continue
        if path.is_symlink():
            counts["symlinks"] += 1
            resolved = path.resolve()
            if ROOT not in resolved.parents:
                errors.append(f"symlink escapes repository: {relative} -> {os.readlink(path)}")
            continue
        if not path.is_file():
            errors.append(f"tracked path is not a regular file: {relative}")
            continue

        size = path.stat().st_size
        counts["bytes"] += size
        if size > MAX_TRACKED_BYTES:
            errors.append(f"tracked file exceeds 50 MiB: {relative} ({size} bytes)")
            continue
        data = path.read_bytes()

        for label, pattern in SECRET_PATTERNS.items():
            if pattern.search(data):
                errors.append(f"possible {label}: {relative}")

        if path.suffix == ".json":
            counts["json"] += 1
            try:
                json.loads(data)
            except (UnicodeDecodeError, json.JSONDecodeError) as exc:
                errors.append(f"invalid JSON: {relative}: {exc}")
        elif path.suffix == ".py":
            counts["python"] += 1
            try:
                compile(data, str(relative), "exec")
            except (SyntaxError, ValueError, TypeError) as exc:
                errors.append(f"invalid Python: {relative}: {exc}")

    if errors:
        print("Spider Odessey verification: FAIL", file=sys.stderr)
        for error in errors:
            print(f"- {error}", file=sys.stderr)
        return 1

    print(
        "Spider Odessey verification: PASS "
        f"files={counts['files']} json={counts['json']} python={counts['python']} "
        f"symlinks={counts['symlinks']} bytes={counts['bytes']}"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
