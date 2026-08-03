from __future__ import annotations

import copy
import json
import unittest
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parents[1]

from scripts import validate_bootstrap as bootstrap


class BootstrapValidationTests(unittest.TestCase):
    def load_json(self, relative: str) -> dict[str, Any]:
        return json.loads((ROOT / relative).read_text(encoding="utf-8"))

    def test_repository_layout_and_dag_validate(self) -> None:
        errors, summary = bootstrap.validate_repository()
        self.assertEqual(errors, [])
        self.assertEqual(summary["cards"], 23)
        self.assertEqual(summary["default_mode"], "FIXTURE")

    def test_work_card_projection_preserves_required_fields(self) -> None:
        manifest = self.load_json("program/work-cards.json")
        cards = manifest["cards"]
        self.assertIsInstance(cards, list)
        self.assertEqual(len(cards), 23)
        for card in cards:
            self.assertTrue(bootstrap.REQUIRED_CARD_FIELDS.issubset(card))
        card_by_id = {card["card_id"]: card for card in cards}
        self.assertEqual(card_by_id["H01"]["card_dependencies"], ["H00"])
        self.assertEqual(
            card_by_id["V01"]["external_dependencies"],
            ["human-signed launch fixtures"],
        )

    def test_cycle_is_rejected(self) -> None:
        manifest = copy.deepcopy(self.load_json("program/work-cards.json"))
        card_by_id = {card["card_id"]: card for card in manifest["cards"]}
        card_by_id["H00"]["dependencies"] = "H01"
        card_by_id["H00"]["card_dependencies"] = ["H01"]
        card_by_id["H00"]["external_dependencies"] = []
        errors, _ = bootstrap.validate_work_card_manifest(manifest)
        self.assertTrue(any("cycle" in error for error in errors))

    def test_modes_default_to_fixture(self) -> None:
        config = self.load_json("program/environment-modes.json")
        self.assertEqual(config["default_mode"], "FIXTURE")
        self.assertEqual(config["test_mode"], "FIXTURE")
        self.assertEqual(tuple(config["modes"]), bootstrap.EXPECTED_MODES)

    def test_current_h0_allows_fixture_self_transition_only(self) -> None:
        config = self.load_json("program/environment-modes.json")
        self.assertTrue(bootstrap.mode_transition_allowed(config, "FIXTURE", "FIXTURE"))
        self.assertFalse(bootstrap.mode_transition_allowed(config, "FIXTURE", "SANDBOX"))
        self.assertFalse(bootstrap.mode_transition_allowed(config, "SANDBOX", "SHADOW"))
        self.assertFalse(bootstrap.mode_transition_allowed(config, "UNKNOWN", "FIXTURE"))

    def test_all_ten_domain_paths_exist(self) -> None:
        self.assertEqual(len(bootstrap.EXPECTED_DOMAIN_PATHS), 10)
        for relative in bootstrap.EXPECTED_DOMAIN_PATHS:
            self.assertTrue((ROOT / relative).is_dir(), relative)


if __name__ == "__main__":
    unittest.main()
