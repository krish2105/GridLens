"""Security basics a reviewer checks (Plan 6 Task 6): response headers, a request-size limit, rate limits per session
and IP, a cap on concurrent live sessions, and CSV cells that cannot become spreadsheet formulas.

The middleware is plain ASGI (not Starlette's BaseHTTPMiddleware) so streamed responses such as server-sent events
are passed through unbuffered. Rate-limit state is in memory: it is per process and resets on restart.
"""
from __future__ import annotations

import os
import threading
import time
import uuid

from fastapi import HTTPException, Request

from .auth import COOKIE

MAX_BODY_BYTES = 5 * 1024 * 1024
CSP = "default-src 'none'; frame-ancestors 'none'"
_DOCS_PATHS = ("/docs", "/redoc")                       # FastAPI's own pages load their scripts, so no CSP there
LIMITS = {"runs": (30, 3600), "uploads": (5, 3600), "copilot": (60, 3600)}   # name: (requests, per seconds)
LIVE_AT_ONCE = 3


def hosted() -> bool:
    return os.environ.get("GRIDLENS_MODE", "local") == "hosted"


def _headers(path: str) -> list[tuple[bytes, bytes]]:
    h = [(b"x-content-type-options", b"nosniff"), (b"referrer-policy", b"no-referrer")]
    if not path.startswith(_DOCS_PATHS):
        h.append((b"content-security-policy", CSP.encode()))
    if hosted():
        h.append((b"strict-transport-security", b"max-age=31536000; includeSubDomains"))
    return h


class _TooLarge(Exception):
    pass


async def _reply_413(send) -> None:
    body = b'{"detail":"request body over 5 MB"}'
    await send({"type": "http.response.start", "status": 413,
                "headers": [(b"content-type", b"application/json"), (b"content-length", str(len(body)).encode()),
                            *_headers("")]})
    await send({"type": "http.response.body", "body": body})


class SecurityMiddleware:
    """Adds the security headers to every response and rejects request bodies over 5 MB with 413 before the app
    parses them (by Content-Length, and by counting bytes when the body is sent without one)."""

    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return
        length = dict(scope["headers"]).get(b"content-length")
        if length is not None and length.isdigit() and int(length) > MAX_BODY_BYTES:
            await _reply_413(send)
            return
        extra, started, seen, too_large, replied = _headers(scope["path"]), False, 0, False, False

        async def counted_receive():
            nonlocal seen, too_large
            msg = await receive()
            if msg["type"] == "http.request":
                seen += len(msg.get("body", b""))
                if seen > MAX_BODY_BYTES:
                    too_large = True
                    raise _TooLarge
            return msg

        async def send_with_headers(msg):
            nonlocal started, replied
            if too_large:              # FastAPI turns any body-read error into 400; answer 413 instead
                if not replied:
                    replied = started = True
                    await _reply_413(send)
                return
            if msg["type"] == "http.response.start":
                started = True
                names = {k.lower() for k, _ in msg.get("headers", [])}
                msg = {**msg, "headers": [*msg.get("headers", []), *[(k, v) for k, v in extra if k not in names]]}
            await send(msg)

        try:
            await self.app(scope, counted_receive, send_with_headers)
        except _TooLarge:
            if not started:
                await _reply_413(send)


def install(app) -> None:
    app.add_middleware(SecurityMiddleware)


class Bucket:
    """Token bucket per client key: `capacity` requests, refilled at `per_s` tokens a second."""

    def __init__(self, capacity: int, per_s: float):
        self.capacity, self.per_s = capacity, per_s
        self._state: dict[str, tuple[float, float]] = {}
        self._lock = threading.Lock()

    def take(self, key: str, now: float | None = None) -> bool:
        now = time.monotonic() if now is None else now
        with self._lock:
            tokens, last = self._state.get(key, (float(self.capacity), now))
            tokens = min(float(self.capacity), tokens + (now - last) * self.per_s)
            if tokens < 1:
                self._state[key] = (tokens, now)
                return False
            self._state[key] = (tokens - 1, now)
            return True


_buckets = {name: Bucket(n, n / per) for name, (n, per) in LIMITS.items()}


def client_key(request: Request) -> str:
    ip = request.client.host if request.client else "unknown"
    return f"{request.cookies.get(COOKIE, '')}|{ip}"


def limit(name: str):
    """FastAPI dependency: 429 once the caller has used up the `name` budget in LIMITS."""
    bucket = _buckets[name]

    def dependency(request: Request) -> None:
        if not bucket.take(f"{name}:{client_key(request)}"):
            n, per = LIMITS[name]
            raise HTTPException(429, f"limit of {n} {name} per {per // 60} minutes reached; try again later",
                                headers={"Retry-After": "60"})
    return dependency


class Concurrency:
    """At most `n` things at once per client key (live sessions)."""

    def __init__(self, n: int):
        self.n = n
        self._held: dict[str, str] = {}                # token -> key
        self._lock = threading.Lock()

    def acquire(self, key: str) -> str:
        with self._lock:
            if sum(1 for k in self._held.values() if k == key) >= self.n:
                raise HTTPException(429, f"at most {self.n} live sessions at once; stop one first")
            token = uuid.uuid4().hex
            self._held[token] = key
            return token

    def release(self, token: str) -> None:
        with self._lock:
            self._held.pop(token, None)


live_sessions = Concurrency(LIVE_AT_ONCE)


def csv_cell(value):
    """Prefix text that a spreadsheet would read as a formula (= + - @) with an apostrophe (CSV injection)."""
    if isinstance(value, str) and value[:1] in ("=", "+", "-", "@"):
        return "'" + value
    return value
