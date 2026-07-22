from __future__ import annotations

import json
import os
import sqlite3
import threading
from pathlib import Path
from typing import Any

from .contracts import now


class Ledger:
    _lock = threading.RLock()

    def __init__(self):
        path = Path(os.getenv("CD_DB_PATH", "data/content_distribution.db"))
        path.parent.mkdir(parents=True, exist_ok=True)
        self.db = sqlite3.connect(path, check_same_thread=False, isolation_level=None)
        self.db.execute("PRAGMA journal_mode=WAL")
        self.db.execute(
            "CREATE TABLE IF NOT EXISTS records(kind TEXT,id TEXT PRIMARY KEY,scope TEXT,payload TEXT,created_at TEXT)"
        )
        self.db.execute(
            "CREATE TABLE IF NOT EXISTS events(seq INTEGER PRIMARY KEY AUTOINCREMENT,kind TEXT,id TEXT,scope TEXT,payload TEXT,created_at TEXT)"
        )
        self.db.execute(
            "CREATE TABLE IF NOT EXISTS idempotency(key TEXT PRIMARY KEY,response TEXT,created_at TEXT)"
        )

    def once(self, key: str, fn):
        with self._lock:
            row = self.db.execute("SELECT response FROM idempotency WHERE key=?", (key,)).fetchone()
            if row:
                return json.loads(row[0])
            self.db.execute("BEGIN IMMEDIATE")
            try:
                row = self.db.execute(
                    "SELECT response FROM idempotency WHERE key=?", (key,)
                ).fetchone()
                if row:
                    self.db.execute("COMMIT")
                    return json.loads(row[0])
                value = fn()
                self.db.execute(
                    "INSERT INTO idempotency VALUES(?,?,?)", (key, json.dumps(value), now())
                )
                self.db.execute("COMMIT")
                return value
            except Exception:
                self.db.execute("ROLLBACK")
                raise

    def put(self, kind: str, ident: str, payload: dict[str, Any], scope: str = "fixture") -> None:
        self.db.execute(
            "INSERT INTO records VALUES(?,?,?,?,?)",
            (kind, ident, scope, json.dumps(payload), now()),
        )
        self.db.execute(
            "INSERT INTO events(kind,id,scope,payload,created_at) VALUES(?,?,?,?,?)",
            (kind, ident, scope, json.dumps(payload), now()),
        )

    def upsert(
        self, kind: str, ident: str, payload: dict[str, Any], scope: str = "fixture"
    ) -> None:
        self.db.execute(
            "INSERT OR REPLACE INTO records VALUES(?,?,?,?,?)",
            (kind, ident, scope, json.dumps(payload), now()),
        )
        self.db.execute(
            "INSERT INTO events(kind,id,scope,payload,created_at) VALUES(?,?,?,?,?)",
            (kind, ident, scope, json.dumps(payload), now()),
        )

    def get(self, kind: str, ident: str) -> dict[str, Any] | None:
        row = self.db.execute(
            "SELECT payload FROM records WHERE kind=? AND id=?", (kind, ident)
        ).fetchone()
        return json.loads(row[0]) if row else None

    def all(self, kind: str) -> list[dict[str, Any]]:
        return [
            json.loads(r[0])
            for r in self.db.execute(
                "SELECT payload FROM records WHERE kind=? ORDER BY created_at", (kind,)
            )
        ]

    def history(self, kind: str, ident: str) -> list[dict[str, Any]]:
        return [
            json.loads(r[0])
            for r in self.db.execute(
                "SELECT payload FROM events WHERE kind=? AND id=? ORDER BY seq", (kind, ident)
            )
        ]
