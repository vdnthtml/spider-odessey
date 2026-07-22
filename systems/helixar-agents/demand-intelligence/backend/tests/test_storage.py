from __future__ import annotations

import sqlite3
from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, datetime
from pathlib import Path

import pytest

from app.connectors.fixture import FixtureConnector
from app.domain.engine import DemandEngine
from app.storage.sqlite import ConflictError, SQLiteStore

NOW = datetime(2026, 7, 12, 12, tzinfo=UTC)


def make_store(path: Path) -> SQLiteStore:
    store = SQLiteStore(path)
    store.initialize()
    return store


def test_run_writes_are_idempotent_and_replays_have_same_hash(db_path: Path) -> None:
    store = make_store(db_path)
    pack = DemandEngine().evaluate_pack(FixtureConnector().load_pack())
    first = store.append_run(pack, "run-key", NOW)
    repeated = store.append_run(pack, "run-key", NOW)
    replay = store.append_run(pack, "different-key", NOW)
    assert first.run_id == repeated.run_id
    assert first.output_hash == replay.output_hash
    assert first.run_id != replay.run_id
    assert store.count("ingest_run") == 2


def test_concurrent_run_replay_is_idempotent(db_path: Path) -> None:
    store = make_store(db_path)
    pack = DemandEngine().evaluate_pack(FixtureConnector().load_pack())

    with ThreadPoolExecutor(max_workers=2) as executor:
        futures = [executor.submit(store.append_run, pack, "concurrent-key", NOW) for _ in range(2)]
        runs = [future.result() for future in futures]

    assert runs[0].run_id == runs[1].run_id
    assert runs[0].output_hash == runs[1].output_hash
    assert store.count("ingest_run") == 1


def test_same_idempotency_key_with_different_input_conflicts(db_path: Path) -> None:
    store = make_store(db_path)
    full = DemandEngine().evaluate_pack(FixtureConnector().load_pack())
    one = DemandEngine().evaluate_pack([FixtureConnector().load("FX-01")])
    store.append_run(full, "same", NOW)
    with pytest.raises(ConflictError):
        store.append_run(one, "same", NOW)


def test_decision_and_receipt_are_idempotent_and_append_only(db_path: Path) -> None:
    store = make_store(db_path)
    pack = DemandEngine().evaluate_pack([FixtureConnector().load("FX-01")])
    run = store.append_run(pack, "run", NOW)
    bet_id = pack.results[0].bet.bet_id  # type: ignore[union-attr]
    first = store.append_decision(
        run.run_id,
        bet_id,
        "approve",
        "Strong evidence; run reversible test.",
        "reviewer:test",
        "decision-key",
        NOW,
    )
    second = store.append_decision(
        run.run_id,
        bet_id,
        "approve",
        "Strong evidence; run reversible test.",
        "reviewer:test",
        "decision-key",
        NOW,
    )
    assert first.decision.decision_id == second.decision.decision_id
    assert first.receipt.receipt_id == second.receipt.receipt_id
    assert store.count("decision_receipt") == 1
    # One replay receipt plus one decision receipt; retry adds neither.
    assert store.count("execution_receipt") == 2
    with (
        sqlite3.connect(db_path) as conn,
        pytest.raises(sqlite3.IntegrityError, match="append-only"),
    ):
        conn.execute("UPDATE decision_receipt SET payload = 'mutated'")


def test_rejection_feedback_append_without_rewriting_original_hash(db_path: Path) -> None:
    store = make_store(db_path)
    pack = DemandEngine().evaluate_pack([FixtureConnector().load("FX-01")])
    run = store.append_run(pack, "run", NOW)
    bet = pack.results[0].bet
    assert bet is not None
    original_hash = bet.entity_hash
    decision = store.append_decision(
        run.run_id,
        bet.bet_id,
        "reject",
        "Wrong persona for this market.",
        "reviewer:test",
        "reject-key",
        NOW,
    )
    feedback = store.append_feedback(
        run.run_id, bet.bet_id, "wrong_persona", "reviewer:test", "feedback-key", NOW
    )
    assert decision.decision.new_state == "rejected"
    assert feedback.label == "wrong_persona"
    loaded = store.get_bet(bet.bet_id)
    assert loaded.entity_hash == original_hash
    assert store.count("feedback_event") == 1


def test_all_audit_tables_reject_update_and_delete(db_path: Path) -> None:
    make_store(db_path)
    for table in [
        "ingest_run",
        "decision_receipt",
        "execution_receipt",
        "feedback_event",
        "metric_event",
    ]:
        with sqlite3.connect(db_path) as conn:
            columns = conn.execute(f"PRAGMA table_info({table})").fetchall()
            assert columns
            trigger_names = {
                row[0]
                for row in conn.execute(
                    "SELECT name FROM sqlite_master WHERE type='trigger' AND tbl_name=?",
                    (table,),
                )
            }
            assert {f"{table}_no_update", f"{table}_no_delete"} <= trigger_names
