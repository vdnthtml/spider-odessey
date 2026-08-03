#!/usr/bin/env python3
"""Generate the deterministic H00 work-card projection from the Dystopia CSV."""

from __future__ import annotations

import argparse
import csv
import hashlib
import json
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[1]
DEFAULT_SOURCE = Path(
    "/Users/vedantswami/Projects/Dystopia/Dystopia/05_Data/"
    "ROI Agent Production Architecture/Hermes Work Packet Matrix - 2026-07-30.csv"
)
DEFAULT_OUTPUT = REPO_ROOT / "program" / "work-cards.json"
EXPECTED_FIELDS = (
    "card_id",
    "wave",
    "title",
    "dependencies",
    "parallel_group",
    "branch",
    "owned_paths",
    "prompt_path",
    "objective",
    "minimum_fixtures",
    "exit_gate",
    "external_authority",
    "receipt_name",
)


def sha256_bytes(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def load_rows(source: Path) -> tuple[bytes, list[dict[str, str]]]:
    source_bytes = source.read_bytes()
    text = source_bytes.decode("utf-8-sig")
    reader = csv.DictReader(text.splitlines())
    if tuple(reader.fieldnames or ()) != EXPECTED_FIELDS:
        raise ValueError(
            f"unexpected CSV fields: {reader.fieldnames!r}; expected {EXPECTED_FIELDS!r}"
        )
    rows = [dict(row) for row in reader]
    if not rows:
        raise ValueError("work-card CSV contains no rows")
    return source_bytes, rows


def build_manifest(source: Path) -> dict[str, object]:
    source_bytes, rows = load_rows(source)
    card_ids = {row["card_id"] for row in rows}
    cards: list[dict[str, object]] = []
    for row in rows:
        dependency_tokens = [
            token.strip() for token in row["dependencies"].split("|") if token.strip()
        ]
        card: dict[str, object] = {key: value for key, value in row.items()}
        card["card_dependencies"] = [token for token in dependency_tokens if token in card_ids]
        card["external_dependencies"] = [
            token for token in dependency_tokens if token not in card_ids
        ]
        cards.append(card)

    return {
        "schema_version": 1,
        "source_path": str(source),
        "source_sha256": sha256_bytes(source_bytes),
        "row_count": len(cards),
        "cards": cards,
    }


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser()
    parser.add_argument("--source", type=Path, default=DEFAULT_SOURCE)
    parser.add_argument("--output", type=Path, default=DEFAULT_OUTPUT)
    return parser.parse_args()


def main() -> int:
    args = parse_args()
    manifest = build_manifest(args.source)
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(
        json.dumps(manifest, indent=2, ensure_ascii=False) + "\n",
        encoding="utf-8",
    )
    print(
        "generated "
        f"{manifest['row_count']} cards from {args.source} -> {args.output} "
        f"(sha256={manifest['source_sha256']})"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
