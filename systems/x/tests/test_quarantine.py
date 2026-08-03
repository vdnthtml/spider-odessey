import ast
import json
import subprocess
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]


def test_automatax_is_not_tracked_or_imported_by_governed_x():
    tracked = subprocess.check_output(["git", "ls-files"], cwd=ROOT, text=True).splitlines()
    assert not any(path.startswith("AutomataX-main/") for path in tracked)
    for folder in (ROOT / "src", ROOT / "tests"):
        for path in folder.rglob("*.py"):
            tree = ast.parse(path.read_text(encoding="utf-8"))
            imports = []
            for node in ast.walk(tree):
                if isinstance(node, ast.Import):
                    imports.extend(alias.name for alias in node.names)
                elif isinstance(node, ast.ImportFrom):
                    imports.append(node.module or "")
            assert not any("automatax" in name.lower() for name in imports)


def test_quarantine_manifest_prohibits_build_service_credentials_and_adapter():
    manifest = json.loads((ROOT / "config/runtime_components.json").read_text(encoding="utf-8"))
    automata = next(row for row in manifest["components"] if row["component_id"] == "automatax-main")
    assert automata["classification"] == "quarantined"
    assert automata["adapter_candidate"] is False
    assert all(
        automata[field] is False
        for field in (
            "build_allowed",
            "import_allowed",
            "service_allowed",
            "credential_allowed",
            "adapter_registration_allowed",
        )
    )


def test_ved_viral_is_inventory_only_and_not_canonical():
    manifest = json.loads((ROOT / "config/runtime_components.json").read_text(encoding="utf-8"))
    ved = next(row for row in manifest["components"] if row["component_id"] == "ved-viral-os")
    assert ved["classification"] == "external_noncanonical_inventory_only"
    assert ved["import_allowed"] is False
    assert ved["rows_observed"] == 308
