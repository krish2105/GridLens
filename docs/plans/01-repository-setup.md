# GridLens Plan 1 — Repository setup

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A lean, tested GridLens repository that every later plan builds on: Python packages, tooling, CI, the study
registry and course-metrics generator, reused SupplyLens metrics code, and the project documents.

**Architecture:** One uv-managed Python 3.12 project with six packages (`ml`, `sim`, `optimisation`, `control`, `api`, `copilot`)
and file-based storage; no database. Tests in `tests/` never touch a network or a database. SupplyLens is used only as a
read-only source of a few files.

**Tech Stack:** uv, Python 3.12, pytest, ruff, GitHub Actions, pip-audit.

**Spec:** `docs/spec/gridlens-design.md` §3, §11, §12. **Owner:** Krishna Mathur (second reviewer: Gagandeep).
**Build model (v3):** core code, built task by task with tests first; each task's owner reviews and approves its pull request, runs it and writes `docs/owners/p1-t<task>.md` (150 words: what it does, how it is tested, one known limitation).

## Global Constraints

- Python `>=3.12,<3.13`; dependencies through `uv add` only; `uv.lock` committed.
- macOS hides the venv's editable-install `.pth` file and Python 3.12.14 then cannot import the project: after every
  `uv sync` run `chflags nohidden .venv/lib/python3.12/site-packages/*.pth`.
- Commit as `Krishna Mathur <113384784+krish2105@users.noreply.github.com>` (or the member's own identity); commit
  messages carry no attribution lines.
- Raw data, caches, models and run files are git-ignored; only study `metrics.json` and `config.json` are committed.
- Every task ends with `uv run ruff check . && uv run pytest -q` passing.

## File map

| File | Purpose |
|---|---|
| `pyproject.toml`, `uv.lock`, `.gitignore`, `.python-version` | project and tooling |
| `{ml/gridlens_ml,sim/gridlens_sim,optimisation/gridlens_opt,control/gridlens_control,api/gridlens_api,copilot/gridlens_copilot}/__init__.py` | packages |
| `ml/gridlens_ml/metrics.py`, `ml/gridlens_ml/lazy.py` | forecast metrics (from SupplyLens) |
| `evaluations/__init__.py`, `evaluations/study_registry.json` | study registry |
| `scripts/course_metrics.py` | writes `docs/course/metrics.md` and `.json` from the registry |
| `tests/test_smoke.py`, `tests/test_metrics.py`, `tests/test_course_metrics.py` | tests |
| `.github/workflows/ci.yml` | CI |
| `README.md`, `CONTRIBUTIONS.md`, `PROJECT_STATUS.md`, `docs/course/genai-prompts.md` | documents |

---

### Task 1: Project skeleton and tooling

**Files:** create `pyproject.toml`, `.gitignore`, `.python-version`, package `__init__.py` files, `tests/test_smoke.py`.

- [ ] **Step 1: Write the failing smoke test**

`tests/test_smoke.py`:
```python
import importlib

import pytest


@pytest.mark.parametrize("name", ["gridlens_ml", "gridlens_sim", "gridlens_opt", "gridlens_control", "gridlens_api",
                                  "gridlens_copilot"])
def test_package_imports(name):
    assert importlib.import_module(name) is not None
```

- [ ] **Step 2: Create the project files**

`.python-version`:
```text
3.12
```

`pyproject.toml`:
```toml
[project]
name = "gridlens"
version = "0.1.0"
description = "GridLens: AI energy management for industrial-park microgrids"
requires-python = ">=3.12,<3.13"
dependencies = [
  "numpy",
  "pandas",
  "pyarrow",
  "pyyaml",
  "httpx",
  "pydantic>=2",
  "fastapi",
  "uvicorn[standard]",
  "itsdangerous",
  "ortools",
  "lightgbm",
]

[dependency-groups]
dev = ["pytest", "pytest-timeout", "ruff"]

[build-system]
requires = ["hatchling"]
build-backend = "hatchling.build"

[tool.hatch.build.targets.wheel]
packages = [
  "ml/gridlens_ml",
  "sim/gridlens_sim",
  "optimisation/gridlens_opt",
  "control/gridlens_control",
  "api/gridlens_api",
  "copilot/gridlens_copilot",
]

[tool.pytest.ini_options]
testpaths = ["tests"]
pythonpath = ["."]          # lets tests import scripts/ and evaluations/ from the repository root
timeout = 600

[tool.ruff]
line-length = 120

[tool.ruff.lint]
select = ["E4", "E7", "E9", "F", "I", "UP", "B", "S", "RUF100"]
ignore = ["B008", "E741", "E702", "S101"]

[tool.ruff.lint.isort]
known-first-party = ["gridlens_ml", "gridlens_sim", "gridlens_opt", "gridlens_control", "gridlens_api", "gridlens_copilot",
                     "evaluations"]
```

`.gitignore`:
```text
.venv/
__pycache__/
.pytest_cache/
.ruff_cache/
*.egg-info/
.DS_Store
.env
.env.*
data/raw/
data/silver/
models/
var/
artifacts/**
!artifacts/**/
!artifacts/experiments/*/metrics.json
!artifacts/experiments/*/config.json
apps/web/node_modules/
apps/web/.next/
apps/web/test-results/
apps/web/playwright-report/
private/
```

```bash
for p in ml/gridlens_ml sim/gridlens_sim optimisation/gridlens_opt control/gridlens_control api/gridlens_api \
         copilot/gridlens_copilot; do
  mkdir -p "$p" && : > "$p/__init__.py"
done
mkdir -p tests evaluations scripts config docs/course docs/owners docs/ops docs/kb artifacts/experiments
```

- [ ] **Step 3: Install and run**

```bash
uv sync && chflags nohidden .venv/lib/python3.12/site-packages/*.pth
uv run ruff check . && uv run pytest -q
```
Expected: `5 passed`.

- [ ] **Step 4: Commit**

```bash
git add -A && git commit -m "Set up the GridLens Python project, packages and tooling"
```

---

### Task 2: Reuse the SupplyLens forecast metrics

**Files:** create `ml/gridlens_ml/metrics.py`, `ml/gridlens_ml/lazy.py`, `tests/test_metrics.py`.

**Interfaces:** produces `mae(y, yhat)`, `wape(y, yhat) -> float | None`, `pinball(y, q_pred, q)`, `coverage(y, lo, hi)`,
`rmse`, `mase`, `mape`, `mean_width`, `crossing_rate` (unchanged from SupplyLens).

- [ ] **Step 1: Write the failing test**

`tests/test_metrics.py`:
```python
import numpy as np
import pytest

from gridlens_ml.metrics import coverage, mae, pinball, wape


def test_basic_metrics():
    y = np.array([1.0, 2.0, 3.0, 4.0])
    yhat = np.array([1.0, 2.0, 2.0, 6.0])
    assert mae(y, yhat) == pytest.approx(0.75)
    assert wape(y, yhat) == pytest.approx(3.0 / 10.0)
    assert coverage(y, y - 1, y + 1) == pytest.approx(1.0)


def test_pinball_penalises_under_forecast_more_at_high_quantile():
    y = np.array([10.0])
    assert pinball(y, np.array([8.0]), 0.9) > pinball(y, np.array([12.0]), 0.9)
```

- [ ] **Step 2: Run it to see it fail**

Run: `uv run pytest tests/test_metrics.py -q`
Expected: FAIL with `ModuleNotFoundError: No module named 'gridlens_ml.metrics'`.

- [ ] **Step 3: Copy the two files from SupplyLens (read-only clone)**

```bash
git clone -q https://github.com/krish2105/SupplyLens-.git ../SupplyLens-reference   # read-only; never push from it
for f in metrics lazy; do
  git -C ../SupplyLens-reference show 8a69923:ml/supplylens_ml/$f.py | sed 's/supplylens/gridlens/g' > ml/gridlens_ml/$f.py
done
```
Read both files after copying; if `metrics.py` imports anything other than `.lazy`, NumPy or the standard library, copy
that dependency the same way or inline it.

- [ ] **Step 4: Run tests and commit**

```bash
uv run ruff check . && uv run pytest -q
git add ml tests && git commit -m "Reuse forecast metrics from SupplyLens"
```
Expected: all pass.

---

### Task 3: Study registry and course-metrics generator

**Files:** create `evaluations/__init__.py`, `evaluations/study_registry.json`, `scripts/course_metrics.py`,
`tests/test_course_metrics.py`.

**Interfaces:** registry shape `{"about": str, "experiments": {run_id: {"status": "current"|"exploratory"|"superseded",
"headline": str, "notes": str}}}`; run IDs look like `GF1-20261210T101500Z`. `scripts/course_metrics.py` has the
dictionaries `DATA_KIND: dict[str, str]` (study → kind of number) and `FIELDS: dict[str, list[tuple[str, str]]]`
(study → `(label, dotted path in metrics.json)`), and functions `build(registry: Path, experiments: Path) -> tuple[str,
dict]`, `main()` with `--check`. Later plans add one `DATA_KIND` and one `FIELDS` entry per study.

- [ ] **Step 1: Write the failing tests**

`tests/test_course_metrics.py`:
```python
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
```
Create `scripts/__init__.py` (empty) so the test can import the script.

- [ ] **Step 2: Run them to see them fail**

Run: `uv run pytest tests/test_course_metrics.py -q`
Expected: FAIL with `ModuleNotFoundError` / `ImportError`.

- [ ] **Step 3: Write the registry and the generator**

`evaluations/study_registry.json`:
```json
{
  "about": "Reviewed status and headline of each study run. Headlines are written only after reading the run's metrics.json. Course documents quote numbers only from docs/course/metrics.md, generated from this file.",
  "experiments": {}
}
```
`evaluations/__init__.py`: empty.

`scripts/course_metrics.py`:
```python
"""Write docs/course/metrics.md and metrics.json from evaluations/study_registry.json and each run's metrics.json.

Deterministic: no clock, sorted output, values copied from the files. Current and exploratory runs are listed with
their kind of number; superseded runs are only named. Fails when a listed run has no metrics.json, a field is missing,
or a study has no DATA_KIND entry.

    uv run python scripts/course_metrics.py           # write
    uv run python scripts/course_metrics.py --check   # exit 1 if the committed files are stale
"""
from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
REGISTRY = ROOT / "evaluations" / "study_registry.json"
EXPERIMENTS = ROOT / "artifacts" / "experiments"
OUT_MD = ROOT / "docs" / "course" / "metrics.md"
OUT_JSON = ROOT / "docs" / "course" / "metrics.json"

DATA_KIND: dict[str, str] = {}
FIELDS: dict[str, list[tuple[str, str]]] = {}


def _get(d: dict, path: str):
    for part in path.split("."):
        if not isinstance(d, dict) or part not in d:
            raise SystemExit(f"field {path!r} missing")
        d = d[part]
    return d


def _fmt(v) -> str:
    if isinstance(v, float):
        return f"{v:,.4f}".rstrip("0").rstrip(".")
    return str(v)


def build(registry: Path = REGISTRY, experiments: Path = EXPERIMENTS) -> tuple[str, dict]:
    reg = json.loads(registry.read_text())["experiments"]
    data: dict[str, dict] = {}
    superseded: list[str] = []
    for run_id in sorted(reg):
        r = reg[run_id]
        study = run_id.split("-")[0]
        if r["status"] == "superseded":
            superseded.append(run_id)
            continue
        if study not in DATA_KIND:
            raise SystemExit(f"{study}: add a DATA_KIND entry in scripts/course_metrics.py")
        path = experiments / run_id / "metrics.json"
        if not path.exists():
            raise SystemExit(f"{run_id}: metrics.json missing")
        m = json.loads(path.read_text())
        values = {label: _get(m, dotted) for label, dotted in FIELDS.get(study, [])}
        data[run_id] = {"study": study, "status": r["status"], "kind": DATA_KIND[study],
                        "headline": r.get("headline"), "values": values}
    lines = ["# GridLens study numbers", "",
             "Generated by `scripts/course_metrics.py` from `evaluations/study_registry.json`. Quote numbers only from "
             "here. Exploratory runs must be quoted with the word *exploratory*.", ""]
    for run_id, d in data.items():
        lines += [f"## {run_id} ({d['status']})", "", f"Kind of number: {d['kind']}", "",
                  f"Headline: {d['headline'] or 'not reviewed yet'}", ""]
        lines += [f"- {label}: {_fmt(v)}" for label, v in d["values"].items()]
        lines.append("")
    if superseded:
        lines += ["## Superseded runs (do not quote)", ""] + [f"- {s} — superseded" for s in superseded] + [""]
    return "\n".join(lines), data


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--check", action="store_true")
    args = ap.parse_args()
    md, data = build()
    js = json.dumps(data, indent=2, sort_keys=True, default=str) + "\n"
    if args.check:
        stale = (not OUT_MD.exists() or OUT_MD.read_text() != md or not OUT_JSON.exists()
                 or OUT_JSON.read_text() != js)
        if stale:
            print("docs/course/metrics.* are stale; run scripts/course_metrics.py")
            sys.exit(1)
        print("fresh")
        return
    OUT_MD.parent.mkdir(parents=True, exist_ok=True)
    OUT_MD.write_text(md)
    OUT_JSON.write_text(js)


if __name__ == "__main__":
    main()
```

- [ ] **Step 4: Run tests, generate the empty pages, commit**

```bash
uv run pytest tests/test_course_metrics.py -q
uv run python scripts/course_metrics.py && uv run python scripts/course_metrics.py --check
git add -A && git commit -m "Add the study registry and course-metrics generator"
```
Expected: `3 passed`, then `fresh`.

---

### Task 4: Continuous integration

**Files:** create `.github/workflows/ci.yml`. (Plan 4 adds the web jobs.)

- [ ] **Step 1: Write the workflow**

```yaml
name: ci
on: [push, pull_request]
permissions: { contents: read }
jobs:
  python:
    runs-on: ubuntu-24.04
    steps:
      - uses: actions/checkout@v4
      - uses: astral-sh/setup-uv@v6
      - run: uv sync --frozen --all-groups
      - run: uv run ruff check .
      - run: uv run pytest -q
      - run: uv run python scripts/course_metrics.py --check
      - name: dependency advisories
        run: |
          uv export --frozen --all-groups --no-hashes --no-emit-project | sed 's/+cpu//' > /tmp/requirements.txt
          uvx pip-audit --requirement /tmp/requirements.txt --no-deps --disable-pip --strict
```

- [ ] **Step 2: Check locally and commit**

```bash
uv lock --check && uv run ruff check . && uv run pytest -q
git add .github && git commit -m "Add CI: lint, tests, metrics freshness, dependency advisories"
```
CI itself runs only after the owner publishes the repository (Task 5, Step 3).

---

### Task 5: Project documents and publishing

**Files:** create `README.md`, `CONTRIBUTIONS.md`, `PROJECT_STATUS.md`, `docs/course/genai-prompts.md`.

- [ ] **Step 1: Write the documents**

`README.md` (replace the short placeholder already in the repository):
````markdown
# GridLens

**AI energy management for industrial-park microgrids** — 15-minute load and solar forecasts, joint machine-job and
battery scheduling, stochastic MPC and deep RL (PPO, SAC), diesel unit commitment, islanded resilience with frequency and
load-shedding, and a live EMS dashboard.

Group 2 final project (Dr Sandip Kumar Roy), S P Jain, Dubai. Design: [`docs/spec/gridlens-design.md`](docs/spec/gridlens-design.md);
plans: [`docs/plans/`](docs/plans/); team: [`docs/TEAM_PLAN.md`](docs/TEAM_PLAN.md).

## Pipeline

data ingestion → ML inference (forecasts) → optimisation (unit commitment, job scheduling, MPC, RL) → simulation
(MicrogridEnv) → REST API / EMS dashboard

## Data

| Data | Source | Label |
|---|---|---|
| 15-minute industrial load, 2018 | UCI Steel Industry Energy Consumption (id 851), CC BY 4.0 | Observed |
| Weather and irradiance, 2018 | Open-Meteo historical archive, CC BY 4.0 | Observed |
| Solar output | pvlib model from observed weather | Simulated |
| Tariffs | KEPCO (Korea, assumed until checked), ADDC 2025 (UAE what-if) | Observed or assumed |
| Tenants, production jobs, events | generated from the observed load | Simulated |

## Getting started

```bash
uv sync && chflags nohidden .venv/lib/python3.12/site-packages/*.pth   # the chflags step is macOS only
uv run pytest -q
```
````

`CONTRIBUTIONS.md`:
```markdown
# Contributions

Group 2, seven members. Ownership is proposed in `docs/TEAM_PLAN.md`; each row below is final only when the team
agrees it and dates it.

| # | Member | Area | Agreed (date) |
|---|---|---|---|
| 1 | Krishna Mathur | lead and integration; owns repository, API, workspaces, hosting, security, copilot tools and agent | |
| 2 | Atharva Soundankar | data, forecasting, tariffs, bring-your-own-site; studies GF1, GF2, UC1, DR1, EJ1 | |
| 3 | Yash Petkar | simulator, jobs, fleet charging, reconnection, alarms and procedures; studies FS1, TP1 | |
| 4 | Harsh Verma | deep RL, explanations, web app, operator screens and usability study UX1, copilot retrieval and panel | |
| 5 | Advait Dalvi | optimisation: MPC, unit commitment, job scheduling, OpenADR; studies VU1, MS1, SA1 | |
| 6 | Karan | report and deck only: deck design and assembly, limitations section, references, rehearsal timing | |
| 7 | Gagandeep | evaluation, ethics, report lead; studies MB1, CY1, CP1; research framing, business case, pitch video | |

How the code was written: the core code (Plans 1–4, 6, 7) was built by the lead with a GenAI coding assistant, test
first, one pull request per task; the owner named in each issue reviewed and approved it, ran it and wrote the note in
`docs/owners/`. Studies were run and interpreted by their owners. See `docs/course/ai-use-statement.md`.

## Meeting log

| Date | Present | Decisions | Actions (who, by when) |
|---|---|---|---|
| | | | |
```

`PROJECT_STATUS.md`:
```markdown
# GridLens project status

| Plan | Scope | State |
|---|---|---|
| 1 | Repository setup | in progress |
| 2 | Energy core: data, forecasting, simulator, baselines | not started |
| 3 | Controllers, machine scheduling, decision under uncertainty | not started |
| 4 | API and EMS dashboard | not started |
| 5 | Studies, ethics and course pack | not started |

Presentation: 9 February 2027, 09:30; Blackboard submission by 23:59.
```

`docs/course/genai-prompts.md`:
```markdown
# GenAI prompt log

Slide 20: GenAI-generated content is encircled in the deck and report, and its prompts are shared separately. Add one
row per prompt whose output went into the project, in time order.

| Date | Tool and model | Member | Prompt (verbatim or link) | What it produced | Where it is used |
|---|---|---|---|---|---|
```
Move `docs/TEAM_PLAN.md` and the plans if they are not already in `docs/`.

- [ ] **Step 2: Commit**

```bash
uv run ruff check . && uv run pytest -q
git add -A && git commit -m "Add README, contributions record, status and GenAI prompt log"
```

- [ ] **Step 3: Open the pull request**

The repository `krish2105/GridLens` already exists and `main` is protected: nobody, the owner included, pushes to it.
Push this task's branch and open a pull request; another member approves it before it merges. After Task 4 is merged,
the owner adds the `python` check to the required status checks of `main`. Mark Plan 1 done in `PROJECT_STATUS.md`
once CI is green.

## Done when

- `uv run ruff check .` and `uv run pytest -q` pass; `scripts/course_metrics.py --check` prints `fresh`.
- CI is green on `main`, all seven members have accepted their invitations, and `python` is a required check.
