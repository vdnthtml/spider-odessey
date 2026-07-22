#!/usr/bin/env python3
"""Apply Ved Viral OS Postgres/Supabase migrations idempotently.

Requirements:
- Reads DATABASE_URL or SUPABASE_DB_URL from env/.env.
- Applies database/migrations/*.sql in lexical order.
- Creates schema_migrations table.
- Skips already applied migrations.
- Never drops tables or deletes data.
"""
from __future__ import annotations

import hashlib
import os
import re
import sys
from pathlib import Path
from typing import Any, Iterable

REPO = Path(__file__).resolve().parents[1]
MIGRATIONS_DIR = REPO / "database" / "migrations"
FORBIDDEN_SQL = [
    r"\bdrop\s+table\b",
    r"\bdrop\s+schema\b",
    r"\btruncate\b",
    r"\bdelete\s+from\b",
    r"\balter\s+table\s+[^;]+\s+drop\s+column\b",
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
        key = key.strip()
        value = value.strip().strip('"').strip("'")
        if key and key not in os.environ:
            os.environ[key] = value


def db_url() -> str:
    load_dotenv()
    value = os.environ.get("DATABASE_URL") or os.environ.get("SUPABASE_DB_URL")
    if value:
        return value
    print(
        "Missing DATABASE_URL or SUPABASE_DB_URL.\n"
        "Set one in your shell or create /Users/vedantswami/ved-viral-os/.env from .env.example.\n"
        "Example: export DATABASE_URL='postgresql://...?...sslmode=require'",
        file=sys.stderr,
    )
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
            print(
                "Missing Postgres driver. Install one first:\n"
                "  python3 -m pip install psycopg[binary]\n"
                "or in a venv/uv project. No migrations were applied.",
                file=sys.stderr,
            )
            raise SystemExit(2)


def migration_files() -> list[Path]:
    files = sorted(MIGRATIONS_DIR.glob("*.sql"))
    if not files:
        print(f"No migrations found in {MIGRATIONS_DIR}", file=sys.stderr)
        raise SystemExit(1)
    return files


def checksum(text: str) -> str:
    return hashlib.sha256(text.encode("utf-8")).hexdigest()


def guard_no_destructive_sql(path: Path, sql: str) -> None:
    cleaned = "\n".join(line for line in sql.splitlines() if not line.strip().startswith("--"))
    for pattern in FORBIDDEN_SQL:
        if re.search(pattern, cleaned, flags=re.IGNORECASE | re.DOTALL):
            print(f"Refusing destructive migration {path.name}: matched {pattern}", file=sys.stderr)
            raise SystemExit(1)


def ensure_migration_table(cur: Any) -> None:
    cur.execute(
        """
        create table if not exists schema_migrations (
          version text primary key,
          filename text not null,
          checksum text not null,
          applied_at timestamptz not null default now()
        )
        """
    )


def fetch_applied(cur: Any) -> dict[str, str]:
    cur.execute("select version, checksum from schema_migrations")
    return {str(row[0]): str(row[1]) for row in cur.fetchall()}


def apply_migration(cur: Any, path: Path) -> None:
    version = path.name.split("_", 1)[0]
    sql = path.read_text(encoding="utf-8")
    guard_no_destructive_sql(path, sql)
    cur.execute(sql)
    cur.execute(
        "insert into schema_migrations(version, filename, checksum) values (%s, %s, %s) on conflict (version) do nothing",
        (version, path.name, checksum(sql)),
    )


def main() -> int:
    url = db_url()
    files = migration_files()
    conn = connect(url)
    applied_now: list[str] = []
    skipped: list[str] = []
    try:
        with conn:
            with conn.cursor() as cur:
                ensure_migration_table(cur)
                applied = fetch_applied(cur)
                for path in files:
                    version = path.name.split("_", 1)[0]
                    sql = path.read_text(encoding="utf-8")
                    guard_no_destructive_sql(path, sql)
                    current_checksum = checksum(sql)
                    if version in applied:
                        skipped.append(path.name)
                        if applied[version] != current_checksum:
                            print(
                                f"WARN: migration {path.name} already applied with different checksum; skipping to avoid mutation.",
                                file=sys.stderr,
                            )
                        continue
                    print(f"APPLY {path.name}")
                    apply_migration(cur, path)
                    applied_now.append(path.name)
        print(f"Applied migrations: {len(applied_now)}")
        for name in applied_now:
            print(f"  applied: {name}")
        print(f"Skipped migrations: {len(skipped)}")
        for name in skipped:
            print(f"  skipped: {name}")
        return 0
    finally:
        conn.close()


if __name__ == "__main__":
    raise SystemExit(main())
