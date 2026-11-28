import json

import pytest

from scripts import course_metrics as cm


def _setup(tmp_path, status="current"):
    reg = tmp_path / "study_registry.json"
    exp = tmp_path / "experiments"
    (exp / "GF1-20261210T000000Z").mkdir(parents=True)
    (exp / "GF1-20261210T000000Z" / "metrics.json").write_text(json.dumps({"test": {"issues": 42}}))
    reg.write_text(json.dumps({"about": "t", "experiments": {
        "GF1-20261210T000000Z": {"status": status, "headline": "LightGBM beats naive", "notes": ""}}}))
    return reg, exp


def test_current_run_is_listed_with_its_fields(tmp_path, monkeypatch):
    monkeypatch.setitem(cm.DATA_KIND, "GF1", "historical backtest")
    monkeypatch.setitem(cm.FIELDS, "GF1", [("test issue times", "test.issues")])
    md, data = cm.build(*_setup(tmp_path))
    assert "LightGBM beats naive" in md and "42" in md
    assert data["GF1-20261210T000000Z"]["values"]["test issue times"] == 42


def test_superseded_runs_are_only_named(tmp_path, monkeypatch):
    monkeypatch.setitem(cm.DATA_KIND, "GF1", "historical backtest")
    md, data = cm.build(*_setup(tmp_path, status="superseded"))
    assert "GF1-20261210T000000Z" not in data and "superseded" in md


def test_unknown_study_kind_fails(tmp_path, monkeypatch):
    monkeypatch.delitem(cm.DATA_KIND, "GF1", raising=False)
    with pytest.raises(SystemExit, match="DATA_KIND"):
        cm.build(*_setup(tmp_path))
