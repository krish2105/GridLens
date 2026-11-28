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
