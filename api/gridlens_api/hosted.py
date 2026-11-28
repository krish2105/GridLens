"""Hosted-demo settings (Plan 6 Task 5). `GRIDLENS_MODE` is `local` (default) or `hosted`. Hosted mode needs a session
secret of at least 32 characters from the environment (never from git), so the API refuses to start without one."""
from __future__ import annotations

import json
import os
from dataclasses import dataclass

from .approvals import var_dir

MODES = ("local", "hosted")
MIN_SECRET = 32


@dataclass(frozen=True)
class Settings:
    mode: str
    secret: str | None
    allowed_origin: str | None


def settings() -> Settings:
    mode = os.environ.get("GRIDLENS_MODE", "local")
    if mode not in MODES:
        raise RuntimeError(f"GRIDLENS_MODE must be one of {MODES}, not {mode!r}")
    secret = os.environ.get("GRIDLENS_SECRET") or os.environ.get("GRIDLENS_SESSION_SECRET") or None
    if mode == "hosted" and (secret is None or len(secret) < MIN_SECRET):
        raise RuntimeError(f"hosted mode needs GRIDLENS_SECRET of at least {MIN_SECRET} characters")
    return Settings(mode, secret, os.environ.get("GRIDLENS_ALLOWED_ORIGIN") or None)


def seed() -> dict | None:
    """The precomputed seed (runs and forecast caches) under var/seed/, described by manifest.json; None if absent."""
    path = var_dir() / "seed" / "manifest.json"
    return json.loads(path.read_text()) if path.exists() else None


def seed_version() -> str | None:
    s = seed()
    return s.get("version") if s else None
