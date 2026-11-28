import pytest
from fastapi import Depends, FastAPI, HTTPException
from fastapi.testclient import TestClient

from gridlens_api import security
from gridlens_api.app import app

H = {"X-Requested-With": "gridlens"}


@pytest.fixture(autouse=True)
def var_dir(tmp_path, monkeypatch):
    monkeypatch.setenv("GRIDLENS_VAR_DIR", str(tmp_path))
    for k in ("GRIDLENS_MODE", "GRIDLENS_SECRET", "GRIDLENS_SESSION_SECRET"):
        monkeypatch.delenv(k, raising=False)


@pytest.mark.parametrize("path", ["/api/health", "/api/me", "/api/nope"])
def test_every_api_response_carries_the_security_headers(path):
    r = TestClient(app).get(path)
    assert r.headers["content-security-policy"] == "default-src 'none'; frame-ancestors 'none'"
    assert r.headers["x-content-type-options"] == "nosniff"
    assert r.headers["referrer-policy"] == "no-referrer"
    assert "strict-transport-security" not in r.headers           # local mode is plain http


def test_hosted_mode_adds_hsts_and_secure_cookies(monkeypatch):
    monkeypatch.setenv("GRIDLENS_MODE", "hosted")
    monkeypatch.setenv("GRIDLENS_SECRET", "s" * 32)
    c = TestClient(app, base_url="https://testserver")
    assert c.get("/api/health").headers["strict-transport-security"].startswith("max-age=")
    cookie = c.post("/api/auth/login", json={"email": "viewer@gridlens.local"}, headers=H).headers["set-cookie"]
    assert "secure" in cookie.lower() and "httponly" in cookie.lower()


def test_local_cookie_is_not_marked_secure():
    cookie = TestClient(app).post("/api/auth/login", json={"email": "viewer@gridlens.local"},
                                  headers=H).headers["set-cookie"]
    assert "secure" not in cookie.lower()


def test_request_bodies_over_5_mb_get_413_before_parsing():
    c = TestClient(app)
    big = b"x" * (5 * 1024 * 1024 + 1)
    r = c.post("/api/auth/login", content=big, headers={**H, "content-type": "application/json"})
    assert r.status_code == 413


def test_rate_limit_lets_30_runs_an_hour_then_429():
    mini = FastAPI()

    @mini.post("/run")
    def run(_=Depends(security.limit("runs"))):
        return {"ok": True}

    c = TestClient(mini)
    codes = [c.post("/run").status_code for _ in range(31)]
    assert codes[:30] == [200] * 30 and codes[30] == 429


def test_limits_are_kept_per_client():
    bucket = security.Bucket(capacity=2, per_s=2 / 3600)
    assert bucket.take("a", now=0) and bucket.take("a", now=0) and not bucket.take("a", now=0)
    assert bucket.take("b", now=0)
    assert bucket.take("a", now=1800)                              # refills at 2 per hour


def test_live_sessions_are_capped_at_three_at_once():
    gate = security.Concurrency(3)
    held = [gate.acquire("c") for _ in range(3)]
    with pytest.raises(HTTPException) as exc:
        gate.acquire("c")
    assert exc.value.status_code == 429
    gate.release(held[0])
    assert gate.acquire("c")


@pytest.mark.parametrize("cell,safe", [("=SUM(A1)", "'=SUM(A1)"), ("+1", "'+1"), ("-2", "'-2"), ("@x", "'@x"),
                                       ("T4", "T4"), (12.5, 12.5), ("", "")])
def test_csv_cells_that_could_be_formulas_are_prefixed(cell, safe):
    assert security.csv_cell(cell) == safe


def test_chunked_bodies_over_5_mb_also_get_413():
    def chunks():                                   # a generator body is sent without Content-Length
        for _ in range(6):
            yield b"x" * (1024 * 1024)

    r = TestClient(app).post("/api/auth/login", content=chunks(), headers={**H, "content-type": "application/json"})
    assert r.status_code == 413
