"""Strict JSON Schema wire-compatibility checks for closed v1 contracts."""

from __future__ import annotations

from dataclasses import dataclass
from typing import Any


@dataclass(frozen=True)
class CompatibilityResult:
    compatible: bool
    breaking_changes: tuple[str, ...]


def _coordinate(path: str, name: str) -> str:
    return f"{path}.{name}" if path else name


def _compare_node(
    current: dict[str, Any],
    proposed: dict[str, Any],
    path: str,
    breaking: list[str],
) -> None:
    label = path or "$"
    if current.get("type") != proposed.get("type"):
        breaking.append(f"TYPE_CHANGED:{label}")
    if "const" in current and current.get("const") != proposed.get("const"):
        breaking.append(f"CONST_CHANGED:{label}")
    if current.get("pattern") != proposed.get("pattern"):
        if "pattern" in current or "pattern" in proposed:
            breaking.append(f"PATTERN_CHANGED:{label}")
    if current.get("format") != proposed.get("format"):
        if "format" in current or "format" in proposed:
            breaking.append(f"FORMAT_CHANGED:{label}")

    current_enum = current.get("enum")
    proposed_enum = proposed.get("enum")
    if not isinstance(current_enum, list) and isinstance(proposed_enum, list):
        breaking.append(f"ENUM_ADDED:{label}")
    elif isinstance(current_enum, list) and isinstance(proposed_enum, list):
        if not set(current_enum).issubset(set(proposed_enum)):
            breaking.append(f"ENUM_NARROWED:{label}")
    if not current.get("uniqueItems", False) and proposed.get("uniqueItems") is True:
        breaking.append(f"UNIQUE_ITEMS_ENABLED:{label}")

    for minimum in ("minimum", "minLength", "minItems"):
        before = current.get(minimum)
        after = proposed.get(minimum)
        if before is None and isinstance(after, (int, float)):
            breaking.append(f"CONSTRAINT_ADDED:{label}.{minimum}")
        elif isinstance(before, (int, float)) and isinstance(after, (int, float)):
            if after > before:
                breaking.append(f"CONSTRAINT_TIGHTENED:{label}.{minimum}")
    for maximum in ("maximum", "maxLength", "maxItems"):
        before = current.get(maximum)
        after = proposed.get(maximum)
        if before is None and isinstance(after, (int, float)):
            breaking.append(f"CONSTRAINT_ADDED:{label}.{maximum}")
        elif isinstance(before, (int, float)) and isinstance(after, (int, float)):
            if after < before:
                breaking.append(f"CONSTRAINT_TIGHTENED:{label}.{maximum}")

    current_properties = current.get("properties")
    proposed_properties = proposed.get("properties")
    if isinstance(current_properties, dict) and isinstance(proposed_properties, dict):
        for name, current_property in current_properties.items():
            coordinate = _coordinate(path, name)
            if name not in proposed_properties:
                breaking.append(f"PROPERTY_REMOVED:{coordinate}")
                continue
            proposed_property = proposed_properties[name]
            if not isinstance(current_property, dict) or not isinstance(proposed_property, dict):
                breaking.append(f"INVALID_PROPERTY:{coordinate}")
                continue
            _compare_node(current_property, proposed_property, coordinate, breaking)
        if current.get("additionalProperties") is False:
            for name in proposed_properties.keys() - current_properties.keys():
                breaking.append(f"PROPERTY_ADDED_TO_CLOSED_OBJECT:{_coordinate(path, name)}")

    current_required = set(current.get("required", []))
    proposed_required = set(proposed.get("required", []))
    for name in sorted(proposed_required - current_required):
        breaking.append(f"REQUIRED_FIELD_ADDED:{_coordinate(path, name)}")
    for name in sorted(current_required - proposed_required):
        breaking.append(f"REQUIRED_FIELD_REMOVED:{_coordinate(path, name)}")

    if current.get("additionalProperties") != proposed.get("additionalProperties"):
        if "additionalProperties" in current or "additionalProperties" in proposed:
            breaking.append(f"ADDITIONAL_PROPERTIES_CHANGED:{label}")

    current_items = current.get("items")
    proposed_items = proposed.get("items")
    if isinstance(current_items, dict) and isinstance(proposed_items, dict):
        _compare_node(current_items, proposed_items, f"{label}[]", breaking)


def compare_schemas(current: dict[str, Any], proposed: dict[str, Any]) -> CompatibilityResult:
    breaking: list[str] = []
    if not isinstance(current.get("properties"), dict):
        return CompatibilityResult(False, ("INVALID_PROPERTIES:current",))
    if not isinstance(proposed.get("properties"), dict):
        return CompatibilityResult(False, ("INVALID_PROPERTIES:proposed",))
    _compare_node(current, proposed, "", breaking)
    changes = tuple(sorted(set(breaking)))
    return CompatibilityResult(not changes, changes)
