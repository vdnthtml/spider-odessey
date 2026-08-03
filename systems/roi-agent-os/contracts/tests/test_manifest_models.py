from __future__ import annotations

import unittest

from roi_contracts.models import (
    ConnectorCapabilityManifest,
    ContractValidationError,
    ModuleManifest,
    sample_connector_manifest,
    sample_module_manifest,
)


class ManifestModelTests(unittest.TestCase):
    def test_module_manifest_round_trip_and_action_cap(self) -> None:
        source = sample_module_manifest()
        model = ModuleManifest.from_dict(source)
        self.assertEqual(model.to_dict(), source)
        self.assertLessEqual(source["fixture_action_cap"], 100)
        self.assertEqual(source["supported_action_types"], ["INTERNAL_TASK_SIMULATION"])

    def test_connector_capability_manifest_is_explicit_and_fixture_only(self) -> None:
        source = sample_connector_manifest()
        model = ConnectorCapabilityManifest.from_dict(source)
        self.assertEqual(model.to_dict(), source)
        self.assertEqual(source["environment"], "FIXTURE")
        self.assertEqual(source["capabilities"][0]["operations"], ["READ", "CREATE"])
        self.assertTrue(source["capabilities"][0]["requires_verification"])

    def test_manifest_unknown_and_missing_fields_fail_closed(self) -> None:
        module = sample_module_manifest()
        module["unknown"] = True
        with self.assertRaises(ContractValidationError):
            ModuleManifest.from_dict(module)
        connector = sample_connector_manifest()
        connector.pop("capabilities")
        with self.assertRaises(ContractValidationError):
            ConnectorCapabilityManifest.from_dict(connector)


if __name__ == "__main__":
    unittest.main()
