from __future__ import annotations

import copy
import json
import unittest
from pathlib import Path
from typing import Any

from jsonschema.validators import validator_for
from openapi_spec_validator import validate as validate_openapi_official
from roi_contracts.compatibility import CompatibilityResult, compare_schemas
from roi_contracts.specs import validate_asyncapi_document, validate_openapi_document

ROOT = Path(__file__).resolve().parents[1]


class CompatibilityAndInterfaceTests(unittest.TestCase):
    def setUp(self) -> None:
        self.base_schema: dict[str, Any] = {
            "$schema": "https://json-schema.org/draft/2020-12/schema",
            "$id": "https://contracts.helixar.local/v1/example.schema.json",
            "type": "object",
            "additionalProperties": False,
            "properties": {
                "id": {"type": "string"},
                "status": {"type": "string", "enum": ["OPEN", "CLOSED"]},
            },
            "required": ["id", "status"],
        }

    def test_identical_schema_is_compatible(self) -> None:
        result = compare_schemas(self.base_schema, copy.deepcopy(self.base_schema))
        self.assertEqual(result, CompatibilityResult(compatible=True, breaking_changes=()))

    def test_required_or_property_removal_is_breaking(self) -> None:
        proposed = copy.deepcopy(self.base_schema)
        proposed["properties"].pop("status")
        proposed["required"].remove("status")
        result = compare_schemas(self.base_schema, proposed)
        self.assertFalse(result.compatible)
        self.assertIn("PROPERTY_REMOVED:status", result.breaking_changes)

    def test_new_required_field_is_breaking(self) -> None:
        proposed = copy.deepcopy(self.base_schema)
        proposed["properties"]["tenant"] = {"type": "string"}
        proposed["required"].append("tenant")
        result = compare_schemas(self.base_schema, proposed)
        self.assertIn("REQUIRED_FIELD_ADDED:tenant", result.breaking_changes)

    def test_type_or_enum_narrowing_is_breaking(self) -> None:
        proposed = copy.deepcopy(self.base_schema)
        proposed["properties"]["id"] = {"type": "integer"}
        proposed["properties"]["status"]["enum"] = ["OPEN"]
        result = compare_schemas(self.base_schema, proposed)
        self.assertIn("TYPE_CHANGED:id", result.breaking_changes)
        self.assertIn("ENUM_NARROWED:status", result.breaking_changes)

    def test_nested_constraints_and_closed_object_additions_are_breaking(self) -> None:
        current = copy.deepcopy(self.base_schema)
        current["properties"]["retention"] = {
            "type": "object",
            "additionalProperties": False,
            "properties": {"category": {"type": "string", "enum": ["SHORT", "EXTENDED"]}},
            "required": ["category"],
        }
        current["required"].append("retention")
        proposed = copy.deepcopy(current)
        proposed["properties"]["retention"]["properties"]["category"]["enum"] = ["SHORT"]
        proposed["properties"]["retention"]["properties"]["new_label"] = {"type": "string"}
        result = compare_schemas(current, proposed)
        self.assertIn("ENUM_NARROWED:retention.category", result.breaking_changes)
        self.assertIn(
            "PROPERTY_ADDED_TO_CLOSED_OBJECT:retention.new_label",
            result.breaking_changes,
        )

    def test_changed_const_or_pattern_is_breaking(self) -> None:
        current = copy.deepcopy(self.base_schema)
        current["properties"]["id"]["const"] = "fixed-id"
        current["properties"]["status"]["pattern"] = "^[A-Z]+$"
        proposed = copy.deepcopy(current)
        proposed["properties"]["id"]["const"] = "new-id"
        proposed["properties"]["status"]["pattern"] = "^OPEN$"
        result = compare_schemas(current, proposed)
        self.assertIn("CONST_CHANGED:id", result.breaking_changes)
        self.assertIn("PATTERN_CHANGED:status", result.breaking_changes)

    def test_added_constraints_format_enum_and_uniqueness_are_breaking(self) -> None:
        for field, value in (
            ("minLength", 2),
            ("format", "uuid"),
            ("enum", ["only"]),
        ):
            proposed = copy.deepcopy(self.base_schema)
            proposed["properties"]["id"][field] = value
            with self.subTest(field=field):
                self.assertFalse(compare_schemas(self.base_schema, proposed).compatible)
        proposed = copy.deepcopy(self.base_schema)
        proposed["properties"]["id"] = {"type": "array", "items": {"type": "string"}}
        current = copy.deepcopy(proposed)
        proposed["properties"]["id"]["uniqueItems"] = True
        self.assertFalse(compare_schemas(current, proposed).compatible)

    def test_checked_in_openapi_and_asyncapi_are_structurally_valid(self) -> None:
        openapi = json.loads((ROOT / "openapi" / "control-plane.v1.json").read_text())
        asyncapi = json.loads((ROOT / "asyncapi" / "events.v1.json").read_text())
        self.assertEqual(validate_openapi_document(openapi), [])
        self.assertEqual(validate_asyncapi_document(asyncapi), [])
        validate_openapi_official(openapi)
        for name, schema in openapi["components"]["schemas"].items():
            with self.subTest(schema=name):
                validator_for(schema).check_schema(schema)
        self.assertEqual(openapi["openapi"], "3.1.0")
        self.assertEqual(asyncapi["asyncapi"], "3.0.0")
        self.assertEqual(len(openapi["paths"]), 22)
        self.assertIn("/value-entries", openapi["paths"])
        variants = asyncapi["components"]["messages"]["ContractEvent"]["payload"]["oneOf"]
        self.assertEqual(len(variants), 20)

    def test_structural_validators_reject_malformed_operations(self) -> None:
        openapi = json.loads((ROOT / "openapi" / "control-plane.v1.json").read_text())
        malformed_openapi = copy.deepcopy(openapi)
        next(iter(malformed_openapi["paths"].values()))["post"]["responses"] = []
        self.assertTrue(validate_openapi_document(malformed_openapi))

        asyncapi = json.loads((ROOT / "asyncapi" / "events.v1.json").read_text())
        malformed_asyncapi = copy.deepcopy(asyncapi)
        malformed_asyncapi["operations"]["receiveContractEvents"] = {}
        self.assertTrue(validate_asyncapi_document(malformed_asyncapi))

    def test_interfaces_reference_versioned_contract_schemas(self) -> None:
        openapi = json.loads((ROOT / "openapi" / "control-plane.v1.json").read_text())
        asyncapi = json.loads((ROOT / "asyncapi" / "events.v1.json").read_text())
        encoded_openapi = json.dumps(openapi, sort_keys=True)
        encoded_asyncapi = json.dumps(asyncapi, sort_keys=True)
        for name in ("Case", "Decision", "ActionIntent", "Receipt", "Outcome", "ValueEntry"):
            self.assertIn(name, encoded_openapi)
        self.assertIn("EventEnvelope", encoded_asyncapi)
        self.assertIn("1.0.0", encoded_openapi)
        self.assertIn("1.0.0", encoded_asyncapi)
        for schema in openapi["components"]["schemas"].values():
            self.assertRegex(schema["$id"], r"/v1/[a-z0-9-]+\.schema\.json$")


if __name__ == "__main__":
    unittest.main()
