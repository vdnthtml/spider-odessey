"""Validate generated OpenAPI and AsyncAPI with independent external validators."""

from __future__ import annotations

import argparse
import hashlib
import json
from pathlib import Path
from typing import Any

from openapi_spec_validator import validate as validate_openapi

from jsonschema import Draft7Validator

ASYNCAPI_SCHEMA_SHA256 = (
    # pragma: allowlist nextline secret
    "1786a007ac00344a8f529e5a6fc5db786b0be6757e0b94a8b95a8a6a52b7fe9a"
)


def load_json(path: Path) -> dict[str, Any]:
    value = json.loads(path.read_text(encoding="utf-8"))
    if not isinstance(value, dict):
        raise ValueError(f"expected JSON object: {path}")
    return value


def validate_interfaces(contracts_root: Path, asyncapi_schema_path: Path) -> None:
    schema_bytes = asyncapi_schema_path.read_bytes()
    actual_digest = hashlib.sha256(schema_bytes).hexdigest()
    if actual_digest != ASYNCAPI_SCHEMA_SHA256:
        raise ValueError(
            "official AsyncAPI schema digest mismatch: "
            f"expected {ASYNCAPI_SCHEMA_SHA256}, got {actual_digest}"
        )

    openapi = load_json(contracts_root / "openapi" / "control-plane.v1.json")
    validate_openapi(openapi)

    asyncapi_schema = load_json(asyncapi_schema_path)
    asyncapi = load_json(contracts_root / "asyncapi" / "events.v1.json")
    validator = Draft7Validator(asyncapi_schema)
    errors = sorted(validator.iter_errors(asyncapi), key=lambda error: list(error.absolute_path))
    if errors:
        rendered = "; ".join(
            f"{'/'.join(map(str, error.absolute_path))}: {error.message}" for error in errors
        )
        raise ValueError(f"AsyncAPI validation failed: {rendered}")

    print(
        "EXTERNAL_INTERFACE_VALIDATION_OK "
        f"openapi_paths={len(openapi['paths'])} asyncapi_errors=0 "
        f"schema_sha256={actual_digest}"
    )


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--asyncapi-schema", type=Path, required=True)
    parser.add_argument(
        "--contracts-root",
        type=Path,
        default=Path(__file__).resolve().parents[1],
    )
    args = parser.parse_args()
    validate_interfaces(args.contracts_root.resolve(), args.asyncapi_schema.resolve())
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
