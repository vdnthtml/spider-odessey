import re
from pathlib import Path

FORBIDDEN = [r"[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}", r"https?://", r"\b(?:\d[ -]?){10,}\b"]


def test_fixtures_are_local_synthetic_and_pii_free() -> None:
    text = "\n".join(p.read_text() for p in Path("fixtures").rglob("*.json"))
    for pattern in FORBIDDEN:
        assert not re.search(pattern, text)
    assert ".invalid" not in text or "fixture://" in text
