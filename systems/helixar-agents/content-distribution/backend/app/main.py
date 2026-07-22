from __future__ import annotations

from contextlib import asynccontextmanager
from datetime import UTC, datetime, timedelta
from pathlib import Path
from typing import Any
from uuid import uuid4

from fastapi import FastAPI, Header, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from .contracts import ActionCounters, ScopeRef, now, stable_hash
from .domain import evaluate_fixture
from .repository import Ledger


@asynccontextmanager
async def lifespan(app: FastAPI):
    app.state.ledger = Ledger()
    yield
    app.state.ledger.db.close()


app = FastAPI(title="Athena + Narayan Fixture API", version="1.0", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_methods=["*"],
    allow_headers=["*"],
)


class RunIn(BaseModel):
    fixture_id: str = "CD-F01"


class DecisionIn(BaseModel):
    subject_id: str
    subject_hash: str
    decision: str
    reason_codes: list[str] = []
    comment: str | None = None


class EditIn(BaseModel):
    body_markdown: str


class DeriveIn(BaseModel):
    pass


class PreviewIn(BaseModel):
    derivative_id: str


class PerformanceIn(BaseModel):
    derivative_id: str
    published_content_hash: str
    persona_id: str
    metric_name: str
    metric_value: float


class ManualReceiptIn(BaseModel):
    derivative_id: str
    published_content_hash: str
    platform: str
    external_id: str


class LessonIn(BaseModel):
    performance_event_id: str
    proposed_rule: str
    platform: str = "linkedin"


def ledger(request: Request) -> Ledger:
    return request.app.state.ledger


def key(value: str | None) -> str:
    if not value:
        raise HTTPException(400, "Idempotency-Key required")
    return value


def receipt(
    l: Ledger,
    action: str,
    subject: str,
    idem: str,
    status: str = "succeeded",
    reasons: list[str] | None = None,
) -> dict[str, Any]:
    value = {
        "receipt_id": f"receipt_{uuid4().hex}",
        "run_id": "run_fixture",
        "action": action,
        "subject_id": subject,
        "mode": "fixture",
        "status": status,
        "reason_codes": reasons or [],
        "idempotency_key": idem,
        "started_at": now(),
        "ended_at": now(),
        **ActionCounters().model_dump(),
        "cost_amount": 0,
        "cost_currency": "USD",
    }
    l.put("receipt", value["receipt_id"], value)
    return value


@app.get("/api/v1/mode")
def mode():
    return {
        "mode": "fixture",
        "no_auto_posting": True,
        "allow_network": False,
        "allow_external_writes": False,
        **ActionCounters().model_dump(),
    }


@app.get("/api/v1/fixtures")
def fixtures():
    return [evaluate_fixture(f"CD-F{i:02d}").model_dump() for i in range(1, 21)]


@app.post("/api/v1/runs")
def create_run(body: RunIn, request: Request, idempotency_key: str | None = Header(None)):
    l = ledger(request)
    idem = key(idempotency_key)

    def op():
        result = evaluate_fixture(body.fixture_id)
        run = {
            "run_id": f"run_{uuid4().hex}",
            "fixture_id": body.fixture_id,
            "state": result.state,
            "blockers": result.reason_codes,
            "scope": ScopeRef.fixture().model_dump(),
            "created_at": now(),
        }
        l.put("run", run["run_id"], run)
        if body.fixture_id == "CD-F06":
            draft_body = "Synthetic evidence shows that explicit approval gates preserve claim integrity. This decision framework separates evidence, interpretation, and action."
            draft = {
                "schema_version": "content_distribution.v0.fixture",
                "draft_id": "draft_fixture_06",
                "scope": ScopeRef.fixture().model_dump(),
                "content_brief_id": "brief_fixture_06",
                "revision": 1,
                "title": "A safer content distribution decision framework",
                "body_markdown": draft_body,
                "excerpt": "A synthetic framework for evidence-led distribution.",
                "citation_evidence_ids": ["evidence_fixture_1"],
                "information_gain_score": 91,
                "rubric_scores": {"claim_integrity": 95, "information_gain": 90, "voice": 88},
                "unresolved_reason_codes": [],
                "source_asset_state": "awaiting_approval",
                "content_hash": stable_hash(draft_body),
                "created_at": now(),
            }
            l.upsert("draft", draft["draft_id"], draft)
        receipt(l, "source_validated", run["run_id"], idem, reasons=result.reason_codes)
        return run

    return l.once(idem, op)


@app.get("/api/v1/runs")
def runs(request: Request):
    return ledger(request).all("run")


@app.get("/api/v1/runs/{run_id}")
def get_run(run_id: str, request: Request):
    value = ledger(request).get("run", run_id)
    if not value:
        raise HTTPException(404, "Run not found")
    return value


@app.post("/api/v1/source-packs/validate")
def validate_source(body: dict, request: Request, idempotency_key: str | None = Header(None)):
    idem = key(idempotency_key)
    l = ledger(request)
    fid = body.get("fixture_id", "CD-F01")
    return l.once(
        idem,
        lambda: {
            "source_pack_hash": stable_hash(body),
            "coverage_percent": 100 if fid == "CD-F01" else 60,
            **evaluate_fixture(fid).model_dump(),
        },
    )


@app.post("/api/v1/briefs")
def create_brief(body: dict, request: Request, idempotency_key: str | None = Header(None)):
    l = ledger(request)
    idem = key(idempotency_key)

    def op():
        text = body.get("thesis", "Evidence-bound distribution improves operator decisions.")
        value = {
            "content_brief_id": f"brief_{uuid4().hex}",
            "scope": ScopeRef.fixture().model_dump(),
            "target_reader": body.get("target_reader", "Content operator"),
            "reader_job": "Decide what is safe to approve",
            "thesis": text,
            "state": "draft",
            "content_hash": stable_hash(text),
        }
        l.put("brief", value["content_brief_id"], value)
        receipt(l, "brief_saved", value["content_brief_id"], idem)
        return value

    return l.once(idem, op)


@app.get("/api/v1/briefs")
def briefs(request: Request):
    return ledger(request).all("brief")


@app.get("/api/v1/drafts/{draft_id}")
def get_draft(draft_id: str, request: Request):
    value = ledger(request).get("draft", draft_id)
    if not value:
        raise HTTPException(404, "Draft not found")
    return value


@app.patch("/api/v1/drafts/{draft_id}")
def edit_draft(
    draft_id: str, body: EditIn, request: Request, idempotency_key: str | None = Header(None)
):
    l = ledger(request)
    idem = key(idempotency_key)

    def op():
        old = l.get("draft", draft_id)
        if not old:
            raise HTTPException(404, "Draft not found")
        value = {
            **old,
            "revision": old["revision"] + 1,
            "body_markdown": body.body_markdown,
            "content_hash": stable_hash(body.body_markdown),
            "source_asset_state": "revision_requested",
            "unresolved_reason_codes": ["APPROVAL_INVALIDATED"],
        }
        l.upsert("draft", draft_id, value)
        receipt(l, "draft_revised", draft_id, idem, reasons=["APPROVAL_INVALIDATED"])
        return value

    return l.once(idem, op)


@app.post("/api/v1/drafts/{draft_id}/evaluate")
def evaluate_draft(draft_id: str, request: Request):
    value = ledger(request).get("draft", draft_id)
    if not value:
        raise HTTPException(404, "Draft not found")
    return {
        "state": value["source_asset_state"],
        "scores": value["rubric_scores"],
        "hard_gates": value["unresolved_reason_codes"],
    }


@app.post("/api/v1/drafts/{draft_id}/derive")
def derive(draft_id: str, request: Request, idempotency_key: str | None = Header(None)):
    l = ledger(request)
    idem = key(idempotency_key)

    def op():
        draft = l.get("draft", draft_id)
        if not draft:
            raise HTTPException(404, "Draft not found")
        approvals = [
            a
            for a in l.all("approval")
            if a["subject_id"] == draft_id
            and a["subject_hash"] == draft["content_hash"]
            and a["decision"] == "approve"
        ]
        if not approvals:
            raise HTTPException(409, "CURRENT_HASH_APPROVAL_REQUIRED")
        platforms = ["wordpress", "linkedin", "x", "youtube", "newsletter"]
        result = []
        for p in platforms:
            payloads = {
                "wordpress": {"requested_status": "preview_only", "title": draft["title"]},
                "linkedin": {
                    "format": "text",
                    "commentary": "A synthetic evidence-led framework for safer distribution.",
                },
                "x": {
                    "text": "Evidence first. Approval bound to the exact hash. https://framework.invalid/read",
                    "made_with_ai": True,
                },
                "youtube": {
                    "format": "short",
                    "title": "Evidence-led distribution",
                    "privacy_intent": "private_preview",
                    "rights_status": "clear",
                },
                "newsletter": {
                    "subject": "A safer distribution framework",
                    "plain_text": "Synthetic fixture preview",
                    "unsubscribe_check": "pass",
                },
            }
            ident = f"derivative_fixture_{p}"
            value = {
                "schema_version": "content_distribution.v0.fixture",
                "derivative_id": ident,
                "scope": draft["scope"],
                "approved_source_draft_id": draft_id,
                "approved_source_hash": draft["content_hash"],
                "platform": p,
                "format": payloads[p].get("format", "article"),
                "payload": payloads[p],
                "preserved_claim_ids": ["claim_fixture_supported"],
                "omitted_claim_ids": [],
                "added_claim_ids": [],
                "voice_profile_ref": "voice_fixture_founder",
                "voice_profile_version": "1",
                "platform_capability_profile_id": f"{p}_rules_2026_07",
                "constraint_results": [
                    {"rule_id": "fixture_only", "result": "pass", "detail": "No external action"}
                ],
                "state": "awaiting_approval",
                "content_hash": stable_hash(payloads[p]),
            }
            l.upsert("derivative", ident, value)
            result.append(value)
        receipt(l, "derivatives_generated", draft_id, idem)
        return result

    return l.once(idem, op)


@app.get("/api/v1/derivatives")
def derivatives(request: Request):
    return ledger(request).all("derivative")


@app.post("/api/v1/approvals")
def approve(body: DecisionIn, request: Request, idempotency_key: str | None = Header(None)):
    l = ledger(request)
    idem = key(idempotency_key)

    def op():
        subject = l.get("draft", body.subject_id) or l.get("derivative", body.subject_id)
        if not subject or subject.get("content_hash") != body.subject_hash:
            raise HTTPException(409, "CURRENT_HASH_APPROVAL_REQUIRED")
        value = {
            "schema_version": "content_distribution.v0.fixture",
            "approval_id": f"approval_{uuid4().hex}",
            "scope": ScopeRef.fixture().model_dump(),
            "subject_type": "long_form_draft"
            if body.subject_id.startswith("draft")
            else "channel_derivative",
            "subject_id": body.subject_id,
            "subject_hash": body.subject_hash,
            "decision": body.decision,
            "reason_codes": body.reason_codes,
            "comment": body.comment,
            "human_approver_ref": "human_fixture_editor",
            "decided_at": now(),
            "allowed_action": "internal_approval",
        }
        l.put("approval", value["approval_id"], value)
        receipt(l, "approval_recorded", body.subject_id, idem, reasons=body.reason_codes)
        return value

    return l.once(idem, op)


@app.get("/api/v1/approvals")
def approvals(request: Request):
    return ledger(request).all("approval")


@app.post("/api/v1/previews")
def preview(body: PreviewIn, request: Request, idempotency_key: str | None = Header(None)):
    l = ledger(request)
    idem = key(idempotency_key)

    def op():
        d = l.get("derivative", body.derivative_id)
        if not d:
            raise HTTPException(404, "Derivative not found")
        value = {
            "schema_version": "content_distribution.v0.fixture",
            "preview_id": f"preview_{uuid4().hex}",
            "scope": d["scope"],
            "derivative_id": d["derivative_id"],
            "derivative_hash": d["content_hash"],
            "platform": d["platform"],
            "rendered_preview_ref": f"local://previews/{d['derivative_id']}",
            "redacted_hypothetical_payload": d["payload"],
            "constraint_results": d["constraint_results"],
            "external_action": "disabled",
            "network_allowed": False,
            "expires_at": (datetime.now(UTC) + timedelta(days=7)).isoformat(),
        }
        l.put("preview", value["preview_id"], value)
        receipt(l, "preview_generated", body.derivative_id, idem)
        return value

    return l.once(idem, op)


@app.get("/api/v1/receipts")
def receipts(request: Request):
    return ledger(request).all("receipt")


@app.get("/api/v1/drafts/{draft_id}/history")
def draft_history(draft_id: str, request: Request):
    return ledger(request).history("draft", draft_id)


@app.post("/api/v1/manual-exports")
def manual_export(body: PreviewIn, request: Request, idempotency_key: str | None = Header(None)):
    l = ledger(request)
    idem = key(idempotency_key)

    def op():
        derivative = l.get("derivative", body.derivative_id)
        if not derivative:
            raise HTTPException(404, "Derivative not found")
        approval = next(
            (
                a
                for a in l.all("approval")
                if a["subject_id"] == body.derivative_id
                and a["subject_hash"] == derivative["content_hash"]
                and a["decision"] == "approve"
            ),
            None,
        )
        if not approval:
            raise HTTPException(409, "CURRENT_HASH_APPROVAL_REQUIRED")
        import json

        root = Path(__file__).resolve().parents[2]
        target = root / "exports" / f"{body.derivative_id}.json"
        target.parent.mkdir(exist_ok=True)
        bundle = {
            "mode": "fixture",
            "manual_action_required": True,
            "derivative": derivative,
            "counters": ActionCounters().model_dump(),
        }
        target.write_text(json.dumps(bundle, sort_keys=True, indent=2))
        receipt(l, "preview_generated", body.derivative_id, idem)
        return {
            "path": str(target.relative_to(root)),
            "sha256": stable_hash(bundle),
            **ActionCounters().model_dump(),
        }

    return l.once(idem, op)


@app.post("/api/v1/external-actions/{action}", status_code=423)
def blocked(action: str, request: Request, idempotency_key: str | None = Header(None)):
    idem = key(idempotency_key)
    l = ledger(request)
    l.once(
        idem,
        lambda: receipt(
            l, "external_mutation_blocked", action, idem, "blocked", ["EXTERNAL_MUTATION_DISABLED"]
        ),
    )
    raise HTTPException(
        423,
        {
            "reason_code": "EXTERNAL_MUTATION_DISABLED",
            "action": action,
            "counters": ActionCounters().model_dump(),
        },
    )


@app.post("/api/v1/performance-events/import")
def performance(body: PerformanceIn, request: Request, idempotency_key: str | None = Header(None)):
    idem = key(idempotency_key)
    l = ledger(request)
    if body.persona_id != "persona_fixture_founder" or body.published_content_hash == "bad":
        raise HTTPException(422, "HASH_OR_SCOPE_MISMATCH")

    def op():
        value = {
            "performance_event_id": f"event_{uuid4().hex}",
            "scope": ScopeRef.fixture().model_dump(),
            "source": "manual_import",
            "provenance": "human_reported",
            **body.model_dump(),
        }
        l.put("performance", value["performance_event_id"], value)
        receipt(l, "performance_imported", value["performance_event_id"], idem)
        return value

    return l.once(idem, op)


@app.post("/api/v1/external-receipts/import")
def import_external_receipt(
    body: ManualReceiptIn, request: Request, idempotency_key: str | None = Header(None)
):
    l = ledger(request)
    idem = key(idempotency_key)

    def op():
        value = {
            "external_receipt_id": f"manual_{uuid4().hex}",
            "scope": ScopeRef.fixture().model_dump(),
            "provenance": "human_reported",
            "executed_by_h3": False,
            **body.model_dump(),
            **ActionCounters().model_dump(),
        }
        l.put("manual_receipt", value["external_receipt_id"], value)
        receipt(l, "manual_receipt_imported", value["external_receipt_id"], idem)
        return value

    return l.once(idem, op)


@app.post("/api/v1/lesson-candidates")
def lesson(body: LessonIn, request: Request, idempotency_key: str | None = Header(None)):
    l = ledger(request)
    idem = key(idempotency_key)

    def op():
        if not l.get("performance", body.performance_event_id):
            raise HTTPException(422, "PERFORMANCE_EVENT_REQUIRED")
        value = {
            "lesson_candidate_id": f"lesson_{uuid4().hex}",
            "scope": ScopeRef.fixture().model_dump(),
            "evidence_event_ids": [body.performance_event_id],
            "proposed_rule": body.proposed_rule,
            "applicable_platforms": [body.platform],
            "confidence": 0.4,
            "status": "proposed",
            "review_at": (datetime.now(UTC) + timedelta(days=30)).isoformat(),
        }
        l.put("lesson", value["lesson_candidate_id"], value)
        return value

    return l.once(idem, op)


@app.get("/api/v1/personas")
def personas():
    return [
        {
            "persona_id": p,
            "status": "active_fixture" if p == "persona_fixture_founder" else "onboarding_required",
            "voice_profile_ref": "voice_fixture_v1" if p == "persona_fixture_founder" else None,
            "inheritance": "blocked",
        }
        for p in [
            "persona_fixture_founder",
            "persona_fixture_cto",
            "persona_fixture_gtm",
            "persona_fixture_client_a",
        ]
    ]


@app.get("/api/v1/dashboard")
def dashboard(request: Request):
    l = ledger(request)
    return {
        "runs": l.all("run"),
        "drafts": l.all("draft"),
        "derivatives": l.all("derivative"),
        "approvals": l.all("approval"),
        "receipts": l.all("receipt"),
        "fixtures": [evaluate_fixture(f"CD-F{i:02d}").model_dump() for i in range(1, 21)],
    }
