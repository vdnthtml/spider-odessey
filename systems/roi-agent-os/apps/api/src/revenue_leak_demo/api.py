from __future__ import annotations

import json
import math
import os
import re
from pathlib import Path
from typing import Literal

from fastapi import FastAPI, Query, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, ConfigDict

from .connectors import connector_health
from .store import TENANT, DomainError, Store


class StrictMutation(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    tenant_id: str


class ApproveRequest(StrictMutation):
    expected_proposal_hash: str


class ExecuteRequest(StrictMutation):
    pass


class OutcomeRequest(StrictMutation):
    transition: Literal["RL-001_MEETING_HELD"]


class KillSwitchRequest(StrictMutation):
    enabled: bool


class DuplicateJsonKey(ValueError):
    pass


class NonFiniteJsonConstant(ValueError):
    pass


class InvalidJsonPayload(ValueError):
    pass


MAX_JSON_BYTES = 65_536
MAX_JSON_DEPTH = 32
MAX_JSON_NUMBER_CHARS = 128
JSON_CHARSET_PARAMETER = re.compile(r'^charset=(?:"utf-8"|utf-8|utf8)$', re.IGNORECASE)
MEDIA_TYPE_TOKEN_CHARACTERS = frozenset("!#$%&'*+-.^_`|~0123456789abcdefghijklmnopqrstuvwxyz")


def reject_duplicate_keys(pairs: list[tuple[str, object]]) -> dict[str, object]:
    result: dict[str, object] = {}
    for key, value in pairs:
        if key in result:
            raise DuplicateJsonKey(key)
        result[key] = value
    return result


def reject_non_finite_constant(value: str) -> None:
    raise NonFiniteJsonConstant(value)


def parse_bounded_int(value: str) -> int:
    if len(value.lstrip("-")) > MAX_JSON_NUMBER_CHARS:
        raise InvalidJsonPayload("Integer literal is too large")
    return int(value)


def parse_bounded_float(value: str) -> float:
    if len(value) > MAX_JSON_NUMBER_CHARS:
        raise InvalidJsonPayload("Float literal is too large")
    parsed = float(value)
    if not math.isfinite(parsed):
        raise InvalidJsonPayload("Float literal is not finite")
    return parsed


def has_unpaired_surrogate(value: str) -> bool:
    index = 0
    while index < len(value):
        codepoint = ord(value[index])
        if 0xD800 <= codepoint <= 0xDBFF:
            if index + 1 >= len(value) or not 0xDC00 <= ord(value[index + 1]) <= 0xDFFF:
                return True
            index += 2
            continue
        if 0xDC00 <= codepoint <= 0xDFFF:
            return True
        index += 1
    return False


def validate_json_structure(value: object) -> None:
    stack: list[tuple[object, int]] = [(value, 0)]
    while stack:
        current, depth = stack.pop()
        if depth > MAX_JSON_DEPTH:
            raise InvalidJsonPayload("JSON nesting is too deep")
        if isinstance(current, str):
            if has_unpaired_surrogate(current):
                raise InvalidJsonPayload("JSON contains an invalid Unicode scalar")
        elif isinstance(current, dict):
            for key, item in current.items():
                if has_unpaired_surrogate(key):
                    raise InvalidJsonPayload("JSON contains an invalid Unicode scalar")
                stack.append((item, depth + 1))
        elif isinstance(current, list):
            stack.extend((item, depth + 1) for item in current)


async def read_bounded_json_body(request: Request) -> bytes:
    buffered = bytearray()
    async for chunk in request.stream():
        if len(buffered) + len(chunk) > MAX_JSON_BYTES:
            raise InvalidJsonPayload("JSON request body is too large")
        buffered.extend(chunk)
    raw = bytes(buffered)
    request._body = raw
    return raw


def is_approved_json_media_type(value: str) -> tuple[bool, list[str]]:
    parts = [part.strip() for part in value.split(";")]
    media_type = parts[0].lower()
    if media_type == "application/json":
        approved = True
    elif media_type.startswith("application/") and media_type.endswith("+json"):
        subtype = media_type.removeprefix("application/")
        prefix = subtype[:-5]
        approved = bool(prefix) and all(character in MEDIA_TYPE_TOKEN_CHARACTERS for character in subtype)
    else:
        approved = False
    return approved, parts[1:]


def create_app(store: Store | None = None) -> FastAPI:
    mode = os.getenv("RAPID_MODE", "FIXTURE")
    if mode != "FIXTURE":
        raise RuntimeError("FIXTURE_MODE_REQUIRED: RAPID-01 refuses non-fixture startup")
    default_db = Path(os.getenv("RAPID_DB", Path(__file__).resolve().parents[2] / "data" / "rapid-demo.sqlite3"))
    active_store = store or Store(default_db)
    app = FastAPI(title="Revenue Leak Recovery", version="0.1.0")
    app.state.store = active_store
    app.add_middleware(CORSMiddleware, allow_origins=["http://127.0.0.1:4173", "http://localhost:4173"], allow_methods=["GET", "POST"], allow_headers=["Content-Type"])

    @app.middleware("http")
    async def reject_ambiguous_json(request: Request, call_next):
        if request.method in {"POST", "PUT", "PATCH"}:
            content_type_values = [
                value.decode("latin-1")
                for name, value in request.scope.get("headers", [])
                if name.lower() == b"content-type"
            ]
            approved_media_type, content_type_parameters = (
                is_approved_json_media_type(content_type_values[0])
                if len(content_type_values) == 1
                else (False, [])
            )
            parameters_are_valid = all(JSON_CHARSET_PARAMETER.fullmatch(part) for part in content_type_parameters)
            if not approved_media_type or not parameters_are_valid or len(content_type_parameters) > 1:
                return JSONResponse(
                    status_code=415,
                    content={
                        "detail": {
                            "code": "UNSUPPORTED_MEDIA_TYPE",
                            "message": "Mutation bodies require strict UTF-8 JSON",
                        }
                    },
                )
            content_length_values = [
                value.decode("latin-1")
                for name, value in request.scope.get("headers", [])
                if name.lower() == b"content-length"
            ]
            if (
                len(content_length_values) > 1
                or (
                    len(content_length_values) == 1
                    and (
                        not re.fullmatch(r"[0-9]{1,10}", content_length_values[0])
                        or int(content_length_values[0]) > MAX_JSON_BYTES
                    )
                )
            ):
                return JSONResponse(
                    status_code=400,
                    content={"detail": {"code": "INVALID_JSON", "message": "Request body is not valid JSON"}},
                )
            try:
                raw = await read_bounded_json_body(request)
                if raw:
                    if len(raw) > MAX_JSON_BYTES:
                        raise InvalidJsonPayload("JSON request body is too large")
                    decoded = raw.decode("utf-8", errors="strict")
                    parsed = json.loads(
                        decoded,
                        object_pairs_hook=reject_duplicate_keys,
                        parse_constant=reject_non_finite_constant,
                        parse_int=parse_bounded_int,
                        parse_float=parse_bounded_float,
                    )
                    validate_json_structure(parsed)
            except DuplicateJsonKey:
                return JSONResponse(
                    status_code=400,
                    content={"detail": {"code": "DUPLICATE_JSON_KEY", "message": "Duplicate JSON key"}},
                )
            except (
                json.JSONDecodeError,
                UnicodeDecodeError,
                NonFiniteJsonConstant,
                InvalidJsonPayload,
                RecursionError,
                ValueError,
            ):
                return JSONResponse(
                    status_code=400,
                    content={"detail": {"code": "INVALID_JSON", "message": "Request body is not valid JSON"}},
                )
        return await call_next(request)

    @app.exception_handler(DomainError)
    async def domain_error_handler(_: Request, exc: DomainError) -> JSONResponse:
        return JSONResponse(status_code=exc.status_code, content={"detail": {"code": exc.code, "message": exc.message}})

    @app.get("/api/health")
    def health() -> dict:
        return {
            "status": "HEALTHY",
            "mode": "FIXTURE",
            "tenant_id": TENANT,
            "banner": "FIXTURE DEMO — NO LIVE SYSTEMS",
            "kill_switch": active_store.kill_switch_state(),
            "external_effect_counters": {
                "provider_accounts": 0,
                "network_calls": 0,
                "external_reads": 0,
                "external_writes": 0,
                "external_sends": 0,
                "spend": 0,
                "money_movement": 0,
                "deployments": 0,
            },
        }

    @app.get("/api/connectors")
    def connectors() -> list[dict]:
        return connector_health()

    @app.post("/api/demo/reset")
    def reset(body: ExecuteRequest) -> dict:
        return active_store.reset(body.tenant_id)

    @app.post("/api/demo/run")
    def run(body: ExecuteRequest) -> dict:
        return active_store.run(body.tenant_id)

    @app.get("/api/cases")
    def cases(tenant_id: str = Query(...)) -> list[dict]:
        return active_store.list_cases(tenant_id)

    @app.get("/api/cases/{case_id}")
    def case_detail(case_id: str, tenant_id: str = Query(...)) -> dict:
        return active_store.get_case(tenant_id, case_id)

    @app.post("/api/cases/{case_id}/approve")
    def approve(case_id: str, body: ApproveRequest) -> dict:
        return active_store.approve(body.tenant_id, case_id, body.expected_proposal_hash)

    @app.post("/api/cases/{case_id}/execute")
    def execute(case_id: str, body: ExecuteRequest) -> dict:
        return active_store.execute(body.tenant_id, case_id)

    @app.post("/api/cases/{case_id}/reconcile")
    def reconcile(case_id: str, body: ExecuteRequest) -> dict:
        return active_store.reconcile(body.tenant_id, case_id)

    @app.post("/api/cases/{case_id}/escalate")
    def escalate(case_id: str, body: ExecuteRequest) -> dict:
        return active_store.escalate(body.tenant_id, case_id)

    @app.post("/api/demo/advance-outcome")
    def advance_outcome(body: OutcomeRequest) -> dict:
        return active_store.advance_outcome(body.tenant_id, body.transition)

    @app.get("/api/cases/{case_id}/receipt")
    def receipt(case_id: str, tenant_id: str = Query(...)) -> dict:
        return active_store.receipt(tenant_id, case_id)

    @app.get("/api/cases/{case_id}/value-summary")
    def value_summary(case_id: str, tenant_id: str = Query(...)) -> dict:
        return active_store.value_summary(tenant_id, case_id)

    @app.post("/api/system/kill-switch")
    def kill_switch(body: KillSwitchRequest) -> dict:
        return active_store.kill_switch(body.tenant_id, body.enabled)

    ui_dist = Path(os.getenv("RAPID_UI_DIST", Path(__file__).resolve().parents[3] / "operator-ui" / "dist"))
    if ui_dist.exists():
        assets = ui_dist / "assets"
        if assets.exists():
            app.mount("/assets", StaticFiles(directory=assets), name="assets")

        @app.get("/{full_path:path}", include_in_schema=False)
        def ui(full_path: str) -> FileResponse:
            root = ui_dist.resolve()
            candidate = (root / full_path).resolve()
            safe_file = candidate.is_relative_to(root) and candidate.is_file()
            return FileResponse(candidate if safe_file else root / "index.html")

    return app


app = create_app()
