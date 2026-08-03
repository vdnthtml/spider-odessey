"""Pure contract semantics for idempotency and non-duplication keys."""

from __future__ import annotations


class DuplicateContractKey(ValueError):
    """A semantic key was already reserved in its namespace."""


class UniqueKeyLedger:
    """In-memory verifier used only by contract tests and fixture replay."""

    def __init__(self) -> None:
        self._keys: set[tuple[str, str]] = set()

    def reserve(self, namespace: str, key: str) -> None:
        identity = (namespace, key)
        if identity in self._keys:
            raise DuplicateContractKey(f"duplicate {namespace} key: {key}")
        self._keys.add(identity)
