"""Approval-bound requests (spec §9.2). A moved production schedule or a battery override affects tenants, so a second
person approves the exact payload (hash-bound, expiring, requester ≠ approver)."""
from __future__ import annotations

import hashlib
import json
import os
import threading
import uuid
from datetime import UTC, datetime, timedelta
from pathlib import Path

KINDS = ("job_schedule", "battery_override")
_lock = threading.Lock()


def var_dir() -> Path:
    d = Path(os.environ.get("GRIDLENS_VAR_DIR") or Path(__file__).resolve().parents[2] / "var")
    d.mkdir(parents=True, exist_ok=True)
    return d


def _file() -> Path:
    return var_dir() / "requests.json"


def _load() -> list[dict]:
    return json.loads(_file().read_text()) if _file().exists() else []


def _save(items: list[dict]) -> None:
    tmp = _file().with_suffix(".tmp")
    tmp.write_text(json.dumps(items, indent=2))
    tmp.replace(_file())


def payload_hash(payload: dict) -> str:
    return hashlib.sha256(json.dumps(payload, sort_keys=True, separators=(",", ":")).encode()).hexdigest()


def prepare(user: dict, kind: str, payload: dict, reason: str, ttl_minutes: int = 120) -> dict:
    if kind not in KINDS:
        raise ValueError(f"unknown request kind {kind}")
    req = {"id": uuid.uuid4().hex, "workspace": user.get("workspace", "demo"), "kind": kind, "payload": payload,
           "payload_hash": payload_hash(payload), "reason": reason, "status": "pending", "requested_by": user["email"],
           "decided_by": None,
           "created_at": datetime.now(UTC).isoformat(),
           "expires_at": (datetime.now(UTC) + timedelta(minutes=ttl_minutes)).isoformat()}
    with _lock:
        items = _load()
        items.append(req)
        _save(items)
    return req


def decide(user: dict, request_id: str, approve: bool, expected_hash: str) -> dict:
    with _lock:
        items = _load()
        req = next((r for r in items if r["id"] == request_id), None)
        # A request from another workspace is reported as not found.
        if req is None or req.get("workspace", "demo") != user.get("workspace", "demo"):
            raise KeyError(request_id)
        if req["requested_by"] == user["email"]:
            raise PermissionError("the requester cannot decide their own request")
        if req["status"] != "pending":
            raise ValueError(f"request is {req['status']}")
        if datetime.fromisoformat(req["expires_at"]) < datetime.now(UTC):
            req["status"] = "expired"
            _save(items)
            raise ValueError("request expired")
        if req["payload_hash"] != expected_hash:
            raise ValueError("payload changed since it was shown to the approver")
        req.update(status="approved" if approve else "rejected", decided_by=user["email"],
                   decided_at=datetime.now(UTC).isoformat())
        _save(items)
        return req


def list_requests(workspace: str | None = None) -> list[dict]:
    items = [r for r in _load() if workspace is None or r.get("workspace", "demo") == workspace]
    return sorted(items, key=lambda r: r["created_at"], reverse=True)


def approved_schedule(site: str, date: str) -> dict | None:
    for r in list_requests():
        p = r["payload"]
        if r["kind"] == "job_schedule" and r["status"] == "approved" and p["site"] == site and p["date"] == date:
            return p["schedule"]
    return None


def approved_override(live_id: str) -> dict | None:
    for r in list_requests():
        if r["kind"] == "battery_override" and r["status"] == "approved" and r["payload"]["live_id"] == live_id:
            return r["payload"]
    return None
