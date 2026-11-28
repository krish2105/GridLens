import pytest

from gridlens_api import approvals, auth


@pytest.fixture(autouse=True)
def var_dir(tmp_path, monkeypatch):
    monkeypatch.setenv("GRIDLENS_VAR_DIR", str(tmp_path))


def test_login_knows_only_configured_accounts():
    assert auth.login("operator@gridlens.local")
    with pytest.raises(PermissionError):
        auth.login("stranger@example.com")


def test_requester_cannot_approve_and_the_hash_must_match():
    op = {"email": "operator@gridlens.local", "role": "operator"}
    ap = {"email": "approver@gridlens.local", "role": "approver"}
    payload = {"site": "demo", "date": "2018-11-05", "schedule": {"T2-J1": 60}}
    req = approvals.prepare(op, "job_schedule", payload, "move rolling-mill job to the cheap window")
    with pytest.raises(PermissionError):
        approvals.decide(op, req["id"], True, req["payload_hash"])
    with pytest.raises(ValueError, match="changed"):
        approvals.decide(ap, req["id"], True, "0" * 64)
    done = approvals.decide(ap, req["id"], True, req["payload_hash"])
    assert done["status"] == "approved"
    assert approvals.approved_schedule("demo", "2018-11-05") == {"T2-J1": 60}


def test_studies_come_from_the_registry_and_committed_metrics(tmp_path, monkeypatch):
    import json

    from gridlens_api import studies

    (tmp_path / "evaluations").mkdir()
    (tmp_path / "evaluations" / "study_registry.json").write_text(json.dumps({"about": "t", "experiments": {
        "GF1-20261210T000000Z": {"status": "current", "headline": "h", "notes": ""},
        "MB1-20261211T000000Z": {"status": "exploratory", "headline": None, "notes": ""}}}))
    run = tmp_path / "artifacts" / "experiments" / "GF1-20261210T000000Z"
    run.mkdir(parents=True)
    (run / "metrics.json").write_text(json.dumps({"test": {"mae": 1.5}}))
    monkeypatch.setattr(studies, "ROOT", tmp_path)
    out = studies.list_studies()
    assert [s["study"] for s in out] == ["GF1", "MB1"]
    assert out[0]["metrics"] == {"test": {"mae": 1.5}} and out[0]["status"] == "current"
    assert out[1]["metrics"] is None


# --- HTTP API (Plan 4 Task 3). Endpoints that need Plans 2-3 (runs, live, sites, jobs, commitment) are tested later.
from fastapi.testclient import TestClient  # noqa: E402

from gridlens_api.app import app  # noqa: E402

H = {"X-Requested-With": "gridlens"}
SCHEDULE = {"kind": "job_schedule", "payload": {"site": "demo", "date": "2018-11-05", "schedule": {"T2-J1": 60}},
            "reason": "move rolling-mill job to the cheap window"}


def client_as(email):
    c = TestClient(app)
    assert c.post("/api/auth/login", json={"email": email}, headers=H).status_code == 200
    return c


def test_reads_need_a_signed_in_user():
    anon = TestClient(app)
    assert anon.get("/api/health").json() == {"status": "ok"}
    assert anon.get("/api/me").status_code == 401
    assert anon.get("/api/requests").status_code == 401
    assert client_as("viewer@gridlens.local").get("/api/me").json()["role"] == "viewer"


def test_login_needs_the_csrf_header_and_a_known_account():
    c = TestClient(app)
    assert c.post("/api/auth/login", json={"email": "viewer@gridlens.local"}).status_code == 403
    assert c.post("/api/auth/login", json={"email": "stranger@example.com"}, headers=H).status_code == 403


def test_roles_and_csrf_are_enforced_on_requests():
    viewer, op = client_as("viewer@gridlens.local"), client_as("operator@gridlens.local")
    assert viewer.post("/api/requests", json=SCHEDULE, headers=H).status_code == 403
    assert op.post("/api/requests", json=SCHEDULE).status_code == 403            # no CSRF header
    r = op.post("/api/requests", json=SCHEDULE, headers=H)
    assert r.status_code == 200 and r.json()["status"] == "pending"


def test_approval_over_http_is_bound_to_the_payload_hash():
    op, ap = client_as("operator@gridlens.local"), client_as("approver@gridlens.local")
    req = op.post("/api/requests", json=SCHEDULE, headers=H).json()
    assert op.post(f"/api/requests/{req['id']}/approve", json={"payload_hash": req["payload_hash"]},
                   headers=H).status_code == 403                                  # operator may not approve
    assert ap.post(f"/api/requests/{req['id']}/approve", json={"payload_hash": "0" * 64},
                   headers=H).status_code == 409
    assert ap.post("/api/requests/nope/approve", json={"payload_hash": "0" * 64}, headers=H).status_code == 404
    done = ap.post(f"/api/requests/{req['id']}/approve", json={"payload_hash": req["payload_hash"]}, headers=H)
    assert done.status_code == 200 and done.json()["status"] == "approved"
    assert [r["status"] for r in ap.get("/api/requests").json()] == ["approved"]


def test_studies_endpoint_lists_the_registry():
    assert client_as("viewer@gridlens.local").get("/api/studies").json() == []


def test_cookie_is_http_only_and_strict():
    c = TestClient(app)
    r = c.post("/api/auth/login", json={"email": "viewer@gridlens.local"}, headers=H)
    cookie = r.headers["set-cookie"].lower()
    assert "httponly" in cookie and "samesite=strict" in cookie


def test_startup_states_that_demo_sign_in_is_local_only(caplog):
    caplog.set_level("WARNING", logger="gridlens")
    with TestClient(app):
        pass
    assert "demo sign-in: local use only" in caplog.text


def test_bad_request_bodies_are_422_not_500():
    op = client_as("operator@gridlens.local")
    assert op.post("/api/requests", json={**SCHEDULE, "kind": "magic"}, headers=H).status_code == 422
    assert op.post("/api/requests", json={**SCHEDULE, "reason": ""}, headers=H).status_code == 422


def test_workspace_and_audit_endpoints():
    viewer, op, ap = (client_as(f"{r}@gridlens.local") for r in ("viewer", "operator", "approver"))
    assert viewer.get("/api/workspaces/me").json() == {"id": "demo", "name": "Demo park", "role": "viewer"}
    assert viewer.get("/api/audit").status_code == 403
    req = op.post("/api/requests", json=SCHEDULE, headers=H).json()
    ap.post(f"/api/requests/{req['id']}/approve", json={"payload_hash": req["payload_hash"]}, headers=H)
    body = ap.get("/api/audit").json()
    assert body["verified"] is True
    assert [(e["actor"], e["action"]) for e in body["entries"]] == [
        ("operator@gridlens.local", "request.created"), ("approver@gridlens.local", "request.approved")]
    assert viewer.get("/api/runs").json() == []
