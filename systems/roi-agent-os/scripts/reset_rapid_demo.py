#!/usr/bin/env python3
from __future__ import annotations

import os
from pathlib import Path

from revenue_leak_demo.store import TENANT, Store


def main() -> None:
    if os.getenv("RAPID_MODE", "FIXTURE") != "FIXTURE":
        raise SystemExit("FIXTURE_MODE_REQUIRED: reset refused")
    root = Path(__file__).resolve().parents[1]
    database = Path(os.getenv("RAPID_DB", root / "apps" / "api" / "data" / "rapid-demo.sqlite3"))
    store = Store(database)
    reset = store.reset(TENANT)
    run = store.run(TENANT)
    print(f"RESET: {reset['clock']} | cases={run['case_count']} executable={run['executable_count']} escalations={run['escalation_count']}")
    print("COUNTERS: approvals=0 effects=0 receipts=0 outcomes=0")


if __name__ == "__main__":
    main()
