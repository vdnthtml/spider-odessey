from datetime import UTC, datetime, timedelta
from decimal import Decimal

from app.kuber import ConsentState, Signal, recommend
from app.dhan import calculate_economics
from app.janus import calculate_attribution

NOW = datetime(2026, 7, 12, 12, tzinfo=UTC)


def test_kuber_aggregates_fresh_signals_and_hard_gates_consent() -> None:
    signals = [
        Signal("FORM", Decimal("0.90"), Decimal("1"), NOW - timedelta(days=2), 30),
        Signal("CLICK", Decimal("0.60"), Decimal("1"), NOW - timedelta(days=1), 14),
    ]
    allowed = recommend(signals, Decimal("0.9"), Decimal("0.8"), ConsentState.SUBSCRIBED, NOW)
    assert allowed["action_type"] == "draft_follow_up"
    assert allowed["state"] == "ready_for_review"
    assert allowed["priority_score"] >= Decimal("50")
    blocked = recommend(signals, Decimal("0.9"), Decimal("0.8"), ConsentState.UNSUBSCRIBED, NOW)
    assert blocked["action_type"] == "verify_consent"
    assert blocked["state"] == "policy_blocked"
    assert "blocked_consent_withdrawn" in blocked["reason_codes"]


def test_janus_excludes_bots_and_preserves_four_model_reconciliation() -> None:
    result = calculate_attribution(
        Decimal("12000"),
        [
            {"id": "A", "days_before": 60, "bot_state": "clear"},
            {"id": "B", "days_before": 30, "bot_state": "suspected"},
            {"id": "C", "days_before": 0, "bot_state": "clear"},
        ],
    )
    assert result["excluded"] == [{"id": "B", "reason": "suspected_bot"}]
    assert set(result["credits"]) == {"first", "last", "linear", "time_decay"}
    assert all(
        sum(map(Decimal, model.values())) == Decimal("12000.00")
        for model in result["credits"].values()
    )
    assert result["warning"] == "Observational attribution is correlation, not causal lift."


def test_dhan_separates_value_rungs_and_handles_missing_and_mixed_currency() -> None:
    ok = calculate_economics(
        (Decimal("3000"), Decimal("5000"), Decimal("8000")),
        [
            Decimal("500"),
            Decimal("300"),
            Decimal("700"),
            Decimal("400"),
            Decimal("1200"),
            Decimal("500"),
            Decimal("250"),
            Decimal("150"),
        ],
        "USD",
        "USD",
        matured=12,
    )
    assert ok["cost_total"] == "4000.00"
    assert ok["net"] == ["-1000.00", "1000.00", "4000.00"]
    assert len(ok["stress_cases"]) == 5
    assert (
        calculate_economics((Decimal("1"),) * 3, [], "USD", "USD", matured=1)["decision"]
        == "insufficient_data"
    )
    assert (
        calculate_economics((Decimal("1"),) * 3, [Decimal("1")], "USD", "INR", matured=1)["reason"]
        == "mixed_currency"
    )
