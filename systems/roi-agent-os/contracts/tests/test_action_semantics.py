from __future__ import annotations

import unittest
from datetime import datetime, timedelta

from roi_contracts.approval import ApprovalContext, approval_reason_codes
from roi_contracts.deduplication import DuplicateContractKey, UniqueKeyLedger
from roi_contracts.models import MODEL_CLASSES, ContractValidationError, sample_record
from roi_contracts.state_machine import (
    ACTION_TRANSITIONS,
    InvalidTransition,
    transition,
    validate_transition_path,
)


class ActionAndApprovalTests(unittest.TestCase):
    def test_action_state_machine_matches_architecture(self) -> None:
        expected = {
            ("DISCOVERED", "VERIFIED"),
            ("VERIFIED", "PROPOSED"),
            ("PROPOSED", "APPROVED"),
            ("APPROVED", "CANCELLED"),
            ("APPROVED", "RESERVED"),
            ("RESERVED", "EXECUTING"),
            ("EXECUTING", "RETRY_WAIT"),
            ("RETRY_WAIT", "EXECUTING"),
            ("EXECUTING", "RECONCILING"),
            ("EXECUTING", "ESCALATED"),
            ("EXECUTING", "RECEIPTED"),
            ("RECEIPTED", "OBSERVING"),
            ("OBSERVING", "MEASURED"),
            ("OBSERVING", "ROLLED_BACK"),
            ("OBSERVING", "INCONCLUSIVE"),
        }
        self.assertEqual(ACTION_TRANSITIONS, expected)
        for current, target in expected:
            self.assertEqual(transition(current, target), target)

    def test_invalid_action_transition_is_rejected(self) -> None:
        for current, target in (
            ("DISCOVERED", "APPROVED"),
            ("APPROVED", "EXECUTING"),
            ("RECEIPTED", "MEASURED"),
            ("MEASURED", "EXECUTING"),
        ):
            with self.subTest(current=current, target=target):
                with self.assertRaises(InvalidTransition):
                    transition(current, target)

    def test_transition_paths_must_be_continuous(self) -> None:
        path = [
            {"from": "DISCOVERED", "to": "VERIFIED"},
            {"from": "EXECUTING", "to": "RECEIPTED"},
        ]
        self.assertTrue(any("discontinuity" in item for item in validate_transition_path(path)))

    def test_exact_approval_binding_accepts_unchanged_current_context(self) -> None:
        intent = sample_record("ActionIntent")
        context = ApprovalContext.from_intent(intent)
        self.assertEqual(approval_reason_codes(intent, context), [])

    def test_exact_approval_binding_rejects_stale_changed_and_expired_context(self) -> None:
        intent = sample_record("ActionIntent")
        base = ApprovalContext.from_intent(intent)
        checks = {
            "APPROVAL_PAYLOAD_CHANGED": base.replace(payload_hash="sha256:" + "1" * 64),
            "APPROVAL_TARGET_CHANGED": base.replace(target_hash="sha256:" + "2" * 64),
            "APPROVAL_POLICY_CHANGED": base.replace(policy_hash="sha256:" + "3" * 64),
            "APPROVAL_GRANT_CHANGED": base.replace(grant_hash="sha256:" + "4" * 64),
            "APPROVAL_ACTOR_MISMATCH": base.replace(actor_id="actor-other"),
            "WRONG_TENANT": base.replace(tenant_id="tenant-other"),
            "APPROVAL_EXPIRED": base.replace(
                evaluated_at=datetime.fromisoformat(
                    intent["approval_expires_at"].replace("Z", "+00:00")
                )
                + timedelta(seconds=1)
            ),
            "CAP_BREACH": base.replace(economic_amount="1000.01"),
        }
        for expected, context in checks.items():
            with self.subTest(expected=expected):
                self.assertIn(expected, approval_reason_codes(intent, context))

    def test_approval_is_expired_at_the_exact_expiry_instant(self) -> None:
        intent = sample_record("ActionIntent")
        context = ApprovalContext.from_intent(intent).replace(
            evaluated_at=datetime.fromisoformat(
                intent["approval_expires_at"].replace("Z", "+00:00")
            )
        )
        self.assertIn("APPROVAL_EXPIRED", approval_reason_codes(intent, context))

    def test_approval_binding_fields_are_required_on_decision_and_intent(self) -> None:
        required = {
            "payload_hash",
            "target_hash",
            "policy_hash",
            "grant_hash",
            "approved_by_actor_id",
            "economic_cap",
            "approval_expires_at",
        }
        for model_name in ("Decision", "ActionIntent"):
            source = sample_record(model_name)
            self.assertTrue(required.issubset(source))
            for field in required:
                invalid = dict(source)
                invalid.pop(field)
                with self.subTest(model=model_name, field=field):
                    with self.assertRaises(ContractValidationError):
                        MODEL_CLASSES[model_name].from_dict(invalid)

    def test_duplicate_intent_receipt_and_value_keys_fail_closed(self) -> None:
        ledger = UniqueKeyLedger()
        records = (
            ("intent", "sha256:" + "a" * 64),
            ("receipt", "sha256:" + "b" * 64),
            ("value", "value-key-001"),
        )
        for namespace, key in records:
            ledger.reserve(namespace, key)
            with self.subTest(namespace=namespace):
                with self.assertRaises(DuplicateContractKey):
                    ledger.reserve(namespace, key)

    def test_receipt_requires_pre_action_post_provider_and_verifier_fields(self) -> None:
        required = {
            "pre_state_hash",
            "action_fingerprint",
            "post_state_hash",
            "provider",
            "provider_request_id",
            "verifier_actor_id",
            "verified_at",
        }
        receipt = sample_record("Receipt")
        self.assertTrue(required.issubset(receipt))
        for field in required:
            invalid = dict(receipt)
            invalid.pop(field)
            with self.subTest(field=field):
                with self.assertRaises(ContractValidationError):
                    MODEL_CLASSES["Receipt"].from_dict(invalid)

    def test_outcome_attribution_and_value_are_separate_models(self) -> None:
        outcome = sample_record("Outcome")
        claim = sample_record("AttributionClaim")
        value = sample_record("ValueEntry")
        self.assertNotIn("attributed_amount", outcome)
        self.assertNotIn("booked_amount", claim)
        self.assertEqual(value["outcome_id"], outcome["id"])
        self.assertEqual(value["attribution_claim_id"], claim["id"])
        self.assertIn("non_duplication_key", value)
        self.assertIn("reverses_value_entry_id", value)


if __name__ == "__main__":
    unittest.main()
