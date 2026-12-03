"""Lambda entry point for the HTTP API (API Gateway v2, JWT authorizer in front)."""

from __future__ import annotations

import base64
import json
import logging
import os

from .api import Api, User
from .store import default_store

log = logging.getLogger()
log.setLevel(logging.INFO)
_api: Api | None = None


def _get_api() -> Api:
    global _api
    if _api is None:
        from .aws import Aws

        _api = Api(default_store(), Aws())
    return _api


def response(status: int, body: object) -> dict:
    return {"statusCode": status, "headers": {"content-type": "application/json; charset=utf-8", "cache-control": "no-store"},
            "body": json.dumps(body, ensure_ascii=False)}


def handler(event: dict, _context: object = None) -> dict:
    claims = (((event.get("requestContext") or {}).get("authorizer") or {}).get("jwt") or {}).get("claims") or {}
    email = str(claims.get("email", "")).lower()
    if not claims.get("sub") or not email:
        return response(401, {"error": "unauthorized"})
    if os.environ.get("INVITED_EMAILS_PARAM"):
        from .aws import invited_emails

        if email not in invited_emails():  # removed from the allowlist after signing up
            return response(403, {"error": "Доступ по приглашению"})

    raw = event.get("body") or ""
    if event.get("isBase64Encoded"):
        raw = base64.b64decode(raw).decode("utf-8")
    try:
        body = json.loads(raw) if raw else {}
    except json.JSONDecodeError:
        return response(400, {"error": "invalid json"})

    http = event["requestContext"]["http"]
    user = User(sub=claims["sub"], email=email, name=str(claims.get("name") or claims.get("given_name") or ""))
    try:
        status, payload = _get_api().handle(user, http["method"], event.get("rawPath") or http["path"],
                                            event.get("queryStringParameters") or {}, body)
    except Exception:  # noqa: BLE001 — never leak internals to the client
        log.exception("unhandled error")
        return response(500, {"error": "Что-то пошло не так"})
    return response(status, payload)
