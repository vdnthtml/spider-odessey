from __future__ import annotations

import re
import subprocess
from pathlib import Path


_ASSIGNMENT_NAMES = rb"(?:api[_-]?key|api[_-]?secret|consumer[_-]?key|consumer[_-]?secret|client[_-]?secret|access[_-]?token|access[_-]?token[_-]?secret|refresh[_-]?token|oauth[_-]?token|oauth[_-]?verifier|bearer[_-]?token|secret|token|password)"
_SECRET_VALUE = rb"[A-Za-z0-9_./%+=~-]{16,}"

PATTERNS = {
    "private_key": re.compile(
        b"-----BEGIN "
        + rb"(?:(?:RSA|EC|DSA|OPENSSH|ENCRYPTED) )?PRIVATE KEY-----"
    ),
    "pgp_private_key": re.compile(
        b"-----BEGIN PGP " + rb"PRIVATE KEY BLOCK-----"
    ),
    "aws_access_key": re.compile(rb"\b(?:AKIA|ASIA)[A-Z0-9]{16}\b"),
    "github_classic_token": re.compile(
        rb"\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{30,}\b"
    ),
    "github_fine_grained_token": re.compile(
        rb"\bgithub_pat_[A-Za-z0-9_]{40,}\b"
    ),
    "github_legacy_assignment": re.compile(
        rb"(?i)\b(?:github[_-]?(?:token|pat)|gh[_-]?token)\b\s*[:=]\s*[\"']?[0-9a-f]{40}\b"
    ),
    "slack_token": re.compile(rb"\bxox[baprs]-[A-Za-z0-9-]{10,}\b"),
    "jwt": re.compile(
        rb"\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b"
    ),
    "x_twitter_oauth_assignment": re.compile(
        rb"(?i)\b(?:x|twitter)[_-]?" + _ASSIGNMENT_NAMES + rb"\b\s*[:=]\s*[\"']?" + _SECRET_VALUE
    ),
    "oauth_assignment": re.compile(
        rb"(?i)\b(?:oauth[_-]?(?:token|consumer[_-]?(?:key|secret)|client[_-]?secret)|bearer[_-]?token)\b\s*[:=]\s*[\"']?"
        + _SECRET_VALUE
    ),
    "oauth_authorization_header": re.compile(
        rb"(?i)\bauthorization\s*:\s*bearer\s+" + _SECRET_VALUE
    ),
    "generic_secret_assignment": re.compile(
        rb"(?i)\b" + _ASSIGNMENT_NAMES + rb"\b\s*[:=]\s*[\"']?" + _SECRET_VALUE
    ),
}


def candidate_files() -> list[Path]:
    output = subprocess.check_output(
        ["git", "ls-files", "--cached", "--others", "--exclude-standard", "-z"]
    )
    return [Path(item.decode()) for item in output.split(b"\0") if item]


def scan_bytes(data: bytes) -> list[str]:
    return [kind for kind, pattern in PATTERNS.items() if pattern.search(data)]


def main() -> int:
    findings: list[dict[str, str]] = []
    files = candidate_files()
    for path in files:
        data = path.read_bytes()
        for kind in scan_bytes(data):
            findings.append({"path": str(path), "kind": kind})
    print({"candidate_files_scanned": len(files), "findings": findings})
    return 1 if findings else 0


if __name__ == "__main__":
    raise SystemExit(main())
