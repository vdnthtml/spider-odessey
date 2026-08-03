from __future__ import annotations

import math
import unittest
from datetime import UTC, datetime

from roi_contracts.canonical import canonical_bytes, content_hash
from roi_contracts.models import (
    MODEL_CLASSES,
    PYDANTIC_MODEL_CLASSES,
    ContractValidationError,
    EventEnvelope,
    action_binding_projection,
    sample_record,
)


class ContractModelTests(unittest.TestCase):
    def test_all_canonical_models_round_trip(self) -> None:
        self.assertEqual(len(MODEL_CLASSES), 20)
        for name, model_type in MODEL_CLASSES.items():
            with self.subTest(model=name):
                source = sample_record(name)
                model = model_type.from_dict(source)
                self.assertEqual(model.to_dict(), source)
                self.assertEqual(model_type.from_json(model.to_json()), model)

    def test_all_canonical_models_have_pydantic_v2_facades(self) -> None:
        self.assertEqual(
            set(MODEL_CLASSES),
            set(PYDANTIC_MODEL_CLASSES)
            - {
                "EventEnvelope",
                "ModuleManifest",
                "ConnectorCapabilityManifest",
            },
        )
        for name, model_type in MODEL_CLASSES.items():
            with self.subTest(model=name):
                model = PYDANTIC_MODEL_CLASSES[name].model_validate(sample_record(name))
                self.assertEqual(
                    model.model_dump(), model_type.from_dict(sample_record(name)).to_dict()
                )

    def test_direct_construction_and_nonstandard_json_fail_closed(self) -> None:
        with self.assertRaises(ContractValidationError):
            MODEL_CLASSES["Tenant"]({})
        for payload in ('{"id": NaN}', '{"id": "first", "id": "second"}'):
            with self.subTest(payload=payload):
                with self.assertRaises(ContractValidationError):
                    MODEL_CLASSES["Tenant"].from_json(payload)

    def test_unknown_fields_are_rejected(self) -> None:
        source = sample_record("Tenant")
        source["unexpected"] = True
        with self.assertRaisesRegex(ContractValidationError, "unknown field"):
            MODEL_CLASSES["Tenant"].from_dict(source)

    def test_required_fields_are_rejected_when_missing(self) -> None:
        source = sample_record("Actor")
        source.pop("tenant_id")
        with self.assertRaisesRegex(ContractValidationError, "required field"):
            MODEL_CLASSES["Actor"].from_dict(source)

    def test_tenant_classification_and_retention_are_required(self) -> None:
        for field in ("tenant_id", "classification", "retention"):
            source = sample_record("Observation")
            source.pop(field)
            with self.subTest(field=field):
                with self.assertRaises(ContractValidationError):
                    MODEL_CLASSES["Observation"].from_dict(source)

    def test_event_envelope_requires_event_and_observed_time_and_lineage(self) -> None:
        source = EventEnvelope.sample().to_dict()
        expected = {
            "tenantid",
            "correlationid",
            "causationid",
            "dataschema",
            "schemaversion",
            "classification",
            "time",
            "observedtime",
            "retention",
            "pii",
        }
        self.assertTrue(expected.issubset(source))
        for field in expected:
            invalid = dict(source)
            invalid.pop(field)
            with self.subTest(field=field):
                with self.assertRaises(ContractValidationError):
                    EventEnvelope.from_dict(invalid)

    def test_event_payload_and_tenant_are_bound_to_declared_dataschema(self) -> None:
        invalid_payload = EventEnvelope.sample().to_dict()
        invalid_payload["data"].pop("id")
        with self.assertRaisesRegex(ContractValidationError, "dataschema"):
            EventEnvelope.from_dict(invalid_payload)

        wrong_tenant = EventEnvelope.sample().to_dict()
        wrong_tenant["data"]["tenant_id"] = "tenant-fixture-other"
        with self.assertRaisesRegex(ContractValidationError, "tenantid"):
            EventEnvelope.from_dict(wrong_tenant)

    def test_action_state_is_restricted_to_the_exact_v1_state_set(self) -> None:
        intent = sample_record("ActionIntent")
        intent["state"] = "UNDECLARED_STATE"
        with self.assertRaisesRegex(ContractValidationError, "enum"):
            MODEL_CLASSES["ActionIntent"].from_dict(intent)

    def test_derived_receipt_window_outcome_and_attribution_hashes_fail_closed(self) -> None:
        mutations = (
            ("Receipt", "receipt_fingerprint"),
            ("OutcomeWindow", "window_hash"),
            ("Outcome", "outcome_fingerprint"),
            ("AttributionClaim", "claim_fingerprint"),
        )
        for model_name, field in mutations:
            with self.subTest(model=model_name, field=field):
                record = sample_record(model_name)
                record[field] = "sha256:" + "0" * 64
                with self.assertRaisesRegex(ContractValidationError, "mismatch|does not match"):
                    MODEL_CLASSES[model_name].from_dict(record)

    def test_grant_and_receipt_hashes_bind_security_relevant_fields(self) -> None:
        grant = sample_record("CapabilityGrant")
        grant["operation"] = "DELETE"
        with self.assertRaisesRegex(ContractValidationError, "grant_hash"):
            MODEL_CLASSES["CapabilityGrant"].from_dict(grant)

        for field, value in (("provider_object_version", "9"), ("status", "FAILED")):
            receipt = sample_record("Receipt")
            receipt[field] = value
            with self.subTest(field=field):
                with self.assertRaisesRegex(ContractValidationError, "receipt_fingerprint"):
                    MODEL_CLASSES["Receipt"].from_dict(receipt)

    def test_outcome_fingerprint_binds_every_outcome_field(self) -> None:
        mutations = (
            ("metric", "tampered_metric"),
            ("value", "999"),
            ("source_record_id", "source-record-tampered"),
            ("cohort_id", "cohort-tampered"),
            ("quality_flags", ["TAMPERED"]),
            ("status", "INVALIDATED"),
        )
        for field, value in mutations:
            outcome = sample_record("Outcome")
            outcome[field] = value
            with self.subTest(field=field):
                with self.assertRaisesRegex(ContractValidationError, "outcome_fingerprint"):
                    MODEL_CLASSES["Outcome"].from_dict(outcome)

    def test_caps_secret_refs_and_pii_labels_fail_closed(self) -> None:
        intent = sample_record("ActionIntent")
        intent["economic_cap"] = "-1.00"
        intent["action_fingerprint"] = content_hash(action_binding_projection(intent))
        with self.assertRaisesRegex(ContractValidationError, "pattern"):
            MODEL_CLASSES["ActionIntent"].from_dict(intent)

        connector = sample_record("ConnectorInstallation")
        connector["secret_ref"] = "raw-password-value"  # pragma: allowlist secret
        with self.assertRaisesRegex(ContractValidationError, "pattern"):
            MODEL_CLASSES["ConnectorInstallation"].from_dict(connector)

        observation = sample_record("Observation")
        observation["pii"] = ["NONE", "SENSITIVE"]
        with self.assertRaisesRegex(ContractValidationError, "NONE"):
            MODEL_CLASSES["Observation"].from_dict(observation)

    def test_equivalent_expiry_instants_share_action_fingerprint(self) -> None:
        first = sample_record("ActionIntent")
        second = sample_record("ActionIntent")
        second["approval_expires_at"] = "2026-07-31T08:30:00+02:00"
        self.assertEqual(
            content_hash(action_binding_projection(first)),
            content_hash(action_binding_projection(second)),
        )

    def test_canonical_serialization_and_hash_repeat(self) -> None:
        value = {"z": [3, 2, 1], "a": "é", "time": "2026-07-30T12:00:00Z"}
        first = canonical_bytes(value)
        expected = '{"a":"é","time":"2026-07-30T12:00:00Z","z":[3,2,1]}'.encode()
        self.assertEqual(first, expected)
        self.assertEqual({content_hash(value) for _ in range(100)}, {content_hash(value)})
        self.assertRegex(content_hash(value), r"^sha256:[0-9a-f]{64}$")

    def test_canonical_serialization_rejects_non_finite_numbers(self) -> None:
        for value in (math.nan, math.inf, -math.inf):
            with self.subTest(value=value):
                with self.assertRaises(ValueError):
                    canonical_bytes({"value": value})

    def test_datetime_values_must_be_timezone_aware(self) -> None:
        with self.assertRaises(ValueError):
            canonical_bytes({"time": datetime(2026, 7, 30, 12, 0, 0)})
        aware = datetime(2026, 7, 30, 12, 0, 0, tzinfo=UTC)
        self.assertIn(b"2026-07-30T12:00:00Z", canonical_bytes({"time": aware}))


if __name__ == "__main__":
    unittest.main()
