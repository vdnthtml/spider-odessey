"""Generate immutable schemas, interfaces, fixture corpus, manifests, and documentation."""

from __future__ import annotations

import hashlib
import re
from collections import Counter
from pathlib import Path
from typing import Any

from .canonical import canonical_bytes, content_hash
from .fixture_oracle import build_all_fixtures
from .models import (
    MODEL_CLASSES,
    ConnectorCapabilityManifest,
    EventEnvelope,
    ModuleManifest,
    StrictLanguageModel,
)

CONTRACT_VERSION = "1.0.0"
CONTRACT_TAG = "contracts-v1.0.0-rc1"


def _json_bytes(value: Any) -> bytes:
    return canonical_bytes(value) + b"\n"


def _slug(name: str) -> str:
    return re.sub(r"(?<!^)(?=[A-Z])", "-", name).lower()


def _schema_models() -> list[type[StrictLanguageModel]]:
    return [
        *MODEL_CLASSES.values(),
        EventEnvelope,
        ModuleManifest,
        ConnectorCapabilityManifest,
    ]


def _plural_slug(name: str) -> str:
    slug = _slug(name)
    if slug.endswith("y"):
        return f"{slug[:-1]}ies"
    if slug.endswith(("s", "x", "z", "ch", "sh")):
        return f"{slug}es"
    return f"{slug}s"


def _openapi_document() -> dict[str, Any]:
    names = [
        *MODEL_CLASSES,
        ModuleManifest.MODEL_NAME,
        ConnectorCapabilityManifest.MODEL_NAME,
    ]
    components = {model.MODEL_NAME: model.json_schema() for model in _schema_models()}
    paths: dict[str, Any] = {}
    for name in names:
        path = f"/{_plural_slug(name)}"
        paths[path] = {
            "post": {
                "operationId": f"submit{name}",
                "summary": f"Transport validated {name}; no service behavior is implied.",
                "requestBody": {
                    "required": True,
                    "content": {
                        "application/json": {"schema": {"$ref": f"#/components/schemas/{name}"}}
                    },
                },
                "responses": {
                    "202": {
                        "description": "Contract accepted for downstream processing.",
                        "content": {
                            "application/json": {"schema": {"$ref": f"#/components/schemas/{name}"}}
                        },
                    },
                    "400": {"description": "Contract validation failed closed."},
                },
            }
        }
    return {
        "openapi": "3.1.0",
        "info": {
            "title": "Helixar ROI Agent OS Control-Plane Contract Transport",
            "version": CONTRACT_VERSION,
            "description": "Transport only; no service or provider action is implemented.",
        },
        "servers": [{"url": "fixture://control-plane", "description": "Non-network fixture URI"}],
        "paths": paths,
        "components": {"schemas": components},
    }


def _asyncapi_document() -> dict[str, Any]:
    schemas = {model.MODEL_NAME: model.json_schema() for model in _schema_models()}
    event_variants = []
    for name, model in MODEL_CLASSES.items():
        event_variants.append(
            {
                "allOf": [
                    {"$ref": "#/components/schemas/EventEnvelope"},
                    {
                        "type": "object",
                        "properties": {
                            "dataschema": {"const": model.json_schema()["$id"]},
                            "data": {"$ref": f"#/components/schemas/{name}"},
                        },
                    },
                ]
            }
        )
    return {
        "asyncapi": "3.0.0",
        "info": {
            "title": "Helixar ROI Agent OS Events",
            "version": CONTRACT_VERSION,
            "description": "Protocol-neutral events; no broker or publisher is implemented.",
        },
        "defaultContentType": "application/json",
        "channels": {
            "contractEvents": {
                "address": "tenant/{tenantId}/events",
                "parameters": {"tenantId": {"description": "Tenant isolation coordinate"}},
                "messages": {"contractEvent": {"$ref": "#/components/messages/ContractEvent"}},
            }
        },
        "operations": {
            "receiveContractEvents": {
                "action": "receive",
                "channel": {"$ref": "#/channels/contractEvents"},
                "messages": [{"$ref": "#/channels/contractEvents/messages/contractEvent"}],
            }
        },
        "components": {
            "messages": {
                "ContractEvent": {
                    "name": "ContractEvent",
                    "title": "CloudEvents-compatible ROI contract event",
                    "payload": {"oneOf": event_variants},
                }
            },
            "schemas": schemas,
        },
    }


def _reference_doc() -> str:
    lines = [
        "# Generated Contract Reference",
        "",
        f"Contract version: `{CONTRACT_VERSION}`",
        f"Candidate tag: `{CONTRACT_TAG}`",
        "",
        "All schemas are JSON Schema 2020-12, closed with `additionalProperties: false`,",
        "and require tenant, classification, PII, lawful-purpose, and retention labels.",
        "Nullable fields remain required so omission is distinct from an explicit null decision.",
        "",
        "| Model | Specific required fields |",
        "|---|---|",
    ]
    common = set(next(iter(MODEL_CLASSES.values())).FIELD_SPECS) - set(
        next(iter(MODEL_CLASSES.values())).json_schema()["properties"]
    )
    del common
    for model in _schema_models():
        fields = ", ".join(f"`{name}`" for name in model.FIELD_SPECS)
        lines.append(f"| {model.MODEL_NAME} | {fields} |")
    lines.extend(
        [
            "",
            "## Action transitions",
            "",
            "The exact v1 transitions are documented in `ACTION_STATE_MACHINE.md` and enforced by",
            "`roi_contracts.state_machine`. Undeclared jumps fail closed.",
            "",
            "## Human boundary",
            "",
            "Generated fixture expectations are schema/determinism candidates only. Every business",
            "verdict remains `PENDING_HUMAN_SIGNOFF` until Vedant Swami records an exact decision",
            "bound to the fixture-manifest hash.",
            "",
        ]
    )
    return "\n".join(lines)


def _versioning_doc() -> str:
    return """# Contract Versioning and Compatibility Policy

Version `1.0.0` uses semantic versioning and strict closed-object readers.

- Patch: documentation or constraints that cannot change accepted wire instances.
- Minor: additive capability only when every declared consumer can accept it; because v1 rejects
  unknown fields, a new wire property normally requires coordinated migration and is breaking.
- Major: removed/renamed fields, new required fields, type changes, enum narrowing, changed hash
  projection, altered state transitions, or loosened tenant/approval/economic safety semantics.

Every proposed change must compare current and proposed JSON Schemas. Breaking changes are rejected
unless a separately approved compatibility card supplies a new major version, migration fixtures,
affected-owner review, and a fresh accepted contract coordinate. Domain lanes may not change v1.
"""


def _serialization_doc() -> str:
    return """# Canonical Serialization and Content Hashes

The v1 canonical profile is UTF-8 JSON with lexicographically sorted object keys, no insignificant
whitespace, no ASCII escaping, deterministic RFC3339 UTC timestamps, decimal amounts encoded as
strings, and rejection of NaN/Infinity and naive datetimes. Arrays preserve order.

Content identifiers are `sha256:<lowercase hex>` over the canonical bytes. Action fingerprints hash
the tenant, connector, operation, target, payload, policy, grant, and approving
actor, economic cap, currency, and approval expiry. A changed field requires new authority.
"""


def _external_validation_doc() -> str:
    url = "https://raw.githubusercontent.com/asyncapi/spec-json-schemas/master/schemas/3.0.0.json"
    digest = (
        # pragma: allowlist nextline secret
        "1786a007ac00344a8f529e5a6fc5db786b0be6757e0b94a8b95a8a6a52b7fe9a"
    )
    return f"""# Independent External Interface Validation

The committed H01 candidate was independently checked with:

- `openapi-spec-validator 0.9.0` against `openapi/control-plane.v1.json`;
- `jsonschema 4.26.0` using `Draft7Validator` against the official AsyncAPI 3.0.0 schema.

Exact AsyncAPI schema source:

`{url}`

Expected downloaded schema SHA-256:

`{digest}`

Exact validation commands, run from the repository root:

```bash
curl -fsSL --max-time 120 {url} -o /tmp/asyncapi-3.0.0.schema.json
printf '%s  %s\\n' {digest} /tmp/asyncapi-3.0.0.schema.json | shasum -a 256 -c -
contracts/.venv/bin/python contracts/scripts/validate_external_interfaces.py \\
  --asyncapi-schema /tmp/asyncapi-3.0.0.schema.json
```

The project test suite also validates all 23 Draft 2020-12 schemas, every declared event payload,
all fixture records, and the OpenAPI document. Network access is not part of normal checks;
the official schema download is an independent release-evidence step only.
"""


def _state_machine_doc() -> str:
    return """# Action State Machine v1

```text
DISCOVERED -> VERIFIED -> PROPOSED -> APPROVED
APPROVED -> CANCELLED
APPROVED -> RESERVED -> EXECUTING
EXECUTING -> RETRY_WAIT -> EXECUTING
EXECUTING -> RECONCILING
EXECUTING -> ESCALATED
EXECUTING -> RECEIPTED -> OBSERVING
OBSERVING -> MEASURED | ROLLED_BACK | INCONCLUSIVE
```

`CANCELLED`, `ESCALATED`, `MEASURED`, `ROLLED_BACK`, and `INCONCLUSIVE` are terminal in v1.
`RECONCILING` deliberately has no outgoing v1 transition: H04 must introduce a compatible,
independently accepted resolution contract rather than inventing one here.
"""


def _readme_doc() -> str:
    return """# Helixar ROI Agent OS Shared Contracts v1

This directory is the H01-owned, fixture-only contract candidate. It contains strict Python models,
JSON Schemas, deterministic serialization/hashes, the action state machine, OpenAPI and
AsyncAPI transport interfaces, generated documentation, and 40 synthetic cross-domain fixtures.

Independent interface-validator coordinates are recorded in `docs/EXTERNAL_VALIDATION.md`.

It contains no service, workflow engine, database adapter, policy engine, provider connector, model
call, UI, domain detector, customer data, credential, external communication, spend, or deployment.

Run from the repository root:

```text
PYTHONPATH=contracts/python .venv/bin/python -m unittest discover -s contracts/tests -v
PYTHONPATH=contracts/python .venv/bin/python -m roi_contracts.generator --check
```

The candidate is not accepted or frozen until the H0-named human signs the exact fixture manifest.
"""


def expected_artifacts(root: Path) -> dict[str, bytes]:
    artifacts: dict[str, bytes] = {}
    for model in _schema_models():
        artifacts[f"jsonschema/v1/{_slug(model.MODEL_NAME)}.schema.json"] = _json_bytes(
            model.json_schema()
        )
    artifacts["openapi/control-plane.v1.json"] = _json_bytes(_openapi_document())
    artifacts["asyncapi/events.v1.json"] = _json_bytes(_asyncapi_document())

    fixtures = build_all_fixtures()
    fixture_entries: list[dict[str, Any]] = []
    for fixture in fixtures:
        relative = f"fixtures/cases/{fixture['fixture_id']}.json"
        artifacts[relative] = _json_bytes(fixture)
        fixture_entries.append(
            {
                "fixture_id": fixture["fixture_id"],
                "module_id": fixture["module_id"],
                "scenario": fixture["scenario"],
                "path": f"fixtures/cases/{fixture['fixture_id']}.json",
                "content_hash": content_hash(fixture),
                "business_verdict": "PENDING_HUMAN_SIGNOFF",
            }
        )
    module_counts = Counter(item["module_id"] for item in fixture_entries)
    fixture_manifest = {
        "manifest_version": CONTRACT_VERSION,
        "contract_version": CONTRACT_VERSION,
        "candidate_tag": CONTRACT_TAG,
        "fixture_count": len(fixture_entries),
        "module_counts": dict(sorted(module_counts.items())),
        "fixture_set_hash": content_hash(
            {item["fixture_id"]: item["content_hash"] for item in fixture_entries}
        ),
        "human_signoff": {
            "status": "PENDING_HUMAN_SIGNOFF",
            "required_approver": "Vedant Swami",
            "decision_id": None,
        },
        "fixtures": fixture_entries,
    }
    fixture_manifest_bytes = _json_bytes(fixture_manifest)
    artifacts["fixtures/fixture-manifest.v1.json"] = fixture_manifest_bytes
    fixture_manifest_digest = hashlib.sha256(fixture_manifest_bytes).hexdigest()
    artifacts["fixtures/fixture-manifest.v1.sha256"] = (
        f"{fixture_manifest_digest}  fixture-manifest.v1.json\n".encode()
    )

    artifacts["docs/REFERENCE.md"] = _reference_doc().encode()
    artifacts["docs/VERSIONING.md"] = _versioning_doc().encode()
    artifacts["docs/SERIALIZATION.md"] = _serialization_doc().encode()
    artifacts["docs/EXTERNAL_VALIDATION.md"] = _external_validation_doc().encode()
    artifacts["docs/ACTION_STATE_MACHINE.md"] = _state_machine_doc().encode()
    artifacts["README.md"] = _readme_doc().encode()

    artifact_hashes = {
        path: f"sha256:{hashlib.sha256(content).hexdigest()}"
        for path, content in sorted(artifacts.items())
        if not path.endswith(".sha256")
    }
    source_paths = [
        *sorted((root / "python").rglob("*.py")),
        *sorted((root / "scripts").rglob("*.py")),
        *sorted((root / "tests").rglob("*.py")),
        root / "Makefile",
        root / "pyproject.toml",
        root / "uv.lock",
    ]
    executable_sources = {
        str(path.relative_to(root)): f"sha256:{hashlib.sha256(path.read_bytes()).hexdigest()}"
        for path in source_paths
    }
    contract_manifest = {
        "contract_version": CONTRACT_VERSION,
        "candidate_tag": CONTRACT_TAG,
        "status": "CANDIDATE_PENDING_HUMAN_SIGNOFF",
        "fixture_manifest_hash": f"sha256:{fixture_manifest_digest}",
        "artifacts": artifact_hashes,
        "executable_sources": executable_sources,
    }
    contract_manifest_bytes = _json_bytes(contract_manifest)
    artifacts["contract-manifest.v1.json"] = contract_manifest_bytes
    contract_digest = hashlib.sha256(contract_manifest_bytes).hexdigest()
    artifacts["contract-manifest.v1.sha256"] = (
        f"{contract_digest}  contract-manifest.v1.json\n".encode()
    )
    return artifacts


def generate_all(root: Path) -> None:
    for relative, content in expected_artifacts(root).items():
        target = root / relative
        target.parent.mkdir(parents=True, exist_ok=True)
        if target.is_symlink() or root.resolve() not in target.resolve().parents:
            raise ValueError(f"refusing generated write outside contract root: {relative}")
        target.write_bytes(content)


def artifact_drift(root: Path) -> list[str]:
    drift: list[str] = []
    expected_by_path = expected_artifacts(root)
    for relative, expected in expected_by_path.items():
        target = root / relative
        if not target.is_file():
            drift.append(f"MISSING:{relative}")
        elif target.read_bytes() != expected:
            drift.append(f"CHANGED:{relative}")
    generated_directories = (
        root / "jsonschema" / "v1",
        root / "openapi",
        root / "asyncapi",
        root / "fixtures" / "cases",
        root / "docs",
    )
    expected_paths = set(expected_by_path)
    for directory in generated_directories:
        if not directory.exists():
            continue
        for path in directory.rglob("*"):
            if path.is_file() and path.name != ".gitkeep":
                relative = str(path.relative_to(root))
                if relative not in expected_paths:
                    drift.append(f"UNEXPECTED:{relative}")
    return sorted(drift)


def main() -> int:
    import argparse

    parser = argparse.ArgumentParser()
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    root = Path(__file__).resolve().parents[2]
    if args.check:
        drift = artifact_drift(root)
        for item in drift:
            print(item)
        return 1 if drift else 0
    generate_all(root)
    print(f"generated {len(expected_artifacts(root))} deterministic contract artifacts")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
