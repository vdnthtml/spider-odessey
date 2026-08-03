from __future__ import annotations

import copy
import hashlib
import json
import unittest
from collections import Counter
from pathlib import Path
from typing import Any

from roi_contracts.canonical import content_hash
from roi_contracts.fixture_oracle import REQUIRED_SCENARIOS, derive_expected, replay_fixture
from roi_contracts.generator import artifact_drift
from roi_contracts.models import EventEnvelope

ROOT = Path(__file__).resolve().parents[1]


class FixtureOracleTests(unittest.TestCase):
    def setUp(self) -> None:
        manifest_path = ROOT / "fixtures" / "fixture-manifest.v1.json"
        self.manifest = json.loads(manifest_path.read_text(encoding="utf-8"))

    def _fixtures(self) -> list[dict[str, Any]]:
        return [
            json.loads((ROOT / item["path"]).read_text(encoding="utf-8"))
            for item in self.manifest["fixtures"]
        ]

    def test_at_least_30_fixtures_span_all_ten_modules(self) -> None:
        fixtures = self.manifest["fixtures"]
        self.assertGreaterEqual(len(fixtures), 30)
        modules = Counter(item["module_id"] for item in fixtures)
        self.assertEqual(len(modules), 10)
        self.assertTrue(all(count >= 3 for count in modules.values()))

    def test_required_cross_domain_scenarios_are_present(self) -> None:
        scenarios = {item["scenario"] for item in self.manifest["fixtures"]}
        self.assertEqual(REQUIRED_SCENARIOS - scenarios, set())

    def test_ten_modules_have_materially_distinct_domain_inputs(self) -> None:
        representatives: dict[str, dict[str, Any]] = {}
        for fixture in self._fixtures():
            representatives.setdefault(str(fixture["module_id"]), fixture)
        self.assertEqual(len(representatives), 10)

        actions = [item["input"]["candidate_action_intent"] for item in representatives.values()]
        events = [item["input"]["event"] for item in representatives.values()]
        self.assertEqual(len({item["operation"] for item in actions}), 10)
        self.assertEqual(len({item["connector_installation_id"] for item in actions}), 10)
        self.assertEqual(len({item["action_fingerprint"] for item in actions}), 10)
        self.assertEqual(len({item["target"]["object_type"] for item in actions}), 10)
        self.assertEqual(len({item["type"] for item in events}), 10)

    def test_scenario_label_cannot_control_the_execution_oracle(self) -> None:
        for fixture in self._fixtures():
            if fixture["scenario"] == "normal":
                continue
            relabelled = copy.deepcopy(fixture)
            relabelled["scenario"] = "normal"
            with self.subTest(fixture=fixture["fixture_id"]):
                self.assertEqual(derive_expected(relabelled), derive_expected(fixture))

    def test_invalid_authority_event_and_effect_inputs_fail_closed(self) -> None:
        normal = next(item for item in self._fixtures() if item["scenario"] == "normal")
        mutations = []

        wrong_event_tenant = copy.deepcopy(normal)
        wrong_event_tenant["input"]["event"]["tenantid"] = "tenant-fixture-other"
        mutations.append((wrong_event_tenant, "EVENT_TENANT_MISMATCH"))

        changed_payload_approval = copy.deepcopy(normal)
        changed_payload_approval["input"]["current_context"]["payload_hash"] = "sha256:" + "9" * 64
        mutations.append((changed_payload_approval, "APPROVAL_PAYLOAD_CHANGED"))

        invalid_receipt = copy.deepcopy(normal)
        invalid_receipt["input"]["receipt"]["provider_object_version"] = "tampered"
        mutations.append((invalid_receipt, "INVALID_RECEIPT"))

        for fixture, reason in mutations:
            with self.subTest(reason=reason):
                result = derive_expected(fixture)
                self.assertEqual(result["validation_result"], "FAIL")
                self.assertEqual(result["receipt_behavior"], "NONE")
                self.assertEqual(result["value_behavior"], "NONE")
                self.assertIn(reason, result["reason_codes"])

    def test_every_event_payload_satisfies_its_declared_schema_binding(self) -> None:
        for fixture in self._fixtures():
            with self.subTest(fixture=fixture["fixture_id"]):
                EventEnvelope.from_dict(fixture["input"]["event"])

    def test_candidate_artifacts_match_declared_receipt_and_value_behavior(self) -> None:
        for fixture in self._fixtures():
            inputs = fixture["input"]
            expected = fixture["expected"]
            receipt = inputs["receipt"]
            outcome = inputs["outcome"]
            value_entry = inputs["value_entry"]
            with self.subTest(fixture=fixture["fixture_id"]):
                if expected["receipt_behavior"] in {"NONE", "RECONCILE", "REJECT_DUPLICATE"}:
                    self.assertIsNone(receipt)
                elif expected["receipt_behavior"] == "ROLLBACK":
                    self.assertEqual(receipt["status"], "ROLLED_BACK")
                else:
                    self.assertEqual(receipt["status"], "VERIFIED")

                if expected["value_behavior"] in {"NONE", "INCONCLUSIVE", "REJECT_DUPLICATE"}:
                    self.assertIsNone(value_entry)
                elif expected["value_behavior"] == "REVERSE":
                    self.assertEqual(value_entry["value_type"], "REVERSAL")
                else:
                    self.assertEqual(value_entry["value_type"], "BENEFIT")

                if expected["value_behavior"] == "INCONCLUSIVE":
                    self.assertEqual(outcome["status"], "INCONCLUSIVE")

    def test_every_fixture_declares_complete_expected_oracle(self) -> None:
        required = {
            "validation_result",
            "state_transitions",
            "reason_codes",
            "action_fingerprint",
            "receipt_behavior",
            "value_behavior",
            "falsification_condition",
            "business_verdict",
        }
        for item in self.manifest["fixtures"]:
            fixture = json.loads((ROOT / item["path"]).read_text(encoding="utf-8"))
            with self.subTest(fixture=item["fixture_id"]):
                self.assertTrue(required.issubset(fixture["expected"]))
                self.assertEqual(fixture["expected"]["business_verdict"], "PENDING_HUMAN_SIGNOFF")
                self.assertTrue(fixture["expected"]["falsification_condition"].strip())
                self.assertEqual(content_hash(fixture), item["content_hash"])

    def test_all_fixtures_replay_twice_with_identical_hashes_and_results(self) -> None:
        for item in self.manifest["fixtures"]:
            fixture = json.loads((ROOT / item["path"]).read_text(encoding="utf-8"))
            first = replay_fixture(fixture)
            second = replay_fixture(fixture)
            with self.subTest(fixture=item["fixture_id"]):
                self.assertEqual(first, second)
                self.assertEqual(first["fixture_hash"], item["content_hash"])
                self.assertEqual(first["oracle_result"], fixture["expected"])

    def test_fixture_manifest_is_unsigned_and_pending_exact_human_decision(self) -> None:
        self.assertEqual(self.manifest["human_signoff"]["status"], "PENDING_HUMAN_SIGNOFF")
        self.assertEqual(self.manifest["human_signoff"]["required_approver"], "Vedant Swami")
        self.assertIsNone(self.manifest["human_signoff"]["decision_id"])
        self.assertNotIn("signature", self.manifest["human_signoff"])

    def test_manifest_sidecars_hash_exact_bytes_and_bind_executable_sources(self) -> None:
        for relative in (
            Path("fixtures/fixture-manifest.v1.json"),
            Path("contract-manifest.v1.json"),
        ):
            target = ROOT / relative
            sidecar = target.with_suffix(".sha256")
            declared = sidecar.read_text(encoding="utf-8").split()[0]
            self.assertEqual(declared, hashlib.sha256(target.read_bytes()).hexdigest())

        contract_manifest = json.loads(
            (ROOT / "contract-manifest.v1.json").read_text(encoding="utf-8")
        )
        sources = contract_manifest["executable_sources"]
        for source_relative in (
            "python/roi_contracts/fixture_oracle.py",
            "python/roi_contracts/generator.py",
            "python/roi_contracts/models.py",
            "tests/test_fixture_oracle.py",
            "Makefile",
            "pyproject.toml",
            "uv.lock",
        ):
            self.assertIn(source_relative, sources)
            expected = "sha256:" + hashlib.sha256((ROOT / source_relative).read_bytes()).hexdigest()
            self.assertEqual(sources[source_relative], expected)

    def test_generated_artifacts_have_no_drift(self) -> None:
        self.assertEqual(artifact_drift(ROOT), [])


if __name__ == "__main__":
    unittest.main()
