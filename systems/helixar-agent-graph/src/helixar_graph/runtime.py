from __future__ import annotations

import os
import sqlite3
from pathlib import Path
from typing import Any, Literal

os.environ.setdefault("LANGGRAPH_STRICT_MSGPACK", "true")

from langgraph.checkpoint.sqlite import SqliteSaver
from langgraph.graph import END, START, StateGraph
from langgraph.types import Command, interrupt

from .adapters import AdaptiveContentAdapter
from .ledger import AuthorityLedger
from .models import AgentGraphState, digest
from .profiles import SystemProfile


class GraphRuntime:
    """Checkpointed specialist graph with an external Helixar authority ledger."""

    def __init__(
        self,
        profile: SystemProfile,
        db_root: str | Path,
        adapter: AdaptiveContentAdapter | None = None,
    ):
        self.profile = profile
        self.db_root = Path(db_root).expanduser().resolve()
        self.db_root.mkdir(parents=True, exist_ok=True)
        self.ledger = AuthorityLedger(self.db_root / "authority.sqlite")
        self.checkpoint_conn = sqlite3.connect(
            self.db_root / "checkpoints.sqlite", check_same_thread=False
        )
        self.checkpointer = SqliteSaver(self.checkpoint_conn)
        self.adapter = adapter or AdaptiveContentAdapter(profile)
        self.graph = self._build_graph().compile(checkpointer=self.checkpointer)

    def close(self) -> None:
        self.ledger.close()
        self.checkpoint_conn.close()

    def __enter__(self) -> "GraphRuntime":
        return self

    def __exit__(self, *_: object) -> None:
        self.close()

    @staticmethod
    def thread_id(run_id: str) -> str:
        return f"helixar:{run_id}"

    def _config(self, run_id: str) -> dict[str, dict[str, str]]:
        return {"configurable": {"thread_id": self.thread_id(run_id)}}

    def _history(self, node: str, event_type: str, payload: dict[str, Any]) -> list[dict[str, Any]]:
        return [{"node": node, "event_type": event_type, "payload_hash": digest(payload)}]

    def _record(
        self,
        state: AgentGraphState,
        node: str,
        event_type: str,
        payload: dict[str, Any],
        *,
        key_suffix: str = "",
    ) -> None:
        key = digest(
            {
                "run_id": state["run_id"],
                "node": node,
                "event_type": event_type,
                "key_suffix": key_suffix,
                "payload": payload,
            }
        )
        self.ledger.record_event(
            state["run_id"], node, event_type, payload, event_key=key
        )

    def _build_graph(self) -> StateGraph:
        builder = StateGraph(AgentGraphState)

        def load_context(state: AgentGraphState) -> dict[str, Any]:
            lessons = self.ledger.active_lessons(state["system"])
            context = self.adapter.load_context(state, lessons)
            self._record(state, "load_context", "context_loaded", context)
            return {
                "context": context,
                "active_lessons": lessons,
                "status": "context_loaded",
                "history": self._history("load_context", "context_loaded", context),
            }

        def plan(state: AgentGraphState) -> dict[str, Any]:
            plan_value = self.adapter.plan(state)
            self._record(state, "plan", "plan_created", plan_value)
            return {
                "plan": plan_value,
                "status": "planned",
                "history": self._history("plan", "plan_created", plan_value),
            }

        def propose(state: AgentGraphState) -> dict[str, Any]:
            proposal = self.adapter.propose(state)
            proposal_hash = digest(proposal)
            payload = {"proposal_hash": proposal_hash, "proposal": proposal}
            self._record(
                state,
                "propose",
                "proposal_created",
                payload,
                key_suffix=str(state.get("revision_count", 0)),
            )
            return {
                "proposal": proposal,
                "proposal_hash": proposal_hash,
                "status": "proposed",
                "history": self._history("propose", "proposal_created", payload),
            }

        def evaluate(state: AgentGraphState) -> dict[str, Any]:
            evaluation = self.adapter.evaluate(state)
            self._record(
                state,
                "evaluate",
                "proposal_evaluated",
                evaluation,
                key_suffix=str(state.get("revision_count", 0)),
            )
            return {
                "evaluation": evaluation,
                "status": "quality_passed" if evaluation["passed"] else "revision_required",
                "history": self._history("evaluate", "proposal_evaluated", evaluation),
            }

        def route_evaluation(
            state: AgentGraphState,
        ) -> Literal["approval_gate", "revise", "blocked"]:
            if state["evaluation"]["passed"]:
                return "approval_gate"
            if int(state.get("revision_count", 0)) < int(state["max_revisions"]):
                return "revise"
            return "blocked"

        def revise(state: AgentGraphState) -> dict[str, Any]:
            revision = int(state.get("revision_count", 0)) + 1
            payload = {
                "revision": revision,
                "reasons": list(state["evaluation"].get("reasons", [])),
            }
            self._record(state, "revise", "revision_started", payload, key_suffix=str(revision))
            return {
                "revision_count": revision,
                "status": "revising",
                "history": self._history("revise", "revision_started", payload),
            }

        def blocked(state: AgentGraphState) -> dict[str, Any]:
            payload = {
                "proposal_hash": state["proposal_hash"],
                "evaluation": state["evaluation"],
                "revisions": state["revision_count"],
            }
            self._record(state, "blocked", "run_blocked", payload)
            return {
                "status": "blocked",
                "output": {"external_effects": [], "blocked": payload},
                "history": self._history("blocked", "run_blocked", payload),
            }

        def approval_gate(state: AgentGraphState) -> dict[str, Any]:
            if self.profile.approval_required:
                decision = interrupt(
                    {
                        "kind": "exact_proposal_approval",
                        "run_id": state["run_id"],
                        "proposal_hash": state["proposal_hash"],
                        "proposal": state["proposal"],
                        "authority_boundary": self.profile.authority_boundary,
                    }
                )
            else:
                decision = {
                    "approved": True,
                    "approver": "shadow_policy",
                    "policy_version": "shadow-v1",
                }
            if not isinstance(decision, dict):
                raise ValueError("Approval resume value must be an object")
            approval = self.ledger.record_approval(
                run_id=state["run_id"],
                proposal_hash=state["proposal_hash"],
                decision=decision,
            )
            event_type = "proposal_approved" if approval["approved"] else "proposal_rejected"
            self._record(state, "approval_gate", event_type, approval)
            return {
                "approval": approval,
                "status": "approved" if approval["approved"] else "rejected",
                "history": self._history("approval_gate", event_type, approval),
            }

        def route_approval(state: AgentGraphState) -> Literal["prepare_action", "finalize"]:
            return "prepare_action" if state["approval"]["approved"] else "finalize"

        def prepare_action(state: AgentGraphState) -> dict[str, Any]:
            packet = {
                "kind": "manual_action_packet",
                "run_id": state["run_id"],
                "system": state["system"],
                "proposal_hash": state["proposal_hash"],
                "approval_id": state["approval"]["approval_id"],
                "proposal": state["proposal"],
                "external_effects": [],
                "manual_execution_required": True,
            }
            self._record(state, "prepare_action", "manual_packet_prepared", packet)
            return {
                "output": packet,
                "status": "awaiting_outcome",
                "history": self._history("prepare_action", "manual_packet_prepared", packet),
            }

        def observe(state: AgentGraphState) -> dict[str, Any]:
            outcome = state.get("inputs", {}).get("outcome")
            if outcome is None:
                outcome = interrupt(
                    {
                        "kind": "outcome_review_required",
                        "run_id": state["run_id"],
                        "proposal_hash": state["proposal_hash"],
                        "required": ["reward", "sample_size", "evidence_ids"],
                    }
                )
            if not isinstance(outcome, dict):
                raise ValueError("Outcome resume value must be an object")
            observation = self.adapter.observe(state, outcome)
            self._record(state, "observe", "outcome_observed", observation)
            return {
                "observation": observation,
                "status": "observed",
                "history": self._history("observe", "outcome_observed", observation),
            }

        def learn(state: AgentGraphState) -> dict[str, Any]:
            update = self.adapter.learn(state)
            lesson = self.ledger.record_lesson(state["run_id"], update)
            payload = {**update, "lesson_id": lesson["lesson_id"]}
            self._record(state, "learn", "learning_update_recorded", payload)
            return {
                "learning_update": payload,
                "status": "learned" if update["status"] == "applied" else "learning_deferred",
                "history": self._history("learn", "learning_update_recorded", payload),
            }

        def finalize(state: AgentGraphState) -> dict[str, Any]:
            current = state.get("status", "completed")
            if current == "approved":
                final_status = "completed"
            elif current in {"rejected", "blocked", "learning_deferred"}:
                final_status = current
            else:
                final_status = "completed"
            summary = {
                "status": final_status,
                "proposal_hash": state.get("proposal_hash"),
                "approval_id": state.get("approval", {}).get("approval_id"),
                "lesson_id": state.get("learning_update", {}).get("lesson_id"),
                "external_effect_count": len(state.get("output", {}).get("external_effects", [])),
            }
            self._record(state, "finalize", "run_finalized", summary)
            self.ledger.complete_run(state["run_id"], final_status)
            return {
                "status": final_status,
                "history": self._history("finalize", "run_finalized", summary),
            }

        builder.add_node("load_context", load_context)
        builder.add_node("plan", plan)
        builder.add_node("propose", propose)
        builder.add_node("evaluate", evaluate)
        builder.add_node("revise", revise)
        builder.add_node("blocked", blocked)
        builder.add_node("approval_gate", approval_gate)
        builder.add_node("prepare_action", prepare_action)
        builder.add_node("observe", observe)
        builder.add_node("learn", learn)
        builder.add_node("finalize", finalize)

        builder.add_edge(START, "load_context")
        builder.add_edge("load_context", "plan")
        builder.add_edge("plan", "propose")
        builder.add_edge("propose", "evaluate")
        builder.add_conditional_edges("evaluate", route_evaluation)
        builder.add_edge("revise", "propose")
        builder.add_edge("blocked", "finalize")
        builder.add_conditional_edges("approval_gate", route_approval)
        builder.add_edge("prepare_action", "observe")
        builder.add_edge("observe", "learn")
        builder.add_edge("learn", "finalize")
        builder.add_edge("finalize", END)
        return builder

    def start(
        self,
        *,
        run_id: str,
        goal: str,
        inputs: dict[str, Any],
    ) -> dict[str, Any]:
        initial: AgentGraphState = {
            "run_id": run_id,
            "system": self.profile.system,
            "workflow": self.profile.workflow,
            "graph_version": self.profile.graph_version,
            "goal": goal,
            "inputs": inputs,
            "revision_count": 0,
            "max_revisions": self.profile.max_revisions,
            "status": "started",
            "history": [],
            "errors": [],
        }
        self.ledger.begin_run(
            run_id=run_id,
            thread_id=self.thread_id(run_id),
            system=self.profile.system,
            workflow=self.profile.workflow,
            graph_version=self.profile.graph_version,
            input_payload={"goal": goal, "inputs": inputs},
        )
        self.graph.invoke(initial, self._config(run_id))
        return self.snapshot(run_id)

    def resume(self, run_id: str, value: dict[str, Any]) -> dict[str, Any]:
        self.graph.invoke(Command(resume=value), self._config(run_id))
        return self.snapshot(run_id)

    def snapshot(self, run_id: str) -> dict[str, Any]:
        state = self.graph.get_state(self._config(run_id))
        interrupts = []
        for item in getattr(state, "interrupts", ()):
            interrupts.append({"id": item.id, "value": item.value})
        return {
            "run_id": run_id,
            "state": dict(state.values),
            "next": list(state.next),
            "interrupts": interrupts,
        }

    def topology(self) -> dict[str, Any]:
        return {
            "profile": {
                "system": self.profile.system,
                "workflow": self.profile.workflow,
                "graph_version": self.profile.graph_version,
            },
            "nodes": [
                "load_context",
                "plan",
                "propose",
                "evaluate",
                "revise",
                "blocked",
                "approval_gate",
                "prepare_action",
                "observe",
                "learn",
                "finalize",
            ],
            "authority": self.profile.authority_boundary,
            "mermaid": self.mermaid(),
        }

    @staticmethod
    def mermaid() -> str:
        return """flowchart LR
  A[Load context + lessons] --> B[Plan]
  B --> C[Propose]
  C --> D{Dormamu quality gate}
  D -->|revise| E[Revise]
  E --> C
  D -->|exhausted| X[Blocked]
  D -->|pass| F{Exact human approval}
  F -->|reject| Z[Finalize]
  F -->|approve| G[Prepare manual action packet]
  G --> H{Outcome available?}
  H -->|wait/resume| H
  H -->|yes| I[Record reversible lesson]
  I --> Z
  X --> Z"""

