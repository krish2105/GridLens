"""Hash-chained audit log per workspace. Each entry's hash covers the previous hash, so editing, inserting or deleting
an entry breaks `verify`. Tamper-evident, not tamper-proof: anyone who can write the database can rebuild the chain."""
from __future__ import annotations

import hashlib
import json
import sqlite3
from datetime import UTC, datetime

GENESIS = "0" * 64


def _digest(prev: str, ts: str, actor: str, action: str, payload: str) -> str:
    return hashlib.sha256("\x1f".join([prev, ts, actor, action, payload]).encode()).hexdigest()


def append(con: sqlite3.Connection, ws: str, actor: str, action: str, payload: dict) -> str:
    row = con.execute("SELECT seq, hash FROM audit WHERE ws=? ORDER BY seq DESC LIMIT 1", (ws,)).fetchone()
    seq, prev = (row[0] + 1, row[1]) if row else (1, GENESIS)
    ts, body = datetime.now(UTC).isoformat(), json.dumps(payload, sort_keys=True, separators=(",", ":"))
    h = _digest(prev, ts, actor, action, body)
    con.execute("INSERT INTO audit VALUES (?,?,?,?,?,?,?,?)", (ws, seq, ts, actor, action, body, prev, h))
    con.commit()
    return h


def entries(con: sqlite3.Connection, ws: str) -> list[dict]:
    rows = con.execute("SELECT seq, ts, actor, action, payload, prev_hash, hash FROM audit WHERE ws=? ORDER BY seq",
                       (ws,)).fetchall()
    return [{"seq": r[0], "ts": r[1], "actor": r[2], "action": r[3], "payload": json.loads(r[4]), "prev_hash": r[5],
             "hash": r[6]} for r in rows]


def verify(con: sqlite3.Connection, ws: str) -> bool:
    prev, expected_seq = GENESIS, 1
    for seq, ts, actor, action, payload, prev_hash, h in con.execute(
            "SELECT seq, ts, actor, action, payload, prev_hash, hash FROM audit WHERE ws=? ORDER BY seq", (ws,)):
        if seq != expected_seq or prev_hash != prev or _digest(prev, ts, actor, action, payload) != h:
            return False
        prev, expected_seq = h, seq + 1
    return True
