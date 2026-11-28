import json

import pytest
from fastapi.testclient import TestClient

from gridlens_api import hosted
from gridlens_api.app import app


@pytest.fixture(autouse=True)
def env(tmp_path, monkeypatch):
    monkeypatch.setenv("GRIDLENS_VAR_DIR", str(tmp_path))
    for k in ("GRIDLENS_MODE", "GRIDLENS_SECRET", "GRIDLENS_SESSION_SECRET", "GRIDLENS_ALLOWED_ORIGIN"):
        monkeypatch.delenv(k, raising=False)
    return tmp_path


def test_hosted_mode_refuses_to_start_without_a_secret(monkeypatch):
    monkeypatch.setenv("GRIDLENS_MODE", "hosted")
    with pytest.raises(RuntimeError, match="GRIDLENS_SECRET"):
        hosted.settings()
    with pytest.raises(RuntimeError, match="GRIDLENS_SECRET"), TestClient(app):
        pass


def test_unknown_mode_is_rejected(monkeypatch):
    monkeypatch.setenv("GRIDLENS_MODE", "production")
    with pytest.raises(RuntimeError, match="GRIDLENS_MODE"):
        hosted.settings()


def test_local_mode_needs_no_secret():
    s = hosted.settings()
    assert s.mode == "local" and s.secret is None


def test_health_reports_the_mode_and_the_seed_version(env, monkeypatch):
    monkeypatch.setenv("GRIDLENS_MODE", "hosted")
    monkeypatch.setenv("GRIDLENS_SECRET", "s" * 32)
    (env / "seed").mkdir()
    (env / "seed" / "manifest.json").write_text(json.dumps({"version": "seed-2026-12-01", "runs": []}))
    with TestClient(app, base_url="https://testserver") as c:
        assert c.get("/api/health").json() == {"status": "ok", "mode": "hosted", "seed": "seed-2026-12-01"}


def test_health_without_a_seed():
    assert TestClient(app).get("/api/health").json() == {"status": "ok", "mode": "local", "seed": None}


def test_the_hosted_secret_signs_sessions(monkeypatch):
    from gridlens_api import auth

    monkeypatch.setenv("GRIDLENS_SECRET", "a" * 32)
    token = auth.login("viewer@gridlens.local")
    monkeypatch.setenv("GRIDLENS_SECRET", "b" * 32)
    with pytest.raises(Exception, match="(?i)signature"):
        auth._serializer().loads(token)


def test_no_training_endpoints_exist():
    assert not [r.path for r in app.routes if "train" in getattr(r, "path", "")]


def test_render_blueprint_matches_the_app():
    from pathlib import Path

    import yaml

    root = Path(__file__).resolve().parents[1]
    svc = yaml.safe_load((root / "render.yaml").read_text())["services"][0]
    assert (root / svc["dockerfilePath"]).exists()
    assert svc["healthCheckPath"] in {r.path for r in app.routes}
    assert svc["branch"] == "main" and svc["plan"] == "free"
    env = {e["key"]: e for e in svc["envVars"]}
    assert env["GRIDLENS_MODE"]["value"] == "hosted"
    assert env["GRIDLENS_SECRET"] == {"key": "GRIDLENS_SECRET", "sync": False}      # never a value in git
