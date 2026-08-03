from __future__ import annotations

import ast
import json
import subprocess
from pathlib import Path
from typing import Any


ROOT = Path(__file__).resolve().parents[1]
PYTHON_PREFIXES = ("src/", "tests/", "scripts/")
SHELL_SUFFIXES = {".sh", ".bash", ".zsh", ".fish", ".ps1"}
QUARANTINE_MARKERS = ("automatax-main", "automatax_main", "automatax")
LISTENER_CALLS = {"listen", "bind", "serve_forever", "run_server", "start_server"}
SUBPROCESS_CALLS = {"run", "popen", "call", "check_call", "check_output"}
ALLOWED_SUBPROCESS_EXECUTABLES = {"git", "ps"}


def _call_name(node: ast.Call) -> str:
    function = node.func
    if isinstance(function, ast.Name):
        return function.id
    if isinstance(function, ast.Attribute):
        parts = [function.attr]
        value = function.value
        while isinstance(value, ast.Attribute):
            parts.append(value.attr)
            value = value.value
        if isinstance(value, ast.Name):
            parts.append(value.id)
        return ".".join(reversed(parts))
    return ""


def _literal_strings(node: ast.AST) -> list[str]:
    return [
        child.value
        for child in ast.walk(node)
        if isinstance(child, ast.Constant) and isinstance(child.value, str)
    ]


def scan_python_source(source: str, label: str) -> list[str]:
    violations: list[str] = []
    tree = ast.parse(source, filename=label)
    for node in ast.walk(tree):
        if isinstance(node, ast.Import):
            names = [alias.name for alias in node.names]
            if any(marker in name.lower() for marker in QUARANTINE_MARKERS for name in names):
                violations.append(f"{label}: direct quarantined import")
        elif isinstance(node, ast.ImportFrom):
            name = node.module or ""
            if any(marker in name.lower() for marker in QUARANTINE_MARKERS):
                violations.append(f"{label}: direct quarantined import")
        elif isinstance(node, ast.Call):
            call_name = _call_name(node).lower()
            literals = " ".join(_literal_strings(node)).lower()
            targets_quarantine = any(marker in literals for marker in QUARANTINE_MARKERS)
            if call_name in {"__import__", "importlib.import_module"}:
                violations.append(f"{label}: dynamic imports are prohibited")
            final_name = call_name.rsplit(".", 1)[-1]
            if final_name in SUBPROCESS_CALLS:
                command_literals = _literal_strings(node.args[0]) if node.args else []
                executable = command_literals[0] if command_literals else None
                if targets_quarantine:
                    violations.append(f"{label}: quarantined subprocess execution")
                elif executable not in ALLOWED_SUBPROCESS_EXECUTABLES:
                    violations.append(
                        f"{label}: subprocess executable is not explicitly allowlisted"
                    )
            if call_name in {"os.system", "os.popen"}:
                violations.append(f"{label}: shell execution is prohibited")
            if final_name in SUBPROCESS_CALLS and any(
                keyword.arg == "shell"
                and isinstance(keyword.value, ast.Constant)
                and keyword.value.value is True
                for keyword in node.keywords
            ):
                violations.append(f"{label}: subprocess shell execution is prohibited")
            if final_name in LISTENER_CALLS or call_name in {
                "socket.socket",
                "socketserver.tcpserver",
                "http.server.httpserver",
            }:
                violations.append(f"{label}: listener creation is prohibited")
    return sorted(set(violations))


def scan_workflow_or_shell(source: str, label: str) -> list[str]:
    violations = []
    for line_number, line in enumerate(source.splitlines(), 1):
        lowered = line.lower()
        if any(marker in lowered for marker in QUARANTINE_MARKERS):
            violations.append(
                f"{label}:{line_number}: quarantined path in executable configuration"
            )
        if any(marker in lowered for marker in ("nc -l", "socat tcp-listen", "python -m http.server")):
            violations.append(f"{label}:{line_number}: listener creation is prohibited")
    return violations


def verification_violations(root: Path = ROOT) -> list[str]:
    tracked = subprocess.check_output(
        [
            "git",
            "ls-files",
            "--cached",
            "--others",
            "--exclude-standard",
            "-z",
        ],
        cwd=root,
    ).split(b"\0")
    tracked_paths = [item.decode() for item in tracked if item]
    violations = [path for path in tracked_paths if path.startswith("AutomataX-main/")]
    for relative in tracked_paths:
        path = root / relative
        if relative.endswith(".py") and relative.startswith(PYTHON_PREFIXES):
            violations.extend(scan_python_source(path.read_text(encoding="utf-8"), relative))
        elif relative.startswith(".github/workflows/") or path.suffix.lower() in SHELL_SUFFIXES:
            violations.extend(
                scan_workflow_or_shell(path.read_text(encoding="utf-8"), relative)
            )
    manifest = json.loads((root / "config/runtime_components.json").read_text(encoding="utf-8"))
    automata: dict[str, Any] = next(
        item for item in manifest["components"] if item["component_id"] == "automatax-main"
    )
    if automata["classification"] != "quarantined" or any(
        automata[field]
        for field in (
            "build_allowed",
            "import_allowed",
            "service_allowed",
            "credential_allowed",
            "adapter_registration_allowed",
        )
    ):
        violations.append("config/runtime_components.json")
    return sorted(set(violations))


def main() -> int:
    violations = verification_violations()
    print({"quarantine_ok": not violations, "violations": violations})
    return 1 if violations else 0


if __name__ == "__main__":
    raise SystemExit(main())
