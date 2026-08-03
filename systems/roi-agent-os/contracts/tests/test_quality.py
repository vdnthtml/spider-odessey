from __future__ import annotations

import unittest
from pathlib import Path

from roi_contracts.quality import (
    PII_PATTERNS,
    SECRET_PATTERNS,
    scan_contract_tree,
    static_quality_findings,
)

ROOT = Path(__file__).resolve().parents[1]


class ContractQualityTests(unittest.TestCase):
    def test_contract_tree_has_no_secret_or_raw_pii_candidates(self) -> None:
        result = scan_contract_tree(ROOT)
        self.assertEqual(result["secret_candidates"], [])
        self.assertEqual(result["pii_candidates"], [])
        self.assertEqual(result["symlink_candidates"], [])
        self.assertGreater(result["text_files_scanned"], 70)

    def test_python_contract_and_tests_pass_static_quality_checks(self) -> None:
        findings, summary = static_quality_findings(ROOT)
        self.assertEqual(findings, [])
        self.assertGreater(summary["annotated_functions"], 40)
        self.assertGreater(summary["python_files"], 10)

    def test_secret_and_pii_scanners_detect_inert_synthetic_probes(self) -> None:
        secret_probes = (
            "AK" + "IA" + "A" * 16,
            "github" + "_pat_" + "A" * 24,
            "sk" + "-proj-" + "A" * 24,
            "pass" + "word=" + "SyntheticValue123",
            "https://fixture-user:" + "SyntheticValue123" + "@" + "fixture.invalid/path",
        )
        pii_probes = (
            "fixture" + "@example.invalid",
            "123" + "-45-6789",
            "202" + "-555-0199",
            "date_of_" + "birth=1990-01-01",
            "192" + ".0.2.10",
        )
        for probe in secret_probes:
            with self.subTest(secret_probe=probe[:4]):
                self.assertTrue(any(pattern.search(probe) for pattern in SECRET_PATTERNS.values()))
        for probe in pii_probes:
            with self.subTest(pii_probe=probe[:4]):
                self.assertTrue(any(pattern.search(probe) for pattern in PII_PATTERNS.values()))


if __name__ == "__main__":
    unittest.main()
