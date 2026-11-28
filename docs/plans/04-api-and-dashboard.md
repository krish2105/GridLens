# GridLens Plan 4 — API, live mode, approvals and the EMS dashboard

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The REST API and interactive EMS dashboard the brief asks for: full-day runs, a **live** mode that streams one
simulated step at a time and accepts stress-test events from the audience, an automated-actions feed, job and diesel
schedules, approval of tenant-affecting changes by a second person, and an offline Docker demo with a recorded backup.

**Architecture:** FastAPI (`api/gridlens_api`) over the Plan 2–3 packages, with file storage under `var/` and no
database. Live sessions run in background threads and stream server-sent events. A Next.js app (`apps/web`) reuses
SupplyLens's chart, theme and UI components. Demo sign-in has three roles (viewer, operator, approver) and a CSRF
header; it is labelled local-only.

**Tech Stack:** FastAPI, Starlette streaming, itsdangerous, Next.js 16, React 19, ECharts 6, TanStack Query, next-themes,
Playwright with axe, Docker Compose.

**Spec:** `docs/spec/gridlens-design.md` §8, §9. **Requires:** Plans 1–3. **Owners:** Krishna Mathur (Tasks 1–4, 8; second
reviewer Harsh), Harsh Verma (Tasks 5–7: web app build, screens, browser journeys; Task 9: operator-screen polish and
usability study UX1), Gagandeep (Task 10: landing page copy, screenshots, pitch video, backup recording).
**Build model (v3):** core code, built task by task with tests first; each task's owner reviews and approves its pull
request, runs it and writes `docs/owners/p4-t<task>.md`.

## Global Constraints

- No PyTorch or LightGBM in the API process (RL via `NumpyPolicy`, forecasts via `CachedForecaster`).
- Every write needs a signed-in role and the header `X-Requested-With: gridlens`; reads need a signed-in user.
- Every number on screen carries its provenance label (observed, simulated, assumed).
- `var/` is configurable with `GRIDLENS_VAR_DIR` (tests use a temporary folder) and git-ignored.
- Light and dark themes, keyboard operation and axe checks without serious or critical findings.
- Tests: `uv run pytest -q` (API) and `npx playwright test` (browser); no network.

## File map

| File | Purpose |
|---|---|
| `config/users.yaml` | local demo accounts |
| `api/gridlens_api/{parks,auth,approvals,runs,live,studies,app}.py` | API |
| `tests/test_api.py` | API tests |
| `apps/web/...` | Next.js app (Tasks 5–7) |
| `Dockerfile.api`, `apps/web/Dockerfile`, `docker-compose.yml` | offline demo |
| `apps/web/e2e/*.spec.ts` | browser journeys and the backup recording |

---

### Task 1: Sites, controllers, demo sign-in and approvals

**Files:** create `config/users.yaml`, `api/gridlens_api/parks.py`, `auth.py`, `approvals.py`; test `tests/test_api.py`
(first part).

**Interfaces:**
- `parks.SITES`, `parks.park(site_id) -> ParkData` (the `demo` site is synthetic and needs no downloads),
  `parks.forecaster(site_id, kind="lgbm")`, `parks.CONTROLLERS`, `parks.available_controllers(site_id)`,
  `parks.make_controller(name, site, env, site_id)`, `parks.day_start(site_id, date) -> int`.
- `auth.login(email) -> str` (token), `auth.need(operation)` (FastAPI dependency returning the user dict),
  `auth.csrf(request)`, roles `viewer {read}`, `operator {read, run, request}`, `approver {read, approve}`.
- `approvals.prepare(user, kind, payload, reason) -> dict`, `approvals.decide(user, request_id, approve, payload_hash)`,
  `approvals.list_requests()`, `approvals.approved_schedule(site, date) -> dict | None`,
  `approvals.approved_override(live_id) -> dict | None`, `approvals.payload_hash(payload)`; kinds `job_schedule`,
  `battery_override`.

- [ ] **Step 1: Write the failing tests**

`tests/test_api.py`:
```python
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
```

- [ ] **Step 2: Run them to see them fail**

Run: `uv run pytest tests/test_api.py -q`
Expected: FAIL with `ImportError`.

- [ ] **Step 3: Write the code**

`config/users.yaml`:
```yaml
# Local demo accounts only (no passwords). A real deployment would use the company's single sign-on.
- {email: viewer@gridlens.local, name: Viewer, role: viewer}
- {email: operator@gridlens.local, name: Operator, role: operator}
- {email: approver@gridlens.local, name: Approver, role: approver}
```

`api/gridlens_api/parks.py`:
```python
"""Sites, forecasters and controllers served by the API. No PyTorch or LightGBM is imported here."""
from __future__ import annotations

import json
from functools import lru_cache
from pathlib import Path

import pandas as pd

from gridlens_control.baselines import GreedySelf, NoBattery, RuleTOU
from gridlens_control.mpc import PerfectInfoOracle, StochasticMPC
from gridlens_control.policy import NumpyPolicy, RLController
from gridlens_sim.config import load_site
from gridlens_sim.factory import ParkData, load_park
from gridlens_sim.forecast import CachedForecaster, SeasonalNaiveForecaster
from gridlens_sim.testing import synthetic_series

ROOT = Path(__file__).resolve().parents[2]
SITES = {"kr_gwangyang": "Gwangyang steel park (Korea; observed load and weather)",
         "demo": "Synthetic demo park (no downloads needed)"}
CONTROLLERS = {
    "no_battery": "Reference: battery idle (safety layer only)",
    "rule_tou": "Classical baseline 1: charge in the light band, discharge in the peak band",
    "greedy_self": "Classical baseline 2: greedy solar self-consumption",
    "deterministic_mpc": "MPC on the median forecast",
    "stochastic_mpc": "Stochastic MPC: scenario LP re-planned every 15 minutes",
    "ppo": "Deep RL: PPO (best validation seed)",
    "sac": "Deep RL: SAC (best validation seed)",
    "oracle": "Bound: perfect information (not deployable)",
}


@lru_cache(maxsize=4)
def park(site_id: str) -> ParkData:
    if site_id not in SITES:
        raise KeyError(f"unknown site {site_id}")
    if site_id == "demo":
        site = load_site("kr_gwangyang", p_peak_kw=1000.0)
        s = synthetic_series(site, days=28, start="2018-10-20")
        return ParkData(site=site, series=s, weather=pd.DataFrame(index=s.index))
    return load_park(site_id)


@lru_cache(maxsize=8)
def forecaster(site_id: str, kind: str = "lgbm"):
    s = park(site_id).series
    naive = SeasonalNaiveForecaster(s)
    name = {"lgbm": f"forecasts_{site_id}.npz", "lgbm-persistence": f"forecasts_{site_id}_persistence.npz"}.get(kind)
    path = ROOT / "data" / "silver" / "energy" / name if name else None
    return CachedForecaster(path, naive) if path is not None and path.exists() else naive


def _best_policy(site_id: str, algo: str):
    rl_site = "kr_gwangyang" if site_id == "demo" else site_id
    metas = [json.loads(p.read_text()) | {"_path": str(p)}
             for p in (ROOT / "models" / "rl" / rl_site).glob(f"{algo}_seed*.json")]
    if not metas:
        return None
    best = min(metas, key=lambda m: m["val_total_cost"])
    pol = NumpyPolicy.load(Path(best["_path"]).with_suffix(".npz"), expected_sha256=best["sha256"])
    return pol, f"{algo}_s{best['seed']}"


def available_controllers(site_id: str) -> list[str]:
    return [c for c in CONTROLLERS if c not in ("ppo", "sac") or _best_policy(site_id, c) is not None]


def make_controller(name: str, site, env, site_id: str):
    simple = {"no_battery": NoBattery, "rule_tou": lambda: RuleTOU(site), "greedy_self": lambda: GreedySelf(site)}
    if name in simple:
        return simple[name]()
    if name == "deterministic_mpc":
        return StochasticMPC(site, deterministic=True, horizon=48)
    if name == "stochastic_mpc":
        return StochasticMPC(site, scenarios=5, horizon=48)
    if name == "oracle":
        return PerfectInfoOracle(site, env, horizon=48)
    if name in ("ppo", "sac"):
        found = _best_policy(site_id, name)
        if found is None:
            raise KeyError(f"no trained {name} policy")
        return RLController(found[0], site, found[1])
    raise KeyError(f"unknown controller {name}")


def day_start(site_id: str, date: str) -> int:
    s = park(site_id).series
    try:
        pos = s.position(pd.Timestamp(date, tz=s.index.tz))
    except KeyError as exc:
        raise ValueError(f"{date} is outside the data for {site_id}") from exc
    if pos < 7 * 96 or pos + 96 > len(s):
        raise ValueError(f"{date} needs a week of history and a full day of data")
    return pos
```

`api/gridlens_api/auth.py`:
```python
"""Local demo sign-in (no passwords; labelled local-only). Signed cookie sessions, three roles, CSRF header."""
from __future__ import annotations

import os
import secrets
from pathlib import Path

import yaml
from fastapi import HTTPException, Request
from itsdangerous import BadSignature, SignatureExpired, URLSafeTimedSerializer

ROOT = Path(__file__).resolve().parents[2]
COOKIE = "gridlens_session"
MAX_AGE_S = 8 * 3600
ROLES = {"viewer": {"read"}, "operator": {"read", "run", "request"}, "approver": {"read", "approve"}}
_DEV_SECRET = secrets.token_hex(32)


def _serializer() -> URLSafeTimedSerializer:
    return URLSafeTimedSerializer(os.environ.get("GRIDLENS_SESSION_SECRET") or _DEV_SECRET, salt="gridlens-session")


def users() -> list[dict]:
    return yaml.safe_load((ROOT / "config" / "users.yaml").read_text())


def login(email: str) -> str:
    match = next((u for u in users() if u["email"] == email), None)
    if match is None:
        raise PermissionError("unknown demo account")
    return _serializer().dumps({"email": match["email"], "role": match["role"], "name": match["name"]})


def current_user(request: Request) -> dict:
    token = request.cookies.get(COOKIE)
    if not token:
        raise HTTPException(401, "sign in first")
    try:
        return _serializer().loads(token, max_age=MAX_AGE_S)
    except (BadSignature, SignatureExpired) as exc:
        raise HTTPException(401, "session expired; sign in again") from exc


def csrf(request: Request) -> None:
    if request.method not in ("GET", "HEAD", "OPTIONS") and request.headers.get("x-requested-with") != "gridlens":
        raise HTTPException(403, "missing X-Requested-With header")


def need(operation: str):
    def dependency(request: Request) -> dict:
        csrf(request)
        user = current_user(request)
        if operation not in ROLES.get(user["role"], set()):
            raise HTTPException(403, f"{user['role']} may not {operation}")
        return user
    return dependency
```

`api/gridlens_api/approvals.py`:
```python
"""Approval-bound requests (spec §9.2). A moved production schedule or a battery override affects tenants, so a second
person approves the exact payload (hash-bound, expiring, requester ≠ approver)."""
from __future__ import annotations

import hashlib
import json
import os
import threading
import uuid
from datetime import UTC, datetime, timedelta
from pathlib import Path

KINDS = ("job_schedule", "battery_override")
_lock = threading.Lock()


def var_dir() -> Path:
    d = Path(os.environ.get("GRIDLENS_VAR_DIR") or Path(__file__).resolve().parents[2] / "var")
    d.mkdir(parents=True, exist_ok=True)
    return d


def _file() -> Path:
    return var_dir() / "requests.json"


def _load() -> list[dict]:
    return json.loads(_file().read_text()) if _file().exists() else []


def _save(items: list[dict]) -> None:
    tmp = _file().with_suffix(".tmp")
    tmp.write_text(json.dumps(items, indent=2))
    tmp.replace(_file())


def payload_hash(payload: dict) -> str:
    return hashlib.sha256(json.dumps(payload, sort_keys=True, separators=(",", ":")).encode()).hexdigest()


def prepare(user: dict, kind: str, payload: dict, reason: str, ttl_minutes: int = 120) -> dict:
    if kind not in KINDS:
        raise ValueError(f"unknown request kind {kind}")
    req = {"id": uuid.uuid4().hex, "kind": kind, "payload": payload, "payload_hash": payload_hash(payload),
           "reason": reason, "status": "pending", "requested_by": user["email"], "decided_by": None,
           "created_at": datetime.now(UTC).isoformat(),
           "expires_at": (datetime.now(UTC) + timedelta(minutes=ttl_minutes)).isoformat()}
    with _lock:
        items = _load()
        items.append(req)
        _save(items)
    return req


def decide(user: dict, request_id: str, approve: bool, expected_hash: str) -> dict:
    with _lock:
        items = _load()
        req = next((r for r in items if r["id"] == request_id), None)
        if req is None:
            raise KeyError(request_id)
        if req["requested_by"] == user["email"]:
            raise PermissionError("the requester cannot decide their own request")
        if req["status"] != "pending":
            raise ValueError(f"request is {req['status']}")
        if datetime.fromisoformat(req["expires_at"]) < datetime.now(UTC):
            req["status"] = "expired"
            _save(items)
            raise ValueError("request expired")
        if req["payload_hash"] != expected_hash:
            raise ValueError("payload changed since it was shown to the approver")
        req.update(status="approved" if approve else "rejected", decided_by=user["email"],
                   decided_at=datetime.now(UTC).isoformat())
        _save(items)
        return req


def list_requests() -> list[dict]:
    return sorted(_load(), key=lambda r: r["created_at"], reverse=True)


def approved_schedule(site: str, date: str) -> dict | None:
    for r in list_requests():
        p = r["payload"]
        if r["kind"] == "job_schedule" and r["status"] == "approved" and p["site"] == site and p["date"] == date:
            return p["schedule"]
    return None


def approved_override(live_id: str) -> dict | None:
    for r in list_requests():
        if r["kind"] == "battery_override" and r["status"] == "approved" and r["payload"]["live_id"] == live_id:
            return r["payload"]
    return None
```

- [ ] **Step 4: Run tests and commit**

```bash
uv run pytest tests/test_api.py -q && uv run ruff check --fix api tests
git add config api tests && git commit -m "Add API sites, controllers, demo sign-in and approval-bound requests"
```

---

### Task 2: Full-day runs, live sessions and studies

**Files:** create `api/gridlens_api/runs.py`, `live.py`, `studies.py`; extend `tests/test_api.py`.

**Interfaces:**
- `runs.run_day(site_id, date, controller, scheduler, scenario: dict, *, uc=False, forecaster="lgbm") -> dict` with
  `id, kpis, jobs, schedule, steps[{k, record, explanation, actions}], provenance`; stored in `var/runs/<id>.json`;
  `runs.load(run_id)`; scheduler `approved` uses an approved schedule and otherwise `earliest`.
- `live.create(user, site_id, date, controller, scheduler, speed, paused=False) -> LiveSession`, `live.get(id)`;
  `LiveSession.inject(event: dict) -> int` (effective from the next step; returns that step), `.control(action, speed)`,
  `.history`, `.done`, `.cond`.
- `studies.list_studies() -> list[dict]`.

- [ ] **Step 1: Write the failing tests** (append to `tests/test_api.py`)

```python
import time

from gridlens_api import live, runs

BLACKOUT = {"kind": "blackout", "start": 0, "duration": 8, "magnitude": 0.0}


def test_full_day_run_has_96_explained_steps():
    run = runs.run_day("demo", "2018-11-05", "rule_tou", "earliest", {"seed": 0, "regime": "normal", "events": []})
    assert len(run["steps"]) == 96 and run["steps"][40]["explanation"] and run["kpis"]["job_energy_kwh"] > 0
    assert runs.load(run["id"])["kpis"] == run["kpis"]


def test_live_session_applies_an_injected_blackout():
    op = {"email": "operator@gridlens.local", "role": "operator"}
    s = live.create(op, "demo", "2018-11-05", "rule_tou", "earliest", speed=500, paused=True)
    effective = s.inject(BLACKOUT)
    s.control("resume")
    deadline = time.time() + 60
    while not s.done and time.time() < deadline:
        time.sleep(0.05)
    assert s.done
    rec = s.history[effective]["record"]
    assert rec["grid_available"] is False and s.history[effective]["actions"]
```

- [ ] **Step 2: Run them to see them fail**

Run: `uv run pytest tests/test_api.py -q`
Expected: FAIL with `ImportError`.

- [ ] **Step 3: Write `runs.py`**

```python
"""Full-day runs: one day, one controller, one job scheduler, one scenario; stored as JSON under var/runs/."""
from __future__ import annotations

import json
import uuid
from dataclasses import asdict

from gridlens_control.commitment import uc_commitment_fn
from gridlens_control.explain import actions_of, explain_step
from gridlens_control.runner import run_episode
from gridlens_control.scheduling import jobs_for_day, make_schedule
from gridlens_sim.disruptions import Scenario
from gridlens_sim.env import MicrogridEnv
from gridlens_sim.jobs import earliest_schedule

from . import approvals, parks

PROVENANCE = {"load": "observed (UCI steel 851) or synthetic (demo site)", "weather": "observed (Open-Meteo)",
              "pv": "simulated (pvlib)", "tenants_and_jobs": "simulated", "assets": "assumed sizes",
              "tariff": "observed or marked assumed", "results": "simulated"}


def jsonable(o):
    return float(o) if hasattr(o, "__float__") else str(o)


def schedule_for(site_id: str, date: str, ds: int, jobs, scheduler: str) -> dict:
    data = parks.park(site_id)
    if scheduler == "approved":
        return approvals.approved_schedule(site_id, date) or earliest_schedule(jobs)
    return make_schedule(scheduler, data.site, parks.forecaster(site_id), data.series, ds, jobs)


def step_payload(rec, site) -> dict:
    return {"k": rec.k, "record": asdict(rec), "explanation": explain_step(rec, site), "actions": actions_of(rec)}


def run_day(site_id: str, date: str, controller: str, scheduler: str, scenario: dict, *, uc: bool = False,
            forecaster: str = "lgbm") -> dict:
    data = parks.park(site_id)
    site, s = data.site, data.series
    ds = parks.day_start(site_id, date)
    fc = parks.forecaster(site_id, forecaster)
    env = MicrogridEnv(site, s, fc)
    jobs = jobs_for_day(s, ds, seed=ds)
    schedule = schedule_for(site_id, date, ds, jobs, scheduler)
    sc = Scenario.from_dict(scenario)
    commitment = uc_commitment_fn(site, fc, s)(ds, sc) if uc else None
    ctrl = parks.make_controller(controller, site, env, site_id)
    res = run_episode(env, ctrl, ds, sc, commitment=commitment, jobs=jobs, job_schedule=schedule)
    run = {"id": uuid.uuid4().hex, "site": site_id, "date": date, "controller": controller, "scheduler": scheduler,
           "scenario": scenario, "uc": uc, "forecaster": forecaster, "kpis": res.kpis(),
           "jobs": [j.to_dict() for j in jobs], "schedule": schedule,
           "steps": [step_payload(r, site) for r in res.records], "provenance": PROVENANCE}
    out = approvals.var_dir() / "runs"
    out.mkdir(exist_ok=True)
    (out / f"{run['id']}.json").write_text(json.dumps(run, default=jsonable))
    return json.loads(json.dumps(run, default=jsonable))


def load(run_id: str) -> dict:
    if not run_id.isalnum():
        raise KeyError(run_id)
    path = approvals.var_dir() / "runs" / f"{run_id}.json"
    if not path.exists():
        raise KeyError(run_id)
    return json.loads(path.read_text())
```

- [ ] **Step 4: Write `live.py`**

```python
"""Live sessions (spec §8): the simulator advances one 15-minute step per tick in a background thread and streams
each step; operators inject stress-test events that take effect from the next step."""
from __future__ import annotations

import json
import threading
import time
import uuid

import numpy as np

from gridlens_control.scheduling import jobs_for_day
from gridlens_sim.disruptions import Event, Scenario
from gridlens_sim.env import Action, MicrogridEnv
from gridlens_sim.forecast import ScheduleAwareForecaster
from gridlens_sim.tenants import DEFAULT_TENANTS

from . import approvals, parks
from .runs import jsonable, schedule_for, step_payload

MAX_SESSIONS = 16
_sessions: dict[str, LiveSession] = {}
_lock = threading.Lock()


class LiveSession:
    def __init__(self, owner: dict, site_id: str, date: str, controller: str, scheduler: str, speed: float,
                 paused: bool):
        data = parks.park(site_id)
        self.id, self.owner, self.site_id, self.date = uuid.uuid4().hex, owner["email"], site_id, date
        self.site, s = data.site, data.series
        ds = parks.day_start(site_id, date)
        self.jobs = jobs_for_day(s, ds, seed=ds)
        self.schedule = schedule_for(site_id, date, ds, self.jobs, scheduler)
        job_kw = np.zeros(len(s))
        job_kw[ds:ds + 96] = sum(j.profile(self.schedule[j.id]) for j in self.jobs)
        scale = 1.0 - float(sum(t.share * t.job_share for t in DEFAULT_TENANTS))
        self.env = MicrogridEnv(self.site, s, ScheduleAwareForecaster(parks.forecaster(site_id), job_kw, scale))
        self.controller = parks.make_controller(controller, self.site, self.env, site_id)
        self.controller.reset()
        _, info = self.env.reset(options={"day_start": ds, "jobs": self.jobs, "job_schedule": self.schedule})
        self.obs = info["observation"]
        self.speed, self.paused, self.done, self.closed = speed, paused, False, False
        self.k, self.history, self.events = 0, [], []
        self.cond = threading.Condition()
        self.thread = threading.Thread(target=self._run, daemon=True)
        self.thread.start()

    def _act(self) -> Action:
        act = self.controller.act(self.obs)
        ov = approvals.approved_override(self.id)
        if ov and ov["from_step"] <= self.k < ov["from_step"] + ov["steps"]:
            return Action(float(np.clip(ov["kw"] / self.site.battery.power_kw, -1, 1)), act.defer)
        return act

    def step(self) -> None:
        with self.cond:
            if self.done:
                return
            _, _, terminated, _, info = self.env.step_action(self._act())
            self.obs = info["observation"]
            self.history.append(json.loads(json.dumps(step_payload(info["record"], self.site), default=jsonable)))
            self.k += 1
            self.done = terminated
            self.cond.notify_all()

    def _run(self) -> None:
        while not (self.done or self.closed):
            if self.paused:
                time.sleep(0.05)
                continue
            self.step()
            time.sleep(1.0 / self.speed)

    def inject(self, event: dict) -> int:
        with self.cond:
            if self.done:
                raise ValueError("the day has finished")
            effective = self.k + 1          # the current step's observation is already fixed
            ev = Event(**{**event, "start": effective})
            sc = self.env.scenario
            self.env.scenario = Scenario(sc.seed, "live", (*sc.events, ev))
            self.events.append({"step": effective, **ev.__dict__})
            return effective

    def control(self, action: str, speed: float | None = None) -> None:
        if action == "pause":
            self.paused = True
        elif action == "resume":
            self.paused = False
        elif action == "speed" and speed:
            self.speed = float(min(max(speed, 0.25), 1000.0))
        elif action == "stop":
            self.closed = True
        else:
            raise ValueError(f"unknown action {action}")


def create(owner: dict, site_id: str, date: str, controller: str, scheduler: str, speed: float = 2.0,
           paused: bool = False) -> LiveSession:
    with _lock:
        if len(_sessions) >= MAX_SESSIONS:                      # forget finished sessions first
            for sid in [k for k, v in _sessions.items() if v.done or v.closed]:
                _sessions.pop(sid)
        if len(_sessions) >= MAX_SESSIONS:
            raise RuntimeError("too many live sessions; stop one first")
        s = LiveSession(owner, site_id, date, controller, scheduler, speed, paused)
        _sessions[s.id] = s
        return s


def get(session_id: str) -> LiveSession:
    s = _sessions.get(session_id)
    if s is None:
        raise KeyError(session_id)
    return s
```
`api/gridlens_api/studies.py`:
```python
"""Study results for the Benchmarks screen, read from the registry and committed metrics (never typed by hand)."""
from __future__ import annotations

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]


def list_studies() -> list[dict]:
    reg = json.loads((ROOT / "evaluations" / "study_registry.json").read_text())["experiments"]
    out = []
    for run_id, r in sorted(reg.items()):
        path = ROOT / "artifacts" / "experiments" / run_id / "metrics.json"
        out.append({"run_id": run_id, "study": run_id.split("-")[0], **r,
                    "metrics": json.loads(path.read_text()) if path.exists() else None})
    return out
```

- [ ] **Step 5: Run tests and commit**

```bash
uv run pytest tests/test_api.py -q && uv run ruff check --fix api tests
git add api tests && git commit -m "Add full-day runs, live sessions with stress-test events, and study listing"
```

---

### Task 3: The HTTP API

**Files:** create `api/gridlens_api/app.py`; extend `tests/test_api.py`.

**Endpoints** (all under `/api`; reads need a signed-in user, writes need the role in brackets and the CSRF header):

| Method and path | Role | Returns |
|---|---|---|
| `POST /auth/login` `{email}` · `POST /auth/logout` · `GET /me` | — | session cookie; user |
| `GET /sites` · `GET /controllers?site=` | read | sites; available controllers |
| `GET /sites/{site}/day?date=` | read | 96 rows of load, PV, price, band, reactive power, with provenance |
| `GET /sites/{site}/forecast?date=&step=&weather=` | read | load and PV quantile fans issued at that step, and actuals |
| `GET /sites/{site}/jobs?date=` | read | jobs and the earliest, greedy and MILP schedules with `plan_cost`, plus any approved schedule |
| `GET /sites/{site}/commitment?date=&alert=` | read | diesel on/off per unit and step, starts, status |
| `POST /runs` | run | full-day run |
| `GET /runs/{id}` | read | stored run |
| `POST /live` · `GET /live/{id}/stream` (SSE, `Last-Event-ID` resumes) · `POST /live/{id}/events` · `POST /live/{id}/control` | run (posts), read (stream) | live session |
| `GET /requests` · `POST /requests` (request) · `POST /requests/{id}/approve` and `/reject` `{payload_hash}` (approve) | | approvals |
| `GET /studies` | read | study list |
| `GET /health` | — | `{"status": "ok"}` |

- [ ] **Step 1: Write the failing tests** (append)

```python
from fastapi.testclient import TestClient

from gridlens_api.app import app

H = {"X-Requested-With": "gridlens"}


def client_as(email):
    c = TestClient(app)
    assert c.post("/api/auth/login", json={"email": email}, headers=H).status_code == 200
    return c


def test_roles_and_csrf_are_enforced():
    viewer, op = client_as("viewer@gridlens.local"), client_as("operator@gridlens.local")
    body = {"site": "demo", "date": "2018-11-05", "controller": "rule_tou", "scheduler": "earliest",
            "scenario": {"seed": 0, "regime": "normal", "events": []}}
    assert viewer.post("/api/runs", json=body, headers=H).status_code == 403
    assert op.post("/api/runs", json=body).status_code == 403            # no CSRF header
    r = op.post("/api/runs", json=body, headers=H)
    assert r.status_code == 200 and len(r.json()["steps"]) == 96
    assert TestClient(app).get("/api/sites").status_code == 401


def test_live_stream_ends_with_every_step():
    op = client_as("operator@gridlens.local")
    sid = op.post("/api/live", json={"site": "demo", "date": "2018-11-05", "controller": "rule_tou",
                                      "scheduler": "earliest", "speed": 1000}, headers=H).json()["id"]
    steps, ended = 0, False
    with op.stream("GET", f"/api/live/{sid}/stream") as resp:
        for line in resp.iter_lines():
            steps += line.startswith("event: step")
            if line.startswith("event: end"):
                ended = True
                break
    assert ended and steps == 96


def test_jobs_endpoint_offers_three_schedules():
    viewer = client_as("viewer@gridlens.local")
    d = viewer.get("/api/sites/demo/jobs", params={"date": "2018-11-05"}).json()
    assert set(d["schedules"]) == {"earliest", "greedy", "milp"} and d["jobs"]
```

- [ ] **Step 2: Run them to see them fail**

Run: `uv run pytest tests/test_api.py -q`
Expected: FAIL with `ModuleNotFoundError: No module named 'gridlens_api.app'`.

- [ ] **Step 3: Write `app.py`**

```python
"""GridLens HTTP API (spec §8)."""
from __future__ import annotations

import json
import time
from typing import Literal

import numpy as np
from fastapi import Depends, FastAPI, HTTPException, Request, Response
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field

from gridlens_control.commitment import day_ahead
from gridlens_control.scheduling import day_inputs, jobs_for_day, make_schedule
from gridlens_opt.job_scheduler import plan_cost

from . import approvals, auth, live, parks, runs, studies
from .runs import PROVENANCE

app = FastAPI(title="GridLens", version="0.1.0")
read = auth.need("read")


class EventIn(BaseModel):
    kind: Literal["blackout", "cloud_drop", "machine_start", "dr_event"]
    start: int = Field(0, ge=0, lt=96)
    duration: int = Field(4, ge=1, le=32)
    magnitude: float = Field(0.0, ge=0)


class ScenarioIn(BaseModel):
    seed: int = 0
    regime: str = "normal"
    events: list[EventIn] = []


class RunIn(BaseModel):
    site: str
    date: str
    controller: str
    scheduler: Literal["earliest", "greedy", "milp", "approved"] = "earliest"
    scenario: ScenarioIn = ScenarioIn()
    uc: bool = False
    forecaster: Literal["naive", "lgbm", "lgbm-persistence"] = "lgbm"


class LiveIn(BaseModel):
    site: str
    date: str
    controller: str
    scheduler: Literal["earliest", "greedy", "milp", "approved"] = "earliest"
    speed: float = Field(2.0, gt=0, le=1000)
    paused: bool = False


class ControlIn(BaseModel):
    action: Literal["pause", "resume", "speed", "stop"]
    speed: float | None = None


class RequestIn(BaseModel):
    kind: Literal["job_schedule", "battery_override"]
    payload: dict
    reason: str = Field(min_length=3)


class DecisionIn(BaseModel):
    payload_hash: str


class LoginIn(BaseModel):
    email: str


def _bad(exc: Exception, code: int = 422):
    raise HTTPException(code, str(exc)) from exc


@app.get("/api/health")
def health():
    return {"status": "ok"}


@app.post("/api/auth/login")
def login(body: LoginIn, request: Request, response: Response):
    auth.csrf(request)
    try:
        token = auth.login(body.email)
    except PermissionError as exc:
        _bad(exc, 403)
    response.set_cookie(auth.COOKIE, token, httponly=True, samesite="strict", max_age=auth.MAX_AGE_S)
    return {"ok": True}


@app.post("/api/auth/logout")
def logout(request: Request, response: Response):
    auth.csrf(request)
    response.delete_cookie(auth.COOKIE)
    return {"ok": True}


@app.get("/api/me")
def me(user=Depends(read)):
    return user


@app.get("/api/sites")
def sites(user=Depends(read)):
    return [{"id": k, "name": v, "currency": parks.park(k).site.currency} for k, v in parks.SITES.items()]


@app.get("/api/controllers")
def controllers(site: str, user=Depends(read)):
    return [{"name": c, "description": parks.CONTROLLERS[c]} for c in parks.available_controllers(site)]


@app.get("/api/sites/{site}/day")
def day(site: str, date: str, user=Depends(read)):
    try:
        ds = parks.day_start(site, date)
    except (KeyError, ValueError) as exc:
        _bad(exc)
    s = parks.park(site).series
    sl = slice(ds, ds + 96)
    return {"time": [t.isoformat() for t in s.index[sl]], "load_kw": s.load_kw[sl].tolist(),
            "pv_kw": s.pv_kw[sl].tolist(), "price": s.price[sl].tolist(), "band": list(s.band[sl]),
            "reactive_kvar": s.reactive_kvar[sl].tolist(), "provenance": PROVENANCE}


@app.get("/api/sites/{site}/forecast")
def forecast(site: str, date: str, step: int = 0, weather: Literal["observed", "persistence"] = "observed",
             user=Depends(read)):
    ds = parks.day_start(site, date)
    fc = parks.forecaster(site, "lgbm" if weather == "observed" else "lgbm-persistence").forecast(ds + step - 1)
    s = parks.park(site).series
    idx = np.minimum(np.arange(ds + step, ds + step + 96), len(s) - 1)
    return {"load_q": fc[0].tolist(), "pv_q": fc[1].tolist(), "load_actual": s.load_kw[idx].tolist(),
            "pv_actual": s.pv_kw[idx].tolist(), "quantiles": [0.1, 0.25, 0.5, 0.75, 0.9]}


@app.get("/api/sites/{site}/jobs")
def jobs(site: str, date: str, user=Depends(read)):
    data = parks.park(site)
    ds = parks.day_start(site, date)
    js = jobs_for_day(data.series, ds, seed=ds)
    fc = parks.forecaster(site)
    price, base_net = day_inputs(fc, data.series, ds)
    out = {}
    for policy in ("earliest", "greedy", "milp"):
        sched = make_schedule(policy, data.site, fc, data.series, ds, js)
        out[policy] = {"schedule": sched, "grid_cost_without_battery": plan_cost(data.site, js, sched, price, base_net)}
    return {"jobs": [j.to_dict() for j in js], "schedules": out,
            "approved": approvals.approved_schedule(site, date), "currency": data.site.currency}


@app.get("/api/sites/{site}/commitment")
def commitment(site: str, date: str, alert: bool = False, user=Depends(read)):
    data = parks.park(site)
    ds = parks.day_start(site, date)
    risk = (np.arange(96) >= 28) if alert else None
    c = day_ahead(data.site, parks.forecaster(site), data.series, ds, risk)
    return {"on": c.on.astype(int).tolist(), "units": [d.name for d in data.site.diesels], "starts": c.starts,
            "status": c.status}


@app.post("/api/runs")
def create_run(body: RunIn, user=Depends(auth.need("run"))):
    try:
        return runs.run_day(body.site, body.date, body.controller, body.scheduler, body.scenario.model_dump(),
                            uc=body.uc, forecaster=body.forecaster)
    except (KeyError, ValueError) as exc:
        _bad(exc)


@app.get("/api/runs/{run_id}")
def get_run(run_id: str, user=Depends(read)):
    try:
        return runs.load(run_id)
    except KeyError as exc:
        _bad(exc, 404)


@app.post("/api/live")
def create_live(body: LiveIn, user=Depends(auth.need("run"))):
    try:
        s = live.create(user, body.site, body.date, body.controller, body.scheduler, body.speed, body.paused)
    except (KeyError, ValueError, RuntimeError) as exc:
        _bad(exc)
    return {"id": s.id, "jobs": [j.to_dict() for j in s.jobs], "schedule": s.schedule}


def _session(session_id: str):
    try:
        return live.get(session_id)
    except KeyError as exc:
        _bad(exc, 404)


@app.get("/api/live/{session_id}/stream")
def stream(session_id: str, request: Request, user=Depends(read)):
    s = _session(session_id)
    start = int(request.headers.get("last-event-id", "-1")) + 1

    def gen():
        i = start
        while True:
            with s.cond:
                if i >= len(s.history) and not (s.done or s.closed):
                    s.cond.wait(timeout=15)
                batch = s.history[i:]
                finished = s.done or s.closed
            if not batch and not finished:
                yield ": keep-alive\n\n"
            for msg in batch:
                yield f"id: {msg['k']}\nevent: step\ndata: {json.dumps(msg)}\n\n"
                i += 1
            if finished and i >= len(s.history):
                yield "event: end\ndata: {}\n\n"
                return
            time.sleep(0)

    return StreamingResponse(gen(), media_type="text/event-stream", headers={"Cache-Control": "no-cache"})


@app.post("/api/live/{session_id}/events")
def live_event(session_id: str, body: EventIn, user=Depends(auth.need("run"))):
    try:
        return {"effective_step": _session(session_id).inject(body.model_dump())}
    except ValueError as exc:
        _bad(exc, 409)


@app.post("/api/live/{session_id}/control")
def live_control(session_id: str, body: ControlIn, user=Depends(auth.need("run"))):
    _session(session_id).control(body.action, body.speed)
    return {"ok": True}


@app.get("/api/requests")
def get_requests(user=Depends(read)):
    return approvals.list_requests()


@app.post("/api/requests")
def post_request(body: RequestIn, user=Depends(auth.need("request"))):
    try:
        return approvals.prepare(user, body.kind, body.payload, body.reason)
    except ValueError as exc:
        _bad(exc)


@app.post("/api/requests/{request_id}/{decision}")
def decide(request_id: str, decision: Literal["approve", "reject"], body: DecisionIn,
           user=Depends(auth.need("approve"))):
    try:
        return approvals.decide(user, request_id, decision == "approve", body.payload_hash)
    except PermissionError as exc:
        _bad(exc, 403)
    except KeyError as exc:
        _bad(exc, 404)
    except ValueError as exc:
        _bad(exc, 409)


@app.get("/api/studies")
def get_studies(user=Depends(read)):
    return studies.list_studies()
```

- [ ] **Step 4: Run tests and commit**

```bash
uv run pytest -q && uv run ruff check --fix api tests
git add api tests && git commit -m "Add the GridLens HTTP API with live streaming, jobs, commitment and approvals"
```
Run the API with `uv run uvicorn gridlens_api.app:app --port 8000` and open `http://localhost:8000/docs`.

---

### Task 4: API hardening for the demo

**Files:** modify `api/gridlens_api/app.py`; extend `tests/test_api.py`.

- [ ] **Step 1: Tests**

```python
def test_bad_dates_and_unknown_controllers_are_422_not_500():
    op = client_as("operator@gridlens.local")
    body = {"site": "demo", "date": "1999-01-01", "controller": "rule_tou",
            "scenario": {"seed": 0, "regime": "normal", "events": []}}
    assert op.post("/api/runs", json=body, headers=H).status_code == 422
    body.update(date="2018-11-05", controller="magic")
    assert op.post("/api/runs", json=body, headers=H).status_code == 422


def test_cookie_is_http_only_and_strict():
    c = TestClient(app)
    r = c.post("/api/auth/login", json={"email": "viewer@gridlens.local"}, headers=H)
    cookie = r.headers["set-cookie"].lower()
    assert "httponly" in cookie and "samesite=strict" in cookie
```

- [ ] **Step 2: Make them pass**

Wrap `parks.day_start` and `make_controller` errors in every endpoint with `_bad(..., 422)` (some already are; the
`forecast`, `jobs` and `commitment` endpoints are not yet). Add a startup log line stating "demo sign-in: local use
only". Run `uv run pytest -q`, commit "Return 422 for bad inputs and document the demo sign-in".

---

### Task 5: Web app foundations

**Files:** create `apps/web` (Next.js), `apps/web/lib/api.ts`, `apps/web/lib/live.ts`, copied components.

- [ ] **Step 1: Scaffold with pinned versions**

```bash
npx create-next-app@16.4.2 apps/web --ts --tailwind --eslint --app --no-src-dir --import-alias "@/*" --use-npm
cd apps/web
npm i echarts@6.1.0 next-themes@0.4.6 @tanstack/react-query@5.104.5 lucide-react@1.61.0 clsx@2.1.1
npm i -D @playwright/test@1.64.1 @axe-core/playwright@4.14.0
cd -
```
Add to `apps/web/next.config.ts` a rewrite so the browser talks to the API on the same origin:
```ts
async rewrites() { return [{ source: "/api/:path*", destination: `${process.env.API_URL ?? "http://localhost:8000"}/api/:path*` }]; }
```
Set `"dev": "next dev -p 3100"` and `"start": "next start -p 3100"` in `package.json`.

- [ ] **Step 2: Reuse SupplyLens components (read-only clone from Plan 1)**

```bash
R=../SupplyLens-reference
for f in components/ui.tsx components/chart.tsx components/chart-impl.tsx components/chart-theme.ts app/globals.css lib/format.ts \
         components/safe-boundary.tsx components/crash.tsx components/connection-banner.tsx components/role-note.tsx \
         components/cited-answer.tsx; do
  mkdir -p apps/web/$(dirname $f)
  git -C $R show 8a69923:apps/web/$f | sed 's/SupplyLens/GridLens/g; s/supplylens/gridlens/g' > apps/web/$f
done
```
Then: in `ui.tsx` remove the `./illustration` import and replace `EmptyState` uses with the plain `Empty` component; in
`chart-impl.tsx` also register `GraphChart`, `GaugeChart` and `CustomChart` from `echarts/charts`; remove imports that
do not resolve. Keep the teal/slate tokens in `globals.css`.

The five extra files (added in v3, each read before copying) need these changes:
- `safe-boundary.tsx` — none; wrap the stress panel, power flow and the copilot panel in `<SafeBoundary name="...">`
  so one failing widget never takes the Live screen down.
- `crash.tsx` — none beyond the rename (it also renames the reload key to `gridlens-stale-build-reload`); create
  `app/error.tsx` and `app/global-error.tsx` that render `<Crash error={error} reset={reset} />` (the "Go to the
  overview" link goes to the Live screen).
- `connection-banner.tsx` — `lib/api.ts` (Step 3) exports `busySignal` (`subscribe`, `snapshot`; set for 5 s after a
  429 response); change the waking text to "The hosted demo sleeps when idle; the first visit can take about a minute"
  (Render's free tier, Plan 6 Task 5); mount it at the top of the layout with `waking` = the first `/api/me` request
  still pending.
- `role-note.tsx` — roles become `viewer`, `operator`, `approver` (`need: "operator" | "approver"`); replace `useMe`
  with GridLens's `/api/me` query and show the "switch account" button for every demo-workspace account; use it under
  each control a role cannot use (run, inject an event, request, approve).
- `cited-answer.tsx` — kept as the pattern for the copilot answer; adapted in Plan 7 Task 4 (remove the
  `lib/contract` and `intentKey` imports in this task so it compiles, and leave it unused until then).

- [ ] **Step 3: Write `lib/api.ts` and `lib/live.ts`**

`apps/web/lib/api.ts`:
```ts
export class ApiError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set("X-Requested-With", "gridlens");
  if (init.body) headers.set("Content-Type", "application/json");
  const res = await fetch(path, { ...init, headers, credentials: "same-origin" });
  const type = res.headers.get("content-type") ?? "";
  const body = type.includes("application/json") ? await res.json() : await res.text();
  if (!res.ok) {
    const detail = typeof body === "object" && body && "detail" in body ? String((body as { detail: unknown }).detail) : res.statusText;
    throw new ApiError(res.status, detail);
  }
  return body as T;
}

export const post = <T,>(path: string, body: unknown) => api<T>(path, { method: "POST", body: JSON.stringify(body) });
```

`apps/web/lib/live.ts`:
```ts
"use client";
import { useEffect, useRef, useState } from "react";

export type Step = { k: number; record: Record<string, any>; explanation: string[]; actions: { kind: string; text: string }[] };

export function useLive(sessionId: string | null) {
  const [steps, setSteps] = useState<Step[]>([]);
  const [ended, setEnded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const source = useRef<EventSource | null>(null);
  useEffect(() => {
    if (!sessionId) return;
    setSteps([]); setEnded(false); setError(null);
    const es = new EventSource(`/api/live/${sessionId}/stream`);
    source.current = es;
    es.addEventListener("step", (e) => setSteps((s) => [...s, JSON.parse((e as MessageEvent).data)]));
    es.addEventListener("end", () => { setEnded(true); es.close(); });
    es.onerror = () => setError("Connection lost; reconnecting…");
    return () => es.close();
  }, [sessionId]);
  return { steps, latest: steps.at(-1) ?? null, ended, error };
}
```

- [ ] **Step 4: Sign-in page and layout**

`app/login/page.tsx`: three buttons (Viewer, Operator, Approver) posting `/api/auth/login`, with the note "Local demo
accounts — no passwords; a real deployment would use single sign-on". `app/layout.tsx`: `ThemeProvider`
(next-themes), `QueryClientProvider`, a sidebar with the navigation of Task 6, a light/dark/system switch, the signed-in
role and a sign-out button; redirect to `/login` on a 401.

- [ ] **Step 5: Checks and commit**

```bash
npm --prefix apps/web run lint && npx --prefix apps/web tsc --noEmit -p apps/web && npm --prefix apps/web run build
git add apps/web && git commit -m "Scaffold the EMS web app with reused theme, chart and UI components"
```

---

### Task 6: Screens

**Files:** `apps/web/app/{page,compare,scheduling,forecast,fairness,impact,benchmarks,approvals,about}/page.tsx` and
components `soc-gauge.tsx`, `power-flow.tsx`, `actions-feed.tsx`, `stress-panel.tsx`, `why-panel.tsx`,
`kpi-tiles.tsx`, `gantt.tsx`.

- [ ] **Step 1: Live screen (`app/page.tsx`) — the demo centrepiece**

Controls: site, date, controller, job scheduler (`earliest`, `greedy`, `milp`, `approved`), speed (1, 4, 16 steps/s),
Start / Pause / Resume. Body, fed by `useLive`:
- `SocGauge` (SoC of the latest step, band), `PowerFlow` (PV, grid, battery, diesel → park; widths ∝ kW; "Grid (down)"
  when islanded), KPI tiles (cost so far, peak import, CO2 so far, unserved kWh, power factor, worst voltage sag), each
  labelled *simulated*.
- `ActionsFeed`: newest first, one line per automatic action with time and kind icon (battery, job, diesel, UFLS, shed,
  VAR), from `step.actions`.
- `WhyPanel`: `step.explanation` of the latest step.
- A day chart: load, PV, import, SoC and frequency nadir markers; vertical line at the current step.
- `StressPanel` (operator only): **Blackout** (duration 15 min–4 h), **Cloud drop**, **Machine start-up** (15–35 % of
  peak), **Demand-response event** (reduction kW). Each posts `/api/live/{id}/events` and shows "takes effect at HH:MM".
  Keyboard shortcuts B, C, M, D with `aria-keyshortcuts`.

`components/actions-feed.tsx`:
```tsx
import type { Step } from "@/lib/live";

const ICON: Record<string, string> = { battery: "🔋", grid: "⚡", job: "🏭", flex: "⏳", diesel: "🛢️", ufls: "📉", shed: "✂️", var: "〰️" };

export function ActionsFeed({ steps }: { steps: Step[] }) {
  const rows = steps.flatMap((s) => s.actions.map((a, i) => ({ key: `${s.k}-${i}`, time: String(s.record.timestamp).slice(11, 16), ...a }))).reverse().slice(0, 40);
  return (
    <section aria-labelledby="actions-title" className="rounded-xl border border-line bg-surface p-4">
      <h2 id="actions-title" className="text-sm font-semibold">Automated dispatch actions</h2>
      {rows.length === 0 ? <p className="mt-2 text-sm text-muted">No actions yet.</p> : (
        <ol className="mt-2 max-h-80 space-y-1 overflow-y-auto text-sm" aria-live="polite">
          {rows.map((r) => (
            <li key={r.key} className="flex gap-2"><span aria-hidden>{ICON[r.kind] ?? "•"}</span>
              <span className="num text-muted">{r.time}</span><span>{r.text}</span></li>
          ))}
        </ol>
      )}
    </section>
  );
}
```

`components/stress-panel.tsx`:
```tsx
"use client";
import { useEffect, useState } from "react";
import { post } from "@/lib/api";

type Kind = "blackout" | "cloud_drop" | "machine_start" | "dr_event";
const BUTTONS: { kind: Kind; label: string; key: string }[] = [
  { kind: "blackout", label: "Blackout now", key: "b" }, { kind: "cloud_drop", label: "Cloud drop now", key: "c" },
  { kind: "machine_start", label: "Machine start-up now", key: "m" }, { kind: "dr_event", label: "Demand-response event now", key: "d" },
];

export function StressPanel({ sessionId, peakKw }: { sessionId: string; peakKw: number }) {
  const [duration, setDuration] = useState(8);
  const [note, setNote] = useState<string | null>(null);
  async function fire(kind: Kind) {
    const magnitude = kind === "cloud_drop" ? 0.3 : kind === "machine_start" ? 0.25 * peakKw : kind === "dr_event" ? 0.2 * peakKw : 0;
    const r = await post<{ effective_step: number }>(`/api/live/${sessionId}/events`, { kind, duration, magnitude });
    const minutes = r.effective_step * 15;
    setNote(`${kind.replace("_", " ")} takes effect at ${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`);
  }
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
      const b = BUTTONS.find((x) => x.key === e.key.toLowerCase());
      if (b) void fire(b.kind);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });
  return (
    <section aria-labelledby="stress-title" className="rounded-xl border border-line bg-surface p-4">
      <h2 id="stress-title" className="text-sm font-semibold">Stress test</h2>
      <label className="mt-2 block text-sm">Duration (15-minute steps)
        <input type="number" min={1} max={16} value={duration} onChange={(e) => setDuration(Number(e.target.value))} className="ml-2 w-16 rounded border border-line bg-bg px-1" />
      </label>
      <div className="mt-3 grid grid-cols-2 gap-2">
        {BUTTONS.map((b) => (
          <button key={b.kind} onClick={() => fire(b.kind)} aria-keyshortcuts={b.key.toUpperCase()}
            className="rounded-lg bg-accent px-3 py-2 text-sm font-semibold text-accent-ink">{b.label} <kbd className="ml-1 opacity-70">{b.key.toUpperCase()}</kbd></button>
        ))}
      </div>
      {note && <p role="status" className="mt-2 text-sm">{note}</p>}
    </section>
  );
}
```
`components/soc-gauge.tsx`:
```tsx
"use client";
import { baseOption, Chart, token, useChartTheme } from "./chart";

export function SocGauge({ soc, band }: { soc: number; band: string }) {
  const theme = useChartTheme();
  const option = {
    ...baseOption(theme),
    series: [{ type: "gauge", min: 0, max: 100, progress: { show: true }, detail: { formatter: "{value}%" },
      data: [{ value: Math.round(soc * 100), name: `${band} band` }] }],
  };
  return <Chart option={option} height={220} label={`Battery state of charge ${Math.round(soc * 100)} percent, ${band} price band`} />;
}
```

`components/power-flow.tsx`:
```tsx
"use client";
import { baseOption, Chart, token, useChartTheme } from "./chart";

type Rec = { pv_used_kw: number; grid_import_kw: number; grid_export_kw: number; battery_kw: number;
  diesel_kw: number; load_kw: number; shed_kw: number; grid_available: boolean };

export function PowerFlow({ record }: { record: Rec }) {
  const theme = useChartTheme();
  const grid = record.grid_available ? "Grid" : "Grid (down)";
  const nodes = [{ name: "Solar", x: 0, y: 0 }, { name: grid, x: 0, y: 100 }, { name: "Battery", x: 0, y: 200 },
    { name: "Diesel", x: 0, y: 300 }, { name: "Park", x: 300, y: 150 }];
  const links = [
    { source: "Solar", target: "Park", value: record.pv_used_kw },
    { source: grid, target: "Park", value: record.grid_import_kw },
    { source: "Park", target: grid, value: record.grid_export_kw },
    { source: "Battery", target: "Park", value: Math.max(record.battery_kw, 0) },
    { source: "Park", target: "Battery", value: Math.max(-record.battery_kw, 0) },
    { source: "Diesel", target: "Park", value: record.diesel_kw },
  ].filter((l) => l.value > 0.5);
  const option = {
    ...baseOption(theme),
    series: [{ type: "graph", layout: "none", symbolSize: 56, roam: false, edgeSymbol: ["none", "arrow"],
      label: { show: true }, data: nodes,
      links: links.map((l) => ({ ...l, label: { show: true, formatter: `${Math.round(l.value)} kW` },
        lineStyle: { width: 1 + Math.min(12, l.value / 60) } })) }],
  };
  return <Chart option={option} height={300} label={`Power flows: ${links.map((l) => `${l.source} to ${l.target} ${Math.round(l.value)} kW`).join(", ")}`} />;
}
```
Match `baseOption`, `token` and `useChartTheme` to the signatures in the copied `chart-theme.ts` (remove `token` from
the imports if unused) and show the text "Grid (down)" as a visible label too, so the browser test can find it.

- [ ] **Step 2: Other screens**

- **Compare:** pick a day, scenario and up to five controllers; post `/api/runs` for each; KPI table with the better
  value per row marked and the classical baselines highlighted; overlaid SoC and import curves.
- **Scheduling:** `/api/sites/{site}/jobs` → a Gantt per scheduler (rows = jobs, bars = runs, shaded windows from
  release to deadline), grid cost without battery per scheduler; an operator button "Request approval of the MILP
  schedule" posting a `job_schedule` request with the cost difference as the reason; `/commitment` Gantt with a "storm
  warning" toggle.
- **Forecast:** fan chart (q10–q90, q25–q75, median) and actuals for load and PV at a chosen step; weather toggle
  (observed / persistence); GF1 numbers from `/api/studies`.
- **Fairness:** published shed order and rotation rule; shed log of a run (tenant, kW, trigger, rule); shed energy
  per kWh of demand per tenant.
- **Impact:** a run vs `no_battery` on the same day and scenario: peak shaved, energy and demand-charge savings, CO2
  avoided, diesel hours, NOx and PM.
- **Benchmarks:** study cards from `/api/studies` (headline, status, CIs, negative results).
- **Approvals:** pending requests with payload, hash, requester and expiry; approvers approve or reject (sending the
  shown hash); requesters see their own button disabled with the reason.
- **About:** pipeline diagram (ingestion → ML → optimisation → simulation → API/UI), MDP formulation, ethics
  (transparency, cybersecurity, environmental justice), implementation roadmap, data provenance and licences.

- [ ] **Step 3: Checks and commit**

```bash
npm --prefix apps/web run lint && npx --prefix apps/web tsc --noEmit -p apps/web && npm --prefix apps/web run build
git add apps/web && git commit -m "Add EMS screens: live, compare, scheduling, forecast, fairness, impact, benchmarks, approvals, about"
```

---

### Task 7: Browser journeys

**Files:** `apps/web/playwright.config.ts`, `apps/web/e2e/live.spec.ts`, `apps/web/e2e/approvals.spec.ts`.
(The accessibility checks are in Task 9; the screenshots and the backup recording are in Task 10.)

- [ ] **Step 1: Configure Playwright to start both servers**

```ts
import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "e2e",
  use: { baseURL: "http://localhost:3100" },
  webServer: [
    { command: "cd ../.. && GRIDLENS_VAR_DIR=$(mktemp -d) uv run uvicorn gridlens_api.app:app --port 8000", url: "http://localhost:8000/api/health", reuseExistingServer: true, timeout: 120_000 },
    { command: "npm run build && npm run start", url: "http://localhost:3100/login", reuseExistingServer: true, timeout: 240_000 },
  ],
  projects: [{ name: "desktop", use: { viewport: { width: 1440, height: 900 } } }, { name: "mobile", use: { viewport: { width: 390, height: 844 } } }],
});
```

- [ ] **Step 2: Journeys**

`e2e/live.spec.ts`:
```ts
import { expect, test } from "@playwright/test";

test("a peer-pressed blackout islands the park and the actions feed shows load-shedding", async ({ page }) => {
  await page.goto("/login");
  await page.getByRole("button", { name: /Operator/ }).click();
  await page.getByLabel("Site").selectOption("demo");
  await page.getByLabel("Date").fill("2018-11-05");
  await page.getByLabel("Controller").selectOption("rule_tou");
  await page.getByLabel("Speed").selectOption("16");
  await page.getByRole("button", { name: "Start" }).click();
  await page.keyboard.press("b");
  await expect(page.getByRole("status")).toContainText("takes effect at");
  await expect(page.getByText("Grid (down)")).toBeVisible({ timeout: 30_000 });
  await expect(page.getByRole("region", { name: "Automated dispatch actions" })).toContainText(/shed|UFLS|discharge/);
});
```
`e2e/approvals.spec.ts`: operator requests approval of the MILP schedule on Scheduling; the same operator sees no
approve button; approver approves; a live run with scheduler `approved` shows the moved job start in the Gantt.

- [ ] **Step 3: Run and commit**

```bash
cd apps/web && npx playwright install chromium && npx playwright test --project desktop --project mobile && cd -
git add apps/web && git commit -m "Add browser journeys for live mode and approvals"
```

---

### Task 8: Offline demo with Docker and CI for the web app

**Files:** `Dockerfile.api`, `apps/web/Dockerfile`, `docker-compose.yml`, `.github/workflows/ci.yml` (web job),
`docs/demo-runbook.md`.

- [ ] **Step 1: Containers**

`Dockerfile.api`:
```dockerfile
FROM python:3.12-slim
COPY --from=ghcr.io/astral-sh/uv:0.11.18 /uv /usr/local/bin/uv
WORKDIR /app
COPY pyproject.toml uv.lock ./
COPY ml ml
COPY sim sim
COPY optimisation optimisation
COPY control control
COPY api api
COPY config config
COPY evaluations evaluations
COPY artifacts artifacts
RUN uv sync --frozen --no-dev --no-install-project && uv sync --frozen --no-dev
EXPOSE 8000
CMD ["uv", "run", "--no-sync", "uvicorn", "gridlens_api.app:app", "--host", "0.0.0.0", "--port", "8000"]
```
`apps/web/Dockerfile`: Node 24 slim, `npm ci`, `npm run build`, `npm run start` on 3100 with `API_URL=http://api:8000`.
`docker-compose.yml`: services `api` (mounts `data/raw`, `data/silver`, `models`, `var` read-write for `var`, read-only
for the rest; sets `GRIDLENS_SESSION_SECRET` from `.env`) and `web` (depends on `api`), ports bound to `127.0.0.1`.
PyTorch is not installed in the API image: it lives in the `train` dependency group (Plan 3 Task 8), and the image
installs only the default dependencies (`uv sync --frozen --no-dev`).

- [ ] **Step 2: Offline check and runbook**

Turn Wi-Fi off, run `docker compose up --build`, open `http://localhost:3100`, run a live day on `kr_gwangyang` and
`demo`, press each stress button. Write `docs/demo-runbook.md`: start-up commands and time, the order of screens, the
fallback (`demo` site if the real data is missing; the backup video if the laptop fails), and who drives.

- [ ] **Step 3: CI web job**

Add to `.github/workflows/ci.yml`:
```yaml
  web:
    runs-on: ubuntu-24.04
    steps:
      - uses: actions/checkout@v4
      - uses: astral-sh/setup-uv@v6
      - uses: actions/setup-node@v4
        with: { node-version: 24 }
      - run: uv sync --frozen --no-dev && npm --prefix apps/web ci
      - run: npm --prefix apps/web run lint && npx --prefix apps/web tsc --noEmit -p apps/web
      - run: cd apps/web && npx playwright install --with-deps chromium && npx playwright test --project desktop
```

- [ ] **Step 4: Commit**

```bash
git add -A && git commit -m "Add the offline Docker demo, runbook and web CI"
```
Mark Plan 4 done in `PROJECT_STATUS.md`.

### Task 9: Operator-screen polish and usability study UX1 (v3; owner Harsh)

Look, layout, states and accessibility of every screen, in the high-performance HMI style of spec §8.1, then a small
usability study. Front-end only (`apps/web`); data the screens need comes from the API tasks.

**Files:** `apps/web/app/globals.css`, `apps/web/components/*.tsx`, `apps/web/e2e/a11y.spec.ts`,
`docs/ui-style-guide.md`, `evaluations/ux1_usability_study.py`, `docs/course/ux1/`.

- [ ] **Step 1: Style guide** — one page `docs/ui-style-guide.md`: teal/slate colour tokens, type scale, spacing scale,
  card and table density, icon set (lucide), provenance badge style (observed / simulated / assumed), chart palette for
  both themes.
- [ ] **Step 2: Layout and responsiveness** — every screen at 390, 768 and 1440 px wide with no horizontal scrolling;
  the Live screen keeps SoC, power flow and the actions feed above the fold at 1440 × 900 (projector size).
- [ ] **Step 3: Themes** — light, dark and system look equally finished; ECharts colours come from `chart-theme.ts`
  and change with the theme without losing zoom.
- [ ] **Step 4: States** — loading skeletons that keep layout, empty states that say what to do, error states with a
  retry, and a visible banner when the live stream disconnects.
- [ ] **Step 5: Accessibility** — visible focus, keyboard hints for B/C/M/D, labels on every control, text contrast at
  least 4.5:1, reduced motion respected. `e2e/a11y.spec.ts`: axe on every screen in light and dark themes with no
  serious or critical violations.
  ```ts
  import AxeBuilder from "@axe-core/playwright";
  import { expect, test } from "@playwright/test";
  const SCREENS = ["/", "/compare", "/scheduling", "/forecast", "/fairness", "/impact", "/benchmarks", "/approvals", "/about"];
  for (const theme of ["light", "dark"] as const) {
    for (const path of SCREENS) {
      test(`${path} has no serious accessibility problems (${theme})`, async ({ page }) => {
        await page.emulateMedia({ colorScheme: theme });
        await page.goto("/login");
        await page.getByRole("button", { name: /Viewer/ }).click();
        await page.goto(path);
        const r = await new AxeBuilder({ page }).analyze();
        expect(r.violations.filter((v) => ["serious", "critical"].includes(v.impact ?? ""))).toEqual([]);
      });
    }
  }
  ```
- [ ] **Step 6: High-performance HMI pass** — grey neutral surfaces; colour reserved for abnormal states and alarm
  priorities (P1 red, P2 orange, P3 yellow, P4 blue, each also shown by shape and text, never colour alone); trends
  with target bands next to every key value (SoC, frequency, power factor, import vs limit); the alarm list (Plan 6
  Task 4) docked on the Live screen with acknowledge buttons; one visual language across screens.
- [ ] **Step 7: Usability study UX1** — 5 participants (classmates outside Group 2), three tasks: (a) find why a
  tenant was shed and by which rule, (b) approve a moved production schedule, (c) respond to a P1 alarm during the
  blackout stress test. Record success, time and errors per task and the 10-item System Usability Scale; consent note,
  no names stored. `evaluations/ux1_usability_study.py` reads `docs/course/ux1/responses.csv` and writes the SUS mean
  with a bootstrap CI and per-task success; register UX1. Fix the top three problems found, then re-test one task.
- [ ] **Step 8: Run and open the pull request**
  ```bash
  cd apps/web && npm run lint && npx tsc --noEmit && npx playwright test --project desktop --project mobile && cd -
  ```


### Task 10: Landing page, screenshots, pitch video and backup recording (v3; owner Gagandeep)

**Files:** `apps/web/app/welcome/page.tsx` (route `/welcome`, built in the core from Gagandeep's copy), `docs/course/landing-copy.md`,
`apps/web/e2e/screenshots.spec.ts`, `apps/web/e2e/demo-recording.spec.ts`, `docs/course/screenshots/`,
`docs/course/pitch-video.md`.

- [ ] **Step 1: Landing copy** — `landing-copy.md`: one-line value proposition, three benefits each tied to a study
  number from `docs/course/metrics.md` (labelled simulated), who it is for, "Try the demo" and "Upload your site" calls
  to action, a data and limitations note. The page renders this copy and pings `/api/health` (Plan 6 Task 5).
- [ ] **Step 2: Screenshots for the report and deck** — `e2e/screenshots.spec.ts` saves every screen in both themes at
  1440 × 900 into `docs/course/screenshots/` (file names `<screen>-<theme>.png`).
- [ ] **Step 3: Backup demo recording** — `e2e/demo-recording.spec.ts`: the demo script (Plan 5 Task 9) as one test
  with `test.use({ video: "on" })`; keep the video from `test-results/` as the fallback for presentation day.
- [ ] **Step 4: Pitch video (90 seconds)** — script in `pitch-video.md` (problem, live stress test, copilot answer
  with a citation, results with CIs, roadmap); screen-recorded from the hosted demo; used as the deck's opener.
- [ ] **Step 5: Run and open the pull request** — `cd apps/web && npx playwright test --project desktop && cd -`.

## Done when

- `uv run pytest -q` and the Playwright desktop and mobile projects pass.
- With Wi-Fi off, `docker compose up` serves the dashboard; a live day runs; each stress button changes the park; an
  approved MILP schedule is used by a later run; the recorded backup video exists.
