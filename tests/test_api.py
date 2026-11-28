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
