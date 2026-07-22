#!/usr/bin/env python3
"""Healthcheck Ved Viral OS Supabase/Postgres persistence.

Checks:
- DB connection works
- required tables exist
- insert/read test works
- generated daily output tables are writable
"""
from __future__ import annotations

import json
import os
import sys
from datetime import date
from pathlib import Path
from typing import Any

REPO = Path(__file__).resolve().parents[1]
REQUIRED_TABLES = [
    "schema_migrations",
    "signal_cards",
    "trend_diffusion_scores",
    "content_briefs",
    "platform_content_packages",
    "target_accounts",
    "approval_queue_items",
    "manual_metrics_imports",
    "memory_objects",
]
WRITABLE_TABLE_TESTS = [
    (
        "signal_cards",
        """
        insert into signal_cards(run_date, signal_external_id, topic, status, payload)
        values (%s, %s, %s, 'healthcheck', %s::jsonb)
        on conflict (run_date, signal_external_id) where run_date is not null and signal_external_id is not null
        do update set topic=excluded.topic, payload=excluded.payload, updated_at=now()
        returning id
        """,
        ("1970-01-01", "healthcheck-signal", "healthcheck", json.dumps({"healthcheck": True})),
    ),
    (
        "content_briefs",
        """
        insert into content_briefs(run_date, signal_external_id, topic, approval_status, payload)
        values (%s, %s, %s, 'healthcheck', %s::jsonb)
        on conflict (run_date, signal_external_id) where run_date is not null and signal_external_id is not null
        do update set topic=excluded.topic, payload=excluded.payload, updated_at=now()
        returning id
        """,
        ("1970-01-01", "healthcheck-signal", "healthcheck", json.dumps({"healthcheck": True})),
    ),
    (
        "platform_content_packages",
        """
        insert into platform_content_packages(run_date, signal_external_id, platform, content_type, approval_status, payload)
        values (%s, %s, %s, 'healthcheck', 'healthcheck', %s::jsonb)
        on conflict (run_date, signal_external_id, platform) where run_date is not null and signal_external_id is not null and platform is not null
        do update set content_type=excluded.content_type, payload=excluded.payload, updated_at=now()
        returning id
        """,
        ("1970-01-01", "healthcheck-signal", "healthcheck", json.dumps({"healthcheck": True})),
    ),
    (
        "memory_objects",
        """
        insert into memory_objects(run_date, memory_type, memory_key, summary, confidence, payload)
        values (%s, 'healthcheck', 'db_healthcheck', 'DB healthcheck passed', 1, %s::jsonb)
        on conflict (memory_type, memory_key) where memory_type is not null and memory_key is not null
        do update set summary=excluded.summary, payload=excluded.payload, last_updated=now(), updated_at=now()
        returning id
        """,
        ("1970-01-01", json.dumps({"healthcheck": True})),
    ),
]


def load_dotenv() -> None:
    env_path = REPO / ".env"
    if not env_path.exists():
        return
    for raw in env_path.read_text(encoding="utf-8").splitlines():
        line = raw.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        if key.strip() and key.strip() not in os.environ:
            os.environ[key.strip()] = value.strip().strip('"').strip("'")


def db_url() -> str:
    load_dotenv()
    value = os.environ.get("DATABASE_URL") or os.environ.get("SUPABASE_DB_URL")
    if value:
        return value
    print("DB connection: SKIPPED")
    print("reason: missing DATABASE_URL or SUPABASE_DB_URL")
    print("action: copy .env.example to .env or export DATABASE_URL")
    print("overall: WARN")
    raise SystemExit(2)


def connect(url: str) -> Any:
    try:
        import psycopg  # type: ignore
        return psycopg.connect(url)
    except ImportError:
        try:
            import psycopg2  # type: ignore
            return psycopg2.connect(url)
        except ImportError:
            print("DB connection: FAIL")
            print("reason: missing psycopg driver")
            print("action: install psycopg in the active Python environment")
            print("overall: FAIL")
            raise SystemExit(2)


def table_exists(cur: Any, table: str) -> bool:
    cur.execute("select to_regclass(%s)", (f"public.{table}",))
    return cur.fetchone()[0] is not None


def main() -> int:
    url = db_url()
    conn = connect(url)
    try:
        with conn:
            with conn.cursor() as cur:
                cur.execute("select 1")
                assert cur.fetchone()[0] == 1
                print("DB connection: PASS")

                missing = [t for t in REQUIRED_TABLES if not table_exists(cur, t)]
                if missing:
                    print("tables found: FAIL")
                    print("missing tables: " + ", ".join(missing))
                    print("action: run python3 scripts/db_apply_schema.py")
                    print("overall: FAIL")
                    return 1
                print("tables found: PASS")

                ids = []
                for table, sql, params in WRITABLE_TABLE_TESTS:
                    cur.execute(sql, params)
                    ids.append(str(cur.fetchone()[0]))
                print("write test: PASS")

                cur.execute(
                    "select summary from memory_objects where memory_type='healthcheck' and memory_key='db_healthcheck'"
                )
                row = cur.fetchone()
                if not row or "healthcheck" not in row[0].lower():
                    print("read test: FAIL")
                    print("overall: FAIL")
                    return 1
                print("read test: PASS")
                print("generated daily output tables writable: PASS")
                print("overall: PASS")
                return 0
    except Exception as exc:
        print("DB connection: FAIL")
        print(f"reason: {exc}")
        print("overall: FAIL")
        return 1
    finally:
        conn.close()


if __name__ == "__main__":
    raise SystemExit(main())
