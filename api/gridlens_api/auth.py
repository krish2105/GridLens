"""Local demo sign-in (no passwords; labelled local-only). Signed cookie sessions, three roles, CSRF header."""
from __future__ import annotations

import os
import secrets
from pathlib import Path

import yaml
from fastapi import HTTPException, Request
from itsdangerous import BadSignature, SignatureExpired, URLSafeTimedSerializer

from . import store

ROOT = Path(__file__).resolve().parents[2]
COOKIE = "gridlens_session"
MAX_AGE_S = 8 * 3600
ROLES = {"viewer": {"read"}, "operator": {"read", "run", "request"}, "approver": {"read", "approve"}}
_DEV_SECRET = secrets.token_hex(32)


def _serializer() -> URLSafeTimedSerializer:
    return URLSafeTimedSerializer(
        os.environ.get("GRIDLENS_SECRET") or os.environ.get("GRIDLENS_SESSION_SECRET") or _DEV_SECRET,
        salt="gridlens-session")


def users() -> list[dict]:
    return yaml.safe_load((ROOT / "config" / "users.yaml").read_text())


def login(email: str) -> str:
    match = next((u for u in users() if u["email"] == email), None)
    if match is None:
        raise PermissionError("unknown demo account")
    with store.session() as con:
        store.ensure_demo(con, users())
    return _serializer().dumps({"email": match["email"], "role": match["role"], "name": match["name"]})


def current_user(request: Request) -> dict:
    token = request.cookies.get(COOKIE)
    if not token:
        raise HTTPException(401, "sign in first")
    try:
        return _serializer().loads(token, max_age=MAX_AGE_S)
    except (BadSignature, SignatureExpired) as exc:
        raise HTTPException(401, "session expired; sign in again") from exc


def csrf(request: Request) -> None:
    if request.method not in ("GET", "HEAD", "OPTIONS") and request.headers.get("x-requested-with") != "gridlens":
        raise HTTPException(403, "missing X-Requested-With header")


def need(operation: str):
    def dependency(request: Request) -> dict:
        csrf(request)
        user = current_user(request)
        if operation not in ROLES.get(user["role"], set()):
            raise HTTPException(403, f"{user['role']} may not {operation}")
        with store.session() as con:
            ws = store.workspace_of(con, user["email"])
        if ws is None:
            raise HTTPException(401, "no workspace for this account; sign in again")
        return {**user, "workspace": ws}
    return dependency
