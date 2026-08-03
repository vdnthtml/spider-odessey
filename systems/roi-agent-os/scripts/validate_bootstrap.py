#!/usr/bin/env python3
"""Dependency-free H00 repository layout, mode, ownership, and DAG validator."""

from __future__ import annotations

import argparse
import hashlib
import json
import subprocess
from pathlib import Path
from typing import Any

REPO_ROOT = Path(__file__).resolve().parents[1]
EXPECTED_MODES = ("FIXTURE", "SANDBOX", "SHADOW", "CANARY", "LIVE")
EXPECTED_CARD_COUNT = 23
EXPECTED_DOMAIN_PATHS = (
    "domains/revenue-integrity",
    "domains/lead-recovery",
    "domains/partner-revenue",
    "domains/rfp-deal-desk",
    "domains/deal-resurrection",
    "domains/attribution-control",
    "domains/paid-media-recovery",
    "domains/lifecycle-retention",
    "domains/margin-guard",
    "domains/communication-safety",
)
EXPECTED_OWNERSHIP_AREAS = {
    "contracts",
    "platform",
    "policy",
    "connectors",
    "economics",
    "ui",
    "observability",
    "revenue-integrity",
    "lead-recovery",
    "partner-revenue",
    "rfp-deal-desk",
    "deal-resurrection",
    "attribution-control",
    "paid-media-recovery",
    "lifecycle-retention",
    "margin-guard",
    "communication-safety",
}
REQUIRED_FILES = (
    "AGENTS.md",
    "README.md",
    ".gitignore",
    ".editorconfig",
    "Makefile",
    "pyproject.toml",
    "docs/architecture-pointers.md",
    "docs/ownership.md",
    "docs/git-and-change-control.md",
    "program/environment-modes.json",
    "program/ownership.json",
    "program/work-cards.json",
    "scripts/generate_work_cards.py",
    "scripts/validate_bootstrap.py",
    "tests/test_bootstrap.py",
)
REQUIRED_DIRECTORIES = (
    "contracts/jsonschema",
    "contracts/openapi",
    "contracts/asyncapi",
    "contracts/fixtures",
    "apps/api",
    "apps/operator-ui",
    "apps/worker",
    "packages/control-plane",
    "packages/evidence",
    "packages/workflow-runtime",
    "packages/connector-sdk",
    "packages/connector-conformance",
    "packages/economics",
    "packages/observability",
    "packages/evaluation",
    "connectors",
    *EXPECTED_DOMAIN_PATHS,
    "policy",
    "fixtures",
    "evals",
    "infra",
    "runbooks",
    "docs",
    "program",
    "scripts",
    "tests",
)
REQUIRED_CARD_FIELDS = {
    "card_id",
    "dependencies",
    "owned_paths",
    "exit_gate",
    "branch",
    "card_dependencies",
    "external_dependencies",
}


def load_json(path: Path) -> dict[str, Any]:
    data = json.loads(path.read_text(encoding="utf-8"))
    if not isinstance(data, dict):
        raise ValueError(f"{path} must contain a JSON object")
    return data


def mode_transition_allowed(config: dict[str, Any], current: str, target: str) -> bool:
    modes = config.get("modes", {})
    transitions = config.get("authorized_transitions", {})
    if current not in modes or target not in modes:
        return False
    allowed_targets = transitions.get(current, [])
    return isinstance(allowed_targets, list) and target in allowed_targets


def validate_modes(config: dict[str, Any]) -> list[str]:
    errors: list[str] = []
    modes = config.get("modes")
    if not isinstance(modes, dict) or tuple(modes) != EXPECTED_MODES:
        errors.append(f"environment modes must be ordered exactly as {EXPECTED_MODES}")
        modes = modes if isinstance(modes, dict) else {}
    if config.get("default_mode") != "FIXTURE":
        errors.append("default_mode must be FIXTURE")
    if config.get("test_mode") != "FIXTURE":
        errors.append("test_mode must be FIXTURE")
    transitions = config.get("authorized_transitions")
    if not isinstance(transitions, dict) or set(transitions) != set(EXPECTED_MODES):
        errors.append("authorized_transitions must define every mode")
        transitions = transitions if isinstance(transitions, dict) else {}
    for current, targets in transitions.items():
        if not isinstance(targets, list) or any(target not in modes for target in targets):
            errors.append(f"transition targets for {current} must be known modes")
        if any(target != "FIXTURE" for target in targets if isinstance(target, str)):
            errors.append(f"current H0 cannot authorize transition from {current} into non-FIXTURE")
    if config.get("unknown_mode_policy") != "DENY":
        errors.append("unknown_mode_policy must be DENY")
    if config.get("unsupported_transition_policy") != "DENY":
        errors.append("unsupported_transition_policy must be DENY")
    return errors


def validate_work_card_manifest(manifest: dict[str, Any]) -> tuple[list[str], dict[str, int]]:
    errors: list[str] = []
    cards = manifest.get("cards")
    if not isinstance(cards, list):
        return ["work-card manifest cards must be a list"], {}
    if manifest.get("row_count") != len(cards):
        errors.append("work-card row_count does not match cards")
    if len(cards) != EXPECTED_CARD_COUNT:
        errors.append(f"expected {EXPECTED_CARD_COUNT} cards, found {len(cards)}")

    ids: list[str] = []
    for index, card in enumerate(cards):
        if not isinstance(card, dict):
            errors.append(f"card index {index} is not an object")
            continue
        missing = REQUIRED_CARD_FIELDS - set(card)
        if missing:
            errors.append(f"card index {index} is missing fields: {sorted(missing)}")
        card_id = card.get("card_id")
        if not isinstance(card_id, str) or not card_id:
            errors.append(f"card index {index} has invalid card_id")
            continue
        ids.append(card_id)
        for field in ("dependencies", "owned_paths", "exit_gate", "branch"):
            if not isinstance(card.get(field), str) or not card[field].strip():
                errors.append(f"card {card_id} has empty {field}")
    if len(ids) != len(set(ids)):
        errors.append("work-card IDs must be unique")

    card_by_id = {
        card["card_id"]: card
        for card in cards
        if isinstance(card, dict) and isinstance(card.get("card_id"), str)
    }
    card_ids = set(card_by_id)
    edge_count = 0
    external_gate_count = 0
    incoming: dict[str, set[str]] = {card_id: set() for card_id in card_ids}
    outgoing: dict[str, set[str]] = {card_id: set() for card_id in card_ids}

    for card_id, card in card_by_id.items():
        raw_tokens = [
            token.strip()
            for token in str(card.get("dependencies", "")).split("|")
            if token.strip()
        ]
        expected_card_dependencies = [token for token in raw_tokens if token in card_ids]
        expected_external_dependencies = [token for token in raw_tokens if token not in card_ids]
        if card.get("card_dependencies") != expected_card_dependencies:
            errors.append(f"card {card_id} card_dependencies do not preserve CSV dependencies")
        if card.get("external_dependencies") != expected_external_dependencies:
            errors.append(f"card {card_id} external_dependencies do not preserve CSV gates")
        external_gate_count += len(expected_external_dependencies)
        for dependency in expected_card_dependencies:
            if dependency == card_id:
                errors.append(f"card {card_id} depends on itself")
                continue
            incoming[card_id].add(dependency)
            outgoing[dependency].add(card_id)
            edge_count += 1

    ready = sorted(card_id for card_id, parents in incoming.items() if not parents)
    visited: list[str] = []
    while ready:
        card_id = ready.pop(0)
        visited.append(card_id)
        for child in sorted(outgoing[card_id]):
            incoming[child].discard(card_id)
            if not incoming[child] and child not in visited and child not in ready:
                ready.append(child)
                ready.sort()
    if len(visited) != len(card_ids):
        cycle_nodes = sorted(card_ids - set(visited))
        errors.append(f"work-card dependency graph contains a cycle: {cycle_nodes}")

    if card_by_id.get("H00", {}).get("external_dependencies") != ["human H0 decision"]:
        errors.append("H00 must preserve the external human H0 decision gate")
    if card_by_id.get("H01", {}).get("card_dependencies") != ["H00"]:
        errors.append("H01 must depend on H00")

    return errors, {
        "cards": len(cards),
        "edges": edge_count,
        "external_gates": external_gate_count,
    }


def validate_source_digest(manifest: dict[str, Any]) -> list[str]:
    source_value = manifest.get("source_path")
    expected_digest = manifest.get("source_sha256")
    if not isinstance(source_value, str) or not isinstance(expected_digest, str):
        return ["work-card source_path and source_sha256 must be strings"]
    source = Path(source_value)
    if not source.is_file():
        return [f"work-card source is missing: {source}"]
    actual_digest = hashlib.sha256(source.read_bytes()).hexdigest()
    if actual_digest != expected_digest:
        return ["work-card source digest differs; regenerate before continuing"]
    return []


def validate_ownership(config: dict[str, Any]) -> list[str]:
    errors: list[str] = []
    areas = config.get("areas")
    if not isinstance(areas, list):
        return ["ownership areas must be a list"]
    names: set[str] = set()
    for area in areas:
        if isinstance(area, dict) and isinstance(area.get("name"), str):
            names.add(area["name"])
    if names != EXPECTED_OWNERSHIP_AREAS:
        errors.append(
            "ownership areas mismatch: "
            f"missing={sorted(EXPECTED_OWNERSHIP_AREAS - names)}, "
            f"extra={sorted(names - EXPECTED_OWNERSHIP_AREAS)}"
        )
    if config.get("release_acceptance_owner") != "Vedant Swami":
        errors.append("release acceptance owner must remain Vedant Swami")
    contract_control = config.get("shared_contract_change_control", {})
    if not isinstance(contract_control, dict) or contract_control.get("owner") != "H01":
        errors.append("H01 must own shared contract change control")
    return errors


def git_root() -> str:
    result = subprocess.run(
        ["git", "rev-parse", "--show-toplevel"],
        cwd=REPO_ROOT,
        check=True,
        capture_output=True,
        text=True,
    )
    return result.stdout.strip()


def validate_repository() -> tuple[list[str], dict[str, int | str]]:
    errors: list[str] = []
    for relative in REQUIRED_FILES:
        if not (REPO_ROOT / relative).is_file():
            errors.append(f"missing required file: {relative}")
    for relative in REQUIRED_DIRECTORIES:
        if not (REPO_ROOT / relative).is_dir():
            errors.append(f"missing required directory: {relative}")

    try:
        root = git_root()
        root_path = Path(root).resolve()
        if root_path != REPO_ROOT and root_path not in REPO_ROOT.parents:
            errors.append(f"Git root mismatch: expected {REPO_ROOT} or a containing monorepo, found {root}")
        if root_path == Path.home().resolve():
            errors.append(f"implementation Git root must never be {Path.home().resolve()}")
    except (subprocess.CalledProcessError, FileNotFoundError) as exc:
        root = "UNKNOWN"
        errors.append(f"cannot resolve Git root: {exc}")

    summary: dict[str, int | str] = {"root": root}
    try:
        modes = load_json(REPO_ROOT / "program" / "environment-modes.json")
        errors.extend(validate_modes(modes))
    except (OSError, ValueError, json.JSONDecodeError) as exc:
        errors.append(f"cannot validate environment modes: {exc}")

    try:
        ownership = load_json(REPO_ROOT / "program" / "ownership.json")
        errors.extend(validate_ownership(ownership))
    except (OSError, ValueError, json.JSONDecodeError) as exc:
        errors.append(f"cannot validate ownership: {exc}")

    try:
        manifest = load_json(REPO_ROOT / "program" / "work-cards.json")
        manifest_errors, manifest_summary = validate_work_card_manifest(manifest)
        errors.extend(manifest_errors)
        errors.extend(validate_source_digest(manifest))
        summary.update(manifest_summary)
    except (OSError, ValueError, json.JSONDecodeError) as exc:
        errors.append(f"cannot validate work-card manifest: {exc}")

    summary["modes"] = len(EXPECTED_MODES)
    summary["default_mode"] = "FIXTURE"
    return errors, summary


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser()
    parser.add_argument(
        "--transition",
        nargs=2,
        metavar=("CURRENT", "TARGET"),
        help="check one mode transition against current H0 authority",
    )
    return parser.parse_args()


def main() -> int:
    args = parse_args()
    if args.transition:
        config = load_json(REPO_ROOT / "program" / "environment-modes.json")
        current, target = args.transition
        if mode_transition_allowed(config, current, target):
            print(f"ALLOW: {current}->{target}")
            return 0
        print(f"DENY: {current}->{target} (unsupported or unauthorized under current H0)")
        return 2

    errors, summary = validate_repository()
    if errors:
        for error in errors:
            print(f"ERROR: {error}")
        print(f"FAIL: {len(errors)} bootstrap validation error(s)")
        return 1
    print(
        "PASS: "
        f"root={summary['root']}; cards={summary['cards']}; edges={summary['edges']}; "
        f"external_gates={summary['external_gates']}; modes={summary['modes']}; "
        f"default={summary['default_mode']}"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
