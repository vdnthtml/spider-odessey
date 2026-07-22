import pytest
from app.contracts import ScopeRef, SourceEvidence, stable_hash
from pydantic import ValidationError


def test_scope_and_evidence_round_trip():
    scope = ScopeRef.fixture()
    src = SourceEvidence.fixture(scope)
    assert SourceEvidence.model_validate_json(src.model_dump_json()) == src
    assert src.uri_or_path.endswith(".invalid/evidence-1")


def test_schema_rejected():
    data = SourceEvidence.fixture(ScopeRef.fixture()).model_dump()
    data["schema_version"] = "global.v1"
    with pytest.raises(ValidationError):
        SourceEvidence(**data)


def test_hash_stable_order_independent():
    assert stable_hash({"a": 1, "b": 2}) == stable_hash({"b": 2, "a": 1})
