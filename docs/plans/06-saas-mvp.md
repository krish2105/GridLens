# GridLens Plan 6 — SaaS-shaped MVP: workspaces, bring-your-own-site, OpenADR, alarms, hosting, security

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn the course prototype into something a visitor can actually use: sign in to a hosted demo, work inside a
workspace, upload their own site's 15-minute load and get a sizing and benchmark, receive demand-response events over
an OpenADR 3-shaped API, see prioritised alarms with a shift report — with a hash-chained audit log and the security
basics a reviewer will check.

**Architecture:** Extends `api/gridlens_api` (Plan 4). One SQLite file (`var/gridlens.db`, standard-library `sqlite3`,
no ORM) holds workspaces, members, uploaded sites, the run index and the audit log; run bodies stay JSON files.
Sizing lives in `sim/gridlens_sim/sizing.py`; alarms in `control/gridlens_control/alarms.py`. Hosting: the API as a
Docker web service on Render's free tier, the web app on Vercel, with a Vercel rewrite of `/api/*` to Render so the
browser sees one origin (no third-party cookies).

**Tech Stack:** FastAPI, sqlite3, python-multipart, pandas, pvlib, PyJWT, Next.js, Render, Vercel, cyclonedx-bom.

**Spec:** `docs/spec/gridlens-design.md` §8.2–§8.5, §9.4–§9.5. **Requires:** Plans 1–4.
**Build model:** core code, built task by task with tests first; the owner reviews and approves the pull request, runs
it and writes `docs/owners/p6-t<n>.md`.
**Owners:** Krishna Mathur (Tasks 1, 5, 6, and since 29 Nov 2026 the UI parts of Tasks 2–4), Atharva Soundankar
(Task 2), Advait Dalvi (Task 3), Yash Petkar (Task 4).
Second reviewer for Krishna's tasks: Harsh Verma.

## Global Constraints

- Workspace isolation: every read and write is scoped to the caller's workspace; another workspace's id returns 404.
- Every write appends an audit entry; `audit.verify()` must pass in tests after any sequence of writes.
- Uploads: CSV only, ≤ 5 MB, 28–400 days of 15-minute data; reject anything else with a clear 422 message.
- Hosted mode (`GRIDLENS_MODE=hosted`): no training, no LightGBM fitting larger than the upload task's budget, MPC with
  32 steps and 5 scenarios, peak memory < 450 MB (tested).
- No network in tests (Open-Meteo is faked); no secrets in the repository (`GRIDLENS_SECRET`, `OPENADR_CLIENTS` come
  from the environment, with local defaults only when `GRIDLENS_MODE=local`).
- Commit after each task; messages carry no attribution lines.

## File map

| File | Purpose |
|---|---|
| `api/gridlens_api/store.py` | SQLite schema, workspaces, members, sites, run index |
| `api/gridlens_api/audit.py` | hash-chained audit log |
| `api/gridlens_api/byo.py`, `sim/gridlens_sim/sizing.py` | upload validation, weather for any location, sizing grid search |
| `api/gridlens_api/openadr.py`, `control/gridlens_control/ven.py` | OpenADR 3-shaped VTN subset and the park's VEN |
| `control/gridlens_control/alarms.py`, `api/gridlens_api/shift.py` | alarms, flood guard, shift report |
| `docs/ops/sop-*.md` | standard operating procedures |
| `render.yaml`, `apps/web/vercel.json`, `api/gridlens_api/hosted.py` | hosting |
| `api/gridlens_api/security.py`, `docs/security/iec62443-zones.md`, `docs/security/sbom/` | headers, limits, zones, SBOM |
| `tests/test_store.py`, `test_byo.py`, `test_openadr.py`, `test_alarms.py`, `test_hosted.py`, `test_security.py` | tests |

---

### Task 1: Workspaces, run index and the hash-chained audit log (owner Krishna)

**Interfaces:**
- `store.connect(path=None) -> sqlite3.Connection` (path from `GRIDLENS_VAR_DIR`; creates the schema; `PRAGMA
  foreign_keys=ON`, WAL mode).
- `store.create_workspace(con, name, owner_email) -> str`, `store.add_member(con, ws, email, role)`,
  `store.workspace_of(con, email) -> str | None`, `store.role_in(con, ws, email) -> str | None`,
  `store.index_run(con, ws, run_id, meta: dict)`, `store.list_runs(con, ws) -> list[dict]`,
  `store.run_workspace(con, run_id) -> str | None`.
- `audit.append(con, ws, actor, action, payload: dict) -> str` (entry hash), `audit.verify(con, ws) -> bool`,
  `audit.entries(con, ws) -> list[dict]`.
- `auth.need(op)` now returns the user with `workspace`; `runs.run_day` and approvals take the workspace and index or
  audit what they write. Demo accounts are seeded into workspace `demo`.

- [ ] **Step 1: Write the failing tests** (`tests/test_store.py`)

```python
import json

from gridlens_api import audit, store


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
```

API test (append to `tests/test_api.py`): a user of workspace B gets 404 on `GET /api/runs/{id}` of a run made in A.

- [ ] **Step 2: Run them and see them fail** — `uv run pytest tests/test_store.py -q`.

- [ ] **Step 3: Implement**

Schema: `workspaces(id TEXT PK, name, created)`, `members(ws, email, role, PK(ws,email))`,
`sites(id PK, ws, name, meta JSON, created)`, `runs(id PK, ws, meta JSON, created)`,
`audit(ws, seq, ts, actor, action, payload, prev_hash, hash, PK(ws,seq))`.

```python
def _digest(prev: str, ts: str, actor: str, action: str, payload: str) -> str:
    return hashlib.sha256("\x1f".join([prev, ts, actor, action, payload]).encode()).hexdigest()

def append(con, ws, actor, action, payload):
    row = con.execute("SELECT seq, hash FROM audit WHERE ws=? ORDER BY seq DESC LIMIT 1", (ws,)).fetchone()
    seq, prev = (row[0] + 1, row[1]) if row else (1, "0" * 64)
    ts, body = datetime.now(UTC).isoformat(), json.dumps(payload, sort_keys=True, separators=(",", ":"))
    h = _digest(prev, ts, actor, action, body)
    con.execute("INSERT INTO audit VALUES (?,?,?,?,?,?,?,?)", (ws, seq, ts, actor, action, body, prev, h))
    con.commit()
    return h
```
`verify` recomputes every digest in order and checks each `prev_hash` equals the previous `hash`.

- [ ] **Step 4: Wire the API** — `GET /api/workspaces/me`, `GET /api/runs` (index of the caller's workspace),
  `GET /api/audit` (approver only) with `{"entries": [...], "verified": bool}`; run, approval, upload and DR writes call
  `audit.append`.
- [ ] **Step 5: Run all tests, commit** — `git commit -m "Add workspaces, run index and a hash-chained audit log"`.

### Task 2: Bring your own site — upload, weather, sizing and benchmark (owner Atharva)

**Interfaces:**
- `byo.parse_load_csv(data: bytes) -> pd.Series` (15-minute kW, tz-aware) raising `UploadError(message)`; accepts
  columns `timestamp` and one of `kw`, `load_kw`, `kwh` (kWh per 15 min → kW × 4); max 5 MB; 28–400 days; gaps up
  to 4 steps interpolated, longer gaps rejected; negative values rejected.
- `byo.weather_for(lat, lon, tz, index, *, online: bool, client=None) -> pd.DataFrame` (Open-Meteo archive when online
  and cached under `data/silver/byo/`; otherwise pvlib clear-sky GHI × a seasonal cloud factor, labelled simulated).
- `sizing.size_site(load_kw, weather, tariff, *, pv_ratios=(0.4, 0.8, 1.2), battery_hours=(1, 2, 4), controllers=
  ("rule_tou", "stochastic_mpc"), days=14, capex=CAPEX) -> pd.DataFrame` with one row per size and controller: cost,
  peak import, CO2, unserved energy, simple payback years (capex marked assumed).
- Endpoints: `POST /api/sites` (multipart: `file`, `name`, `latitude`, `longitude`, `timezone`, `tariff`; operator),
  `GET /api/sites/{id}/sizing` (read; computes once and caches in `var/sizing/<id>.json`), `GET /api/tariffs`.

- [ ] **Step 1: Write the failing tests** (`tests/test_byo.py`)

```python
import pandas as pd
import pytest

from gridlens_api.byo import UploadError, parse_load_csv


def csv(days=30, step="15min", kw=100.0):
    idx = pd.date_range("2025-01-01", periods=days * 96, freq=step, tz="UTC")
    return pd.DataFrame({"timestamp": idx.astype(str), "kw": kw}).to_csv(index=False).encode()


def test_good_file_parses_to_15_minute_kw():
    s = parse_load_csv(csv())
    assert len(s) == 30 * 96 and s.index.freqstr in ("15min", "15T") and s.min() == 100.0


@pytest.mark.parametrize("data,msg", [
    (csv(days=10), "at least 28 days"),
    (csv(step="1h"), "15-minute"),
    (b"=cmd|' /C calc'!A0,kw\n", "timestamp"),
    (b"x" * (5 * 1024 * 1024 + 1), "5 MB"),
])
def test_bad_files_are_rejected_with_a_reason(data, msg):
    with pytest.raises(UploadError, match=msg):
        parse_load_csv(data)
```
Sizing test with a synthetic 28-day load and clear-sky weather: the table has 3 × 3 × 2 rows, energy balance of every
benchmark episode < 1e-6 kW, and a bigger battery never raises the MPC's peak import on the same days.

- [ ] **Step 2–3: Implement** `parse_load_csv` (read with `pd.read_csv(..., dtype=str, nrows=40_000)`, parse
  timestamps with `utc=True`, infer step from the median difference, reject non-15-minute data), `weather_for`,
  `size_site` (builds a `Site` from `config/sites/byo_template.yaml` with the chosen ratios and tariff, reuses
  `build_series`, `MicrogridEnv`, `run_episode`). In hosted mode the sizing uses the last 14 days and the 32-step MPC.
- [ ] **Step 4: Screen** — "Sites" page: upload form with the column rules, progress, then the sizing table and a
  cost-vs-battery chart; every number labelled (their observed load, simulated PV, assumed capex).
- [ ] **Step 5: Run tests, commit** — `git commit -m "Add bring-your-own-site upload, weather and sizing"`.

### Task 3: OpenADR 3-shaped demand-response endpoint and the park's VEN (owner Advait)

Before coding, download the OpenADR 3 OpenAPI YAML from openadr.org (announce it in the group chat; it is small) into
`docs/standards/openadr3.yaml` and take field names from it; where this plan's names differ, the YAML wins.

**Interfaces:**
- `POST /openadr3/auth/token` (client credentials from `OPENADR_CLIENTS`, form `client_id`, `client_secret`) →
  `{"access_token", "token_type": "Bearer", "expires_in": 900}` (HS256 JWT with `sub`, `role` `vtn`/`ven`, `exp`).
- `GET|POST /openadr3/programs`, `GET|POST /openadr3/events`, `GET /openadr3/events/{id}`, `POST /openadr3/reports`,
  `GET /openadr3/reports?eventID=`; bearer token required; VEN tokens cannot create events.
- Event body (subset): `{"programID", "eventName", "intervalPeriod": {"start", "duration"}, "intervals": [{"id",
  "payloads": [{"type": "IMPORT_CAPACITY_LIMIT", "values": [kw]}]}]}`.
- `ven.events_to_scenario(events, day_start_ts, p_peak_kw, base_import_kw) -> list[Event]` (each interval becomes a
  `dr_event` with magnitude = baseline import − limit, floored at 0); `ven.report_for(event, run) -> dict` (baseline,
  achieved reduction per interval, shortfall).
- Live sessions accept `{"kind": "openadr", "event_id": ...}`; the Live screen shows "DR event received via OpenADR".

- [ ] **Step 1: Failing tests** (`tests/test_openadr.py`): no token → 401; VEN token cannot `POST /events` (403);
  expired token → 401; a created event maps to `dr_event` steps covering exactly its interval; the report's achieved
  reduction equals baseline import minus simulated import for each step; reports are audited.
- [ ] **Step 2–3: Implement** `openadr.py` (router mounted at `/openadr3`, storage in SQLite tables `adr_programs`,
  `adr_events`, `adr_reports` scoped by workspace) and `ven.py`.
- [ ] **Step 4: Demo hook** — a "Send DR event" button for the approver role that posts an OpenADR event to the running
  live session (the peer-pressed stress test can use it).
- [ ] **Step 5: Run tests, commit** — `git commit -m "Add an OpenADR 3-shaped demand-response API and VEN"`.

### Task 4: Alarms, flood guard, shift report and procedures (owner Yash)

**Interfaces:**
- `alarms.Alarm(id, priority: int (1–4), code, text, step, ack_required: bool)`;
  `alarms.alarms_of(rec, prev_rec, site, tenants) -> list[Alarm]` with codes `UFLS_STAGE`, `CRITICAL_SHED` (P1),
  `ISLANDED`, `SAG_LIMIT` (P2), `LOW_SOC` (< 15 %), `LOW_PF` (< target), `DR_SHORTFALL` (P3), `JOB_HELD`,
  `DIESEL_START`, `RECONNECTED` (P4);
  `alarms.AlarmBook(max_per_window=10, window_steps=4)` with `push(alarms) -> list[Alarm]` (suppresses an active
  duplicate code, keeps every P1, counts suppressed), `ack(id, user)`, `active()`, `suppressed`.
- Live stream events `alarm` and `alarm_ack`; `POST /api/live/{id}/alarms/{alarm_id}/ack` (operator).
- `shift.report(run) -> str` (Markdown: KPIs, alarms by priority, sheds with reasons, jobs held, DR delivered,
  approvals) at `GET /api/runs/{id}/shift-report`.

- [ ] **Step 1: Failing tests** (`tests/test_alarms.py`): a blackout day raises exactly one `ISLANDED` (not one per
  step) and one `RECONNECTED`; a UFLS stage raises a P1 with `ack_required`; the flood guard never drops a P1 and caps
  others at 10 per window; an unacknowledged P1 stays in `active()`.
- [ ] **Step 2–3: Implement** alarms and shift report.
- [ ] **Step 4: Procedures** — `docs/ops/sop-blackout.md`, `sop-dr-event.md`, `sop-sensor-fault.md`: trigger, first
  5 minutes, checks, who approves what, when to escalate, how to return to normal; each step names the GridLens screen.
  These are knowledge-base sources for the copilot (Plan 7).
- [ ] **Step 5: Run tests, commit** — `git commit -m "Add prioritised alarms, a shift report and three procedures"`.

### Task 5: Hosted demo on Render and Vercel (owner Krishna)

**Interfaces:** `hosted.settings()` reads `GRIDLENS_MODE` (`local` | `hosted`), `GRIDLENS_SECRET` (required in
hosted mode), `GRIDLENS_ALLOWED_ORIGIN`; `hosted.seed()` loads precomputed runs and forecast caches from
`var/seed/` (built by `scripts/build_seed.py`, committed as a small release asset, not in git) on start-up.

- [ ] **Step 1: Failing tests** (`tests/test_hosted.py`): in hosted mode the app refuses to start without
  `GRIDLENS_SECRET`; `/api/health` reports `mode: hosted` and the seed version; a full-day demo run plus a sizing call
  keep peak memory below 450 MB (measured with `resource.getrusage(...).ru_maxrss` in a subprocess); training
  endpoints do not exist in hosted mode.
- [ ] **Step 2: Render** — `render.yaml`: one free web service from `Dockerfile.api`, health check `/api/health`,
  environment variables set in the Render dashboard (never in git), auto-deploy from `main` only.
- [ ] **Step 3: Vercel** — project root `apps/web`; `apps/web/vercel.json` rewrites `/api/:path*` and
  `/openadr3/:path*` to the Render URL, so cookies stay first-party; production branch `main`, previews for pull requests.
- [ ] **Step 4: Cold start** — the landing page pings `/api/health` and shows "waking the simulator (about a minute)"
  while Render starts; runbook line: open the hosted demo 10 minutes before the slot.
- [ ] **Step 5: Public sign-in** — hosted demo offers the three demo roles in the `demo` workspace plus "create a
  workspace" with an email (no password; labelled demo-only, data deleted after 7 days by a start-up sweep).
- [ ] **Step 6: Commit** — `git commit -m "Host the demo on Render and Vercel with a low-memory mode"`; record both URLs
  in `README.md`.

### Task 6: Security hardening, IEC 62443 zones and SBOM (owner Krishna)

- [ ] **Step 1: Failing tests** (`tests/test_security.py`): every API response carries
  `Content-Security-Policy: default-src 'none'; frame-ancestors 'none'`, `X-Content-Type-Options: nosniff`,
  `Referrer-Policy: no-referrer`, `Strict-Transport-Security` (hosted mode); cookies are `HttpOnly`, `SameSite=Lax`,
  `Secure` in hosted mode; the 31st run in an hour from one client gets 429; uploads over 5 MB get 413 before parsing;
  CSV exports prefix cells starting with `= + - @` with `'`.
- [ ] **Step 2: Implement** `security.py` (headers middleware, an in-memory token bucket per session and IP for runs
  (30/h), live sessions (3 at once), uploads (5/h), copilot (60/h)); Next.js `headers()` with a CSP allowing only self,
  inline styles needed by ECharts, and the API origin.
- [ ] **Step 3: Zones and conduits** — `docs/security/iec62443-zones.md`: zones (Internet/visitor, cloud EMS
  (GridLens), plant control (battery, diesel, PV inverters — not built), field devices), conduits between them with
  the protocol, direction, authentication and target security level (SL 2 for EMS↔control), and what GridLens
  implements versus what a real deployment would need. Update `docs/security/threat-model.md` (STRIDE) with uploads,
  OpenADR tokens, the audit log and the copilot.
- [ ] **Step 4: SBOM in CI** — `uv run cyclonedx-py environment -o docs/security/sbom/python.cdx.json` and
  `npm --prefix apps/web sbom --sbom-format cyclonedx > docs/security/sbom/web.cdx.json`; CI uploads both as artifacts
  and fails on `pip-audit` or `npm audit --audit-level=high` findings.
- [ ] **Step 5: Run tests, commit** — `git commit -m "Add security headers, rate limits, IEC 62443 zones and SBOMs"`.

## Done when

- `uv run pytest -q` passes, including isolation, audit tamper detection, upload rejection, OpenADR auth and mapping,
  alarms and the hosted memory test.
- The hosted demo works from a phone on mobile data: sign in, run a live day, upload a CSV and see its sizing, send an
  OpenADR event and see the DR response, read the shift report; the audit page shows `verified: true`.
