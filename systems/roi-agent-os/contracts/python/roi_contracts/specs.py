"""Dependency-free structural validation for checked-in OpenAPI and AsyncAPI contracts."""

from __future__ import annotations

import re
from typing import Any

JSON_SCHEMA_TYPES = {"null", "boolean", "object", "array", "number", "string", "integer"}
HTTP_METHODS = {"get", "post", "put", "patch", "delete", "options", "head", "trace"}


def _resolve_local_ref(document: dict[str, Any], reference: str) -> bool:
    if not reference.startswith("#/"):
        return False
    current: Any = document
    for token in reference[2:].split("/"):
        token = token.replace("~1", "/").replace("~0", "~")
        if not isinstance(current, dict) or token not in current:
            return False
        current = current[token]
    return True


def _collect_refs(value: Any) -> list[str]:
    refs: list[str] = []
    if isinstance(value, dict):
        for key, item in value.items():
            if key == "$ref" and isinstance(item, str):
                refs.append(item)
            else:
                refs.extend(_collect_refs(item))
    elif isinstance(value, list):
        for item in value:
            refs.extend(_collect_refs(item))
    return refs


def _schema_errors(schema: Any, path: str) -> list[str]:
    if not isinstance(schema, dict):
        return [f"{path}: schema must be an object"]
    errors: list[str] = []
    schema_type = schema.get("type")
    if schema_type is not None:
        types = [schema_type] if isinstance(schema_type, str) else schema_type
        if not isinstance(types, list) or not types:
            errors.append(f"{path}.type: must be a string or non-empty array")
        elif any(item not in JSON_SCHEMA_TYPES for item in types):
            errors.append(f"{path}.type: unsupported JSON Schema type")
    properties = schema.get("properties")
    if properties is not None:
        if not isinstance(properties, dict):
            errors.append(f"{path}.properties: must be an object")
        else:
            for name, child in properties.items():
                errors.extend(_schema_errors(child, f"{path}.properties.{name}"))
    required = schema.get("required")
    if required is not None:
        if not isinstance(required, list) or not all(isinstance(item, str) for item in required):
            errors.append(f"{path}.required: must be an array of strings")
        elif isinstance(properties, dict) and not set(required).issubset(properties):
            errors.append(f"{path}.required: names must exist in properties")
    items = schema.get("items")
    if items is not None:
        errors.extend(_schema_errors(items, f"{path}.items"))
    for keyword in ("oneOf", "allOf", "anyOf"):
        variants = schema.get(keyword)
        if variants is not None:
            if not isinstance(variants, list) or not variants:
                errors.append(f"{path}.{keyword}: must be a non-empty array")
            else:
                for index, variant in enumerate(variants):
                    errors.extend(_schema_errors(variant, f"{path}.{keyword}[{index}]"))
    additional = schema.get("additionalProperties")
    if additional is not None and not isinstance(additional, (bool, dict)):
        errors.append(f"{path}.additionalProperties: must be boolean or schema")
    return errors


def _validate_common(document: dict[str, Any], version_key: str, expected: str) -> list[str]:
    errors: list[str] = []
    if document.get(version_key) != expected:
        errors.append(f"{version_key} must be {expected}")
    info = document.get("info")
    if not isinstance(info, dict) or not isinstance(info.get("title"), str):
        errors.append("info.title is required")
    if not isinstance(info, dict) or info.get("version") != "1.0.0":
        errors.append("info.version must be 1.0.0")
    for reference in _collect_refs(document):
        if not _resolve_local_ref(document, reference):
            errors.append(f"unresolved local reference: {reference}")
    return errors


def _validate_component_schemas(document: dict[str, Any]) -> list[str]:
    schemas = document.get("components", {}).get("schemas")
    if not isinstance(schemas, dict) or not schemas:
        return ["components.schemas must be a non-empty object"]
    errors: list[str] = []
    for name, schema in schemas.items():
        errors.extend(_schema_errors(schema, f"components.schemas.{name}"))
    return errors


def validate_openapi_document(document: dict[str, Any]) -> list[str]:
    errors = _validate_common(document, "openapi", "3.1.0")
    errors.extend(_validate_component_schemas(document))
    paths = document.get("paths")
    operation_ids: set[str] = set()
    if not isinstance(paths, dict) or not paths:
        errors.append("paths must be a non-empty object")
        return sorted(set(errors))
    for path, path_item in paths.items():
        if not isinstance(path, str) or not path.startswith("/"):
            errors.append(f"invalid OpenAPI path: {path}")
        if not isinstance(path_item, dict):
            errors.append(f"path item must be an object: {path}")
            continue
        for method, operation in path_item.items():
            coordinate = f"{method.upper()} {path}"
            if method not in HTTP_METHODS:
                errors.append(f"unsupported OpenAPI method: {method}")
                continue
            if not isinstance(operation, dict):
                errors.append(f"operation must be an object: {coordinate}")
                continue
            operation_id = operation.get("operationId")
            if not isinstance(operation_id, str) or not operation_id:
                errors.append(f"operationId required: {coordinate}")
            elif operation_id in operation_ids:
                errors.append(f"duplicate operationId: {operation_id}")
            else:
                operation_ids.add(operation_id)
            request_body = operation.get("requestBody")
            if not isinstance(request_body, dict) or not isinstance(
                request_body.get("content"), dict
            ):
                errors.append(f"requestBody.content required: {coordinate}")
            responses = operation.get("responses")
            if not isinstance(responses, dict) or not responses:
                errors.append(f"responses must be a non-empty object: {coordinate}")
                continue
            for status, response in responses.items():
                if status != "default" and re.fullmatch(r"[1-5][0-9X]{2}", str(status)) is None:
                    errors.append(f"invalid response status {status}: {coordinate}")
                if not isinstance(response, dict) or not isinstance(
                    response.get("description"), str
                ):
                    errors.append(f"response description required for {status}: {coordinate}")
    return sorted(set(errors))


def validate_asyncapi_document(document: dict[str, Any]) -> list[str]:
    errors = _validate_common(document, "asyncapi", "3.0.0")
    errors.extend(_validate_component_schemas(document))
    channels = document.get("channels")
    operations = document.get("operations")
    components = document.get("components")
    if not isinstance(channels, dict) or not channels:
        errors.append("channels must be a non-empty object")
    else:
        for name, channel in channels.items():
            if not isinstance(channel, dict):
                errors.append(f"channel must be an object: {name}")
                continue
            if not isinstance(channel.get("address"), str):
                errors.append(f"channel address required: {name}")
            if not isinstance(channel.get("messages"), dict) or not channel["messages"]:
                errors.append(f"channel messages required: {name}")
    if not isinstance(operations, dict) or not operations:
        errors.append("operations must be a non-empty object")
    else:
        for name, operation in operations.items():
            if not isinstance(operation, dict):
                errors.append(f"operation must be an object: {name}")
                continue
            if operation.get("action") not in {"send", "receive"}:
                errors.append(f"operation action invalid: {name}")
            if not isinstance(operation.get("channel"), dict):
                errors.append(f"operation channel required: {name}")
            if not isinstance(operation.get("messages"), list) or not operation["messages"]:
                errors.append(f"operation messages required: {name}")
    if not isinstance(components, dict):
        errors.append("components must be an object")
    else:
        messages = components.get("messages")
        if not isinstance(messages, dict) or not messages:
            errors.append("components.messages must be a non-empty object")
        else:
            for name, message in messages.items():
                if not isinstance(message, dict) or not isinstance(message.get("payload"), dict):
                    errors.append(f"message payload required: {name}")
    return sorted(set(errors))
