from __future__ import annotations

from datetime import UTC, datetime
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.main import create_app

FIXED_NOW = datetime(2026, 7, 12, 12, 0, tzinfo=UTC)


@pytest.fixture
def db_path(tmp_path: Path) -> Path:
    return tmp_path / "demand-intelligence.sqlite3"


@pytest.fixture
def client(db_path: Path, monkeypatch: pytest.MonkeyPatch) -> TestClient:
    monkeypatch.setenv("FIXTURE_MODE_ONLY", "1")
    app = create_app(db_path=db_path, clock=lambda: FIXED_NOW)
    with TestClient(app) as test_client:
        yield test_client
