from __future__ import annotations

import hashlib
import json
import re
from datetime import datetime
from typing import Any
from urllib.parse import urlsplit

from .store import ENVIRONMENT_CLASSES


SCHEMA_VERSION = "2.0.0"
NO_MEDIA_MANIFEST = {"kind": "no_media", "media": []}

RFC3339_RE = re.compile(
    r"^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?(?:Z|[+-]\d{2}:\d{2})$"
)
X_URL_RE = re.compile(r"^https://x\.com/([A-Za-z0-9_]{1,15})/status/([0-9]+)$")
SHA256_RE = re.compile(r"^[0-9a-f]{64}$")


def hash_text(value: str) -> str:
    return hashlib.sha256(value.encode("utf-8")).hexdigest()


def hash_json(value: Any) -> str:
    raw = json.dumps(value, ensure_ascii=False, sort_keys=True, separators=(",", ":"))
    return hashlib.sha256(raw.encode("utf-8")).hexdigest()


def semantic_digest(payload: dict[str, Any], *excluded: str) -> str:
    ignored = {
        "id",
        "digest",
        "record_digest",
        "created_at",
        "_revision",
        "_recorded_at",
        *excluded,
    }
    return hash_json({key: value for key, value in payload.items() if key not in ignored})


def require_fields(payload: dict[str, Any], fields: tuple[str, ...]) -> None:
    missing = []
    for field in fields:
        value = payload.get(field)
        if value is None or value == [] or (isinstance(value, str) and not value.strip()):
            missing.append(field)
    if missing:
        raise ValueError(f"Missing required fields: {', '.join(missing)}")


def require_text(value: Any, field: str) -> str:
    if not isinstance(value, str) or not value.strip():
        raise ValueError(f"{field} must be non-empty after trimming")
    return value.strip()


def validate_environment(value: Any) -> str:
    if value not in ENVIRONMENT_CLASSES:
        raise ValueError("environment_class must be demo or real")
    return str(value)


def validate_timestamp(value: Any, field: str) -> str:
    if not isinstance(value, str) or not RFC3339_RE.fullmatch(value):
        raise ValueError(f"{field} must be strict RFC3339 with a timezone")
    normalized = value[:-1] + "+00:00" if value.endswith("Z") else value
    try:
        parsed = datetime.fromisoformat(normalized)
    except ValueError as exc:
        raise ValueError(f"{field} must be a valid RFC3339 timestamp") from exc
    if parsed.tzinfo is None or parsed.utcoffset() is None:
        raise ValueError(f"{field} must include a timezone")
    return value


def validate_sha256(value: Any, field: str) -> str:
    if not isinstance(value, str) or not SHA256_RE.fullmatch(value):
        raise ValueError(f"{field} must be a lowercase SHA-256 digest")
    return value


def parse_x_url(value: Any) -> tuple[str, str]:
    if not isinstance(value, str):
        raise ValueError("x_url must be a canonical X status URL")
    parts = urlsplit(value)
    if parts.query or parts.fragment or parts.username or parts.password or parts.port:
        raise ValueError("x_url must not include query, fragment, credentials, or port")
    match = X_URL_RE.fullmatch(value)
    if not match:
        raise ValueError("x_url must be https://x.com/<handle>/status/<numeric-id>")
    return match.group(1), match.group(2)


def validate_url_id(x_url: Any, platform_id: Any) -> str:
    _, parsed_id = parse_x_url(x_url)
    normalized = str(platform_id)
    if not normalized.isdigit() or normalized != parsed_id:
        raise ValueError("x_url status ID must exactly match x_post_id")
    return normalized


def number_or_none(value: Any, field: str) -> int | float | None:
    if value is None:
        return None
    if isinstance(value, bool) or not isinstance(value, (int, float)) or value < 0:
        raise ValueError(f"{field} must be a non-negative number or null")
    return value


def media_manifest(value: Any) -> dict[str, Any]:
    if value is None:
        raise ValueError(
            "media_manifest is required; use the canonical no_media manifest explicitly"
        )
    if not isinstance(value, dict):
        raise ValueError("media_manifest must be an object")
    if value.get("kind") == "no_media":
        if value != NO_MEDIA_MANIFEST:
            raise ValueError("no-media manifest must be explicit and canonical")
        return dict(NO_MEDIA_MANIFEST)
    items = value.get("media")
    if value.get("kind") != "media" or not isinstance(items, list) or not items:
        raise ValueError("media manifest requires kind=media and at least one item")
    for item in items:
        if not isinstance(item, dict):
            raise ValueError("media manifest items must be objects")
        require_fields(item, ("asset_id", "sha256", "mime_type"))
        validate_sha256(item["sha256"], "media item sha256")
    return value


def public_record(record: dict[str, Any]) -> dict[str, Any]:
    return {key: value for key, value in record.items() if not key.startswith("_")}
