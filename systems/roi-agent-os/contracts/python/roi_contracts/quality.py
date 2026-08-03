"""Dependency-free format, annotation, secret, and raw-PII quality gates."""

from __future__ import annotations

import ast
import re
from pathlib import Path
from typing import Any

TEXT_SUFFIXES = {
    ".cfg",
    ".csv",
    ".ini",
    ".json",
    ".lock",
    ".md",
    ".py",
    ".sha256",
    ".toml",
    ".txt",
    ".xml",
    ".yaml",
    ".yml",
}
SECRET_PATTERNS = {
    "private_key": re.compile(r"BEGIN (?:ENCRYPTED |RSA |EC |OPENSSH )?PRIVATE KEY"),
    "aws_access_key": re.compile(r"(?:AKIA|ASIA)[0-9A-Z]{16}"),
    "github_token": re.compile(r"(?:gh[opusr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,})"),
    "openai_key": re.compile(r"(?<![A-Za-z0-9])sk-(?:proj-)?[A-Za-z0-9_-]{20,}"),
    "slack_token": re.compile(r"xox[baprs]-[A-Za-z0-9-]{20,}"),
    "stripe_live_key": re.compile(r"sk_live_[A-Za-z0-9]{16,}"),
    "jwt": re.compile(r"eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}"),
    "credential_url": re.compile(r"[a-z][a-z0-9+.-]*://[^\s/:@]+:[^\s/@]+@", re.IGNORECASE),
    "generic_credential": re.compile(
        r"(?:password|passwd|api[_-]?key|client[_-]?secret|access[_-]?token)"
        r"\s*[:=]\s*['\"]?(?!\[REDACTED\]|fixture|none|null)[A-Za-z0-9_./+=-]{8,}",
        re.IGNORECASE,
    ),
}
PII_PATTERNS = {
    "email": re.compile(r"\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b"),
    "us_ssn": re.compile(r"\b[0-9]{3}-[0-9]{2}-[0-9]{4}\b"),
    "payment_card": re.compile(r"\b(?:[0-9][ -]*?){13,19}\b"),
    "e164_phone": re.compile(r"(?<![A-Za-z0-9])\+[1-9][0-9]{9,14}(?![0-9])"),
    "domestic_phone": re.compile(r"\b(?:\([0-9]{3}\)|[0-9]{3})[ .-][0-9]{3}[ .-][0-9]{4}\b"),
    "labelled_dob": re.compile(
        r"(?:date[_ -]?of[_ -]?birth|dob)\s*[:=]\s*[0-9]{4}-[0-9]{2}-[0-9]{2}",
        re.IGNORECASE,
    ),
    "labelled_address": re.compile(
        r"(?:street[_ -]?address|home[_ -]?address)\s*[:=]\s*[0-9]{1,6}\s+[A-Za-z]",
        re.IGNORECASE,
    ),
    "ipv4": re.compile(
        r"(?<![0-9])(?:25[0-5]|2[0-4][0-9]|1?[0-9]{1,2})"
        r"(?:\.(?:25[0-5]|2[0-4][0-9]|1?[0-9]{1,2})){3}(?![0-9])"
    ),
}


def _text_files(root: Path) -> list[Path]:
    return sorted(
        path
        for path in root.rglob("*")
        if path.is_file()
        and not path.is_symlink()
        and (path.suffix in TEXT_SUFFIXES or path.name.startswith(".env"))
        and not any(part.startswith(".") for part in path.relative_to(root).parts)
        and root.resolve() in path.resolve().parents
    )


def scan_contract_tree(root: Path) -> dict[str, Any]:
    secret_candidates: list[str] = []
    pii_candidates: list[str] = []
    symlink_candidates = [
        str(path.relative_to(root))
        for path in root.rglob("*")
        if path.is_symlink()
        and not any(part.startswith(".") for part in path.relative_to(root).parts)
    ]
    files = _text_files(root)
    for path in files:
        relative = path.relative_to(root)
        text = path.read_text(encoding="utf-8")
        for line_number, line in enumerate(text.splitlines(), start=1):
            for name, pattern in SECRET_PATTERNS.items():
                if pattern.search(line):
                    secret_candidates.append(f"{relative}:{line_number}:{name}")
            for name, pattern in PII_PATTERNS.items():
                if pattern.search(line):
                    pii_candidates.append(f"{relative}:{line_number}:{name}")
    return {
        "text_files_scanned": len(files),
        "secret_candidates": secret_candidates,
        "pii_candidates": pii_candidates,
        "symlink_candidates": sorted(symlink_candidates),
    }


def _function_annotation_findings(path: Path, tree: ast.AST) -> tuple[list[str], int]:
    findings: list[str] = []
    count = 0
    for node in ast.walk(tree):
        if not isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef)):
            continue
        count += 1
        if node.returns is None:
            findings.append(f"{path}:{node.lineno}: missing return annotation on {node.name}")
        arguments = [*node.args.posonlyargs, *node.args.args, *node.args.kwonlyargs]
        for argument in arguments:
            if argument.arg in {"self", "cls"}:
                continue
            if argument.annotation is None:
                findings.append(
                    f"{path}:{node.lineno}: missing annotation for {node.name}.{argument.arg}"
                )
        for variadic in (node.args.vararg, node.args.kwarg):
            if variadic is not None and variadic.annotation is None:
                findings.append(
                    f"{path}:{node.lineno}: missing annotation for {node.name}.{variadic.arg}"
                )
    return findings, count


def static_quality_findings(root: Path) -> tuple[list[str], dict[str, int]]:
    findings: list[str] = []
    python_files = sorted((root / "python").rglob("*.py")) + sorted((root / "tests").rglob("*.py"))
    annotated_functions = 0
    for path in python_files:
        relative = path.relative_to(root)
        text = path.read_text(encoding="utf-8")
        for line_number, line in enumerate(text.splitlines(), start=1):
            if line.rstrip() != line:
                findings.append(f"{relative}:{line_number}: trailing whitespace")
            if "\t" in line:
                findings.append(f"{relative}:{line_number}: tab character")
            if len(line) > 110:
                findings.append(f"{relative}:{line_number}: line exceeds 110 columns")
        try:
            tree = ast.parse(text, filename=str(relative))
        except SyntaxError as exc:
            findings.append(f"{relative}:{exc.lineno}: syntax error: {exc.msg}")
            continue
        annotation_findings, count = _function_annotation_findings(relative, tree)
        findings.extend(annotation_findings)
        annotated_functions += count
        for node in ast.walk(tree):
            if isinstance(node, ast.ImportFrom) and any(alias.name == "*" for alias in node.names):
                findings.append(f"{relative}:{node.lineno}: wildcard import")
    return sorted(findings), {
        "python_files": len(python_files),
        "annotated_functions": annotated_functions,
    }


def main() -> int:
    root = Path(__file__).resolve().parents[2]
    quality_findings, quality_summary = static_quality_findings(root)
    scan = scan_contract_tree(root)
    findings = [
        *quality_findings,
        *scan["secret_candidates"],
        *scan["pii_candidates"],
    ]
    for finding in findings:
        print(finding)
    print(
        "quality "
        f"python_files={quality_summary['python_files']} "
        f"annotated_functions={quality_summary['annotated_functions']} "
        f"text_files_scanned={scan['text_files_scanned']} "
        f"secret_candidates={len(scan['secret_candidates'])} "
        f"pii_candidates={len(scan['pii_candidates'])}"
    )
    return 1 if findings else 0


if __name__ == "__main__":
    raise SystemExit(main())
