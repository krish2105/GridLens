"""One SQLite file (var/gridlens.db, standard-library sqlite3, no ORM): workspaces, members, uploaded sites, the run
index and the audit log. Run bodies stay JSON files. Every read and write is scoped to a workspace."""
from __future__ import annotations

import json
import os
import sqlite3
import uuid
from collections.abc import Iterator
from contextlib import contextmanager
from datetime import UTC, datetime
from pathlib import Path

ROLES = ("viewer", "operator", "approver")
DEMO_WS, DEMO_NAME = "demo", "Demo park"

SCHEMA = """
CREATE TABLE IF NOT EXISTS workspaces (id TEXT PRIMARY KEY, name TEXT NOT NULL, created TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS members (
    ws TEXT NOT NULL REFERENCES workspaces(id), email TEXT NOT NULL, role TEXT NOT NULL, PRIMARY KEY (ws, email));
CREATE TABLE IF NOT EXISTS sites (
    id TEXT PRIMARY KEY, ws TEXT NOT NULL REFERENCES workspaces(id), name TEXT NOT NULL, meta TEXT NOT NULL,
    created TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS runs (
    id TEXT PRIMARY KEY, ws TEXT NOT NULL REFERENCES workspaces(id), meta TEXT NOT NULL, created TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS audit (
    ws TEXT NOT NULL, seq INTEGER NOT NULL, ts TEXT NOT NULL, actor TEXT NOT NULL, action TEXT NOT NULL,
    payload TEXT NOT NULL, prev_hash TEXT NOT NULL, hash TEXT NOT NULL, PRIMARY KEY (ws, seq));
"""


def _now() -> str:
    return datetime.now(UTC).isoformat()


def default_path() -> Path:
    d = Path(os.environ.get("GRIDLENS_VAR_DIR") or Path(__file__).resolve().parents[2] / "var")
    d.mkdir(parents=True, exist_ok=True)
    return d / "gridlens.db"


def connect(path: Path | str | None = None) -> sqlite3.Connection:
    con = sqlite3.connect(path or default_path())
    con.row_factory = sqlite3.Row
    con.execute("PRAGMA foreign_keys=ON")
    con.execute("PRAGMA journal_mode=WAL")
    con.executescript(SCHEMA)
    return con


@contextmanager
def session(path: Path | str | None = None) -> Iterator[sqlite3.Connection]:
    """A connection that is closed afterwards (``with sqlite3.connect()`` only commits)."""
    con = connect(path)
    try:
        yield con
    finally:
        con.close()


def create_workspace(con: sqlite3.Connection, name: str, owner_email: str, ws_id: str | None = None) -> str:
    ws = ws_id or uuid.uuid4().hex
    con.execute("INSERT INTO workspaces VALUES (?,?,?)", (ws, name, _now()))
    con.execute("INSERT INTO members VALUES (?,?,?)", (ws, owner_email, "approver"))
    con.commit()
    return ws


def add_member(con: sqlite3.Connection, ws: str, email: str, role: str) -> None:
    if role not in ROLES:
        raise ValueError(f"unknown role {role}")
    con.execute("INSERT OR REPLACE INTO members VALUES (?,?,?)", (ws, email, role))
    con.commit()


def ensure_demo(con: sqlite3.Connection, users: list[dict]) -> None:
    """Seed the demo accounts into workspace `demo` (idempotent)."""
    con.execute("INSERT OR IGNORE INTO workspaces VALUES (?,?,?)", (DEMO_WS, DEMO_NAME, _now()))
    for u in users:
        con.execute("INSERT OR IGNORE INTO members VALUES (?,?,?)", (DEMO_WS, u["email"], u["role"]))
    con.commit()


def workspace_of(con: sqlite3.Connection, email: str) -> str | None:
    row = con.execute("SELECT ws FROM members WHERE email=? ORDER BY ws LIMIT 1", (email,)).fetchone()
    return row["ws"] if row else None


def workspace_name(con: sqlite3.Connection, ws: str) -> str | None:
    row = con.execute("SELECT name FROM workspaces WHERE id=?", (ws,)).fetchone()
    return row["name"] if row else None


def role_in(con: sqlite3.Connection, ws: str, email: str) -> str | None:
    row = con.execute("SELECT role FROM members WHERE ws=? AND email=?", (ws, email)).fetchone()
    return row["role"] if row else None


def index_run(con: sqlite3.Connection, ws: str, run_id: str, meta: dict) -> None:
    con.execute("INSERT INTO runs VALUES (?,?,?,?)", (run_id, ws, json.dumps(meta, sort_keys=True), _now()))
    con.commit()


def list_runs(con: sqlite3.Connection, ws: str) -> list[dict]:
    rows = con.execute("SELECT id, meta, created FROM runs WHERE ws=? ORDER BY created DESC", (ws,)).fetchall()
    return [{"id": r["id"], "created": r["created"], **json.loads(r["meta"])} for r in rows]


def run_workspace(con: sqlite3.Connection, run_id: str) -> str | None:
    row = con.execute("SELECT ws FROM runs WHERE id=?", (run_id,)).fetchone()
    return row["ws"] if row else None
