from __future__ import annotations

import hashlib
import json
import operator
from typing import Annotated, Any, TypedDict


JsonObject = dict[str, Any]


class AgentGraphState(TypedDict, total=False):
    run_id: str
    system: str
    workflow: str
    graph_version: str
    goal: str
    inputs: JsonObject
    context: JsonObject
    active_lessons: list[JsonObject]
    plan: JsonObject
    proposal: JsonObject
    proposal_hash: str
    evaluation: JsonObject
    revision_count: int
    max_revisions: int
    approval: JsonObject
    observation: JsonObject
    learning_update: JsonObject
    output: JsonObject
    status: str
    history: Annotated[list[JsonObject], operator.add]
    errors: Annotated[list[JsonObject], operator.add]


def canonical_json(value: Any) -> str:
    return json.dumps(value, sort_keys=True, separators=(",", ":"), ensure_ascii=False)


def digest(value: Any) -> str:
    return hashlib.sha256(canonical_json(value).encode("utf-8")).hexdigest()

