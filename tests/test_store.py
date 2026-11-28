import json

import pytest

from gridlens_api import approvals, audit, store


def test_workspaces_are_isolated(tmp_path):
    con = store.connect(tmp_path / "g.db")
    a = store.create_workspace(con, "Park A", "a@x.test")
    b = store.create_workspace(con, "Park B", "b@x.test")
    store.index_run(con, a, "run-a", {"site": "demo"})
    assert [r["id"] for r in store.list_runs(con, a)] == ["run-a"]
    assert store.list_runs(con, b) == []
    assert store.run_workspace(con, "run-a") == a


def test_audit_chain_detects_tampering(tmp_path):
    con = store.connect(tmp_path / "g.db")
    ws = store.create_workspace(con, "Park", "o@x.test")
    for i in range(5):
        audit.append(con, ws, "o@x.test", "run", {"i": i})
    assert audit.verify(con, ws)
    con.execute("UPDATE audit SET payload=? WHERE seq=3", (json.dumps({"i": 99}),))
    assert not audit.verify(con, ws)


def test_deleting_an_audit_entry_breaks_the_chain(tmp_path):
    con = store.connect(tmp_path / "g.db")
    ws = store.create_workspace(con, "Park", "o@x.test")
    for i in range(3):
        audit.append(con, ws, "o@x.test", "run", {"i": i})
    con.execute("DELETE FROM audit WHERE seq=2")
    assert not audit.verify(con, ws)
    assert [e["seq"] for e in audit.entries(con, ws)] == [1, 3]


def test_members_and_roles(tmp_path):
    con = store.connect(tmp_path / "g.db")
    ws = store.create_workspace(con, "Park", "owner@x.test")
    store.add_member(con, ws, "op@x.test", "operator")
    assert store.workspace_of(con, "op@x.test") == ws
    assert store.role_in(con, ws, "owner@x.test") == "approver"
    assert store.role_in(con, ws, "op@x.test") == "operator"
    assert store.workspace_of(con, "nobody@x.test") is None
    with pytest.raises(ValueError):
        store.add_member(con, ws, "x@x.test", "superuser")


def test_demo_accounts_are_seeded_into_the_demo_workspace(tmp_path):
    con = store.connect(tmp_path / "g.db")
    store.ensure_demo(con, [{"email": "v@x.test", "role": "viewer"}, {"email": "a@x.test", "role": "approver"}])
    store.ensure_demo(con, [{"email": "v@x.test", "role": "viewer"}])          # idempotent
    assert store.workspace_of(con, "v@x.test") == "demo" and store.role_in(con, "demo", "a@x.test") == "approver"


def test_approvals_are_scoped_to_the_workspace(tmp_path, monkeypatch):
    monkeypatch.setenv("GRIDLENS_VAR_DIR", str(tmp_path))
    op = {"email": "op@a.test", "role": "operator", "workspace": "A"}
    other = {"email": "ap@b.test", "role": "approver", "workspace": "B"}
    req = approvals.prepare(op, "job_schedule", {"site": "demo", "date": "2018-11-05", "schedule": {}}, "move job")
    assert approvals.list_requests("B") == [] and len(approvals.list_requests("A")) == 1
    with pytest.raises(KeyError):
        approvals.decide(other, req["id"], True, req["payload_hash"])
