# GridLens — design specification (v3)

**Date:** 2026-11-28 (v3; v2 earlier the same day; v1: 2026-11-17) · **Repository:** new, `GridLens` (lean; not a conversion of SupplyLens)
**Brief:** Group 2, *Intelligent Microgrid Energy Dispatch & Demand Response for Smart Industrial Parks* (Dr Sandip Kumar
Roy, Session III final group project, slides 19, 20 and 22, 17 November 2026)
**Why v2:** the gap review of 28 November (`docs/GAP_REVIEW_2026-11-28.md`) found one missing topic (machine scheduling),
several partial ones, and a lot of enterprise work that earns no marks. v2 adds the missing pieces, cuts the rest, and
moves the build into its own repository.
**Why v3:** a strict scorecard (`docs/SCORECARD_2026-11-28.md`) projected v2 at 77/100 against the rubric plus a panel
of industry and academic reviewers. v3 adds what was missing: a SaaS-shaped MVP that anyone can try with their own site
(§8.2–§8.3), a standards-shaped demand-response endpoint (§8.4), operator alarms and procedures (§8.5), a grounded
operator copilot on a local language model (§8.6), electric fleet charging (§4.5), and a research pack (§7: GF2, TP1,
SA1, UX1, CP1). It also changes how the work is done (§12.4).

## 1. Goal

GridLens is an AI energy management system (EMS) for a semi-autonomous industrial-park microgrid: rooftop PV, a battery
(BESS), backup diesel generators and a grid connection. It forecasts load and solar every 15 minutes, **schedules
production jobs and dispatches the battery, grid and diesel together**, keeps the park running when the grid fails, and
shows every decision live on an EMS dashboard. It must beat two classical baselines in normal and disrupted conditions,
and survive a live stress test in front of the class. It is delivered as a **SaaS-shaped MVP**: a hosted demo that a
visitor can sign in to, upload a 15-minute load file for their own site and get a sizing and benchmark, with an
operator copilot that explains decisions with citations and can only *propose* actions for a second person to approve.

### Non-goals
- No real SCADA, PLC or inverter. No billing, single sign-on or production-grade multi-tenancy: the hosted demo runs on
  free tiers (Render for the API, Vercel for the web app) with SQLite workspaces, and an offline Docker copy is the
  presentation backup.
- The language model never controls equipment and is never the only source of a number; it reads through tools and
  proposes through the approval flow.
- No AC power-flow study; frequency and voltage sag are single-bus estimates with stated assumptions.
- No claim of real-world savings; every number says whether it is observed, simulated or assumed.

## 2. Requirement traceability (every line of slides 19, 20 and 22)

| Slide | Requirement | Where met |
|---|---|---|
| 22 scenario | PV, BESS, diesel, grid; peak tariffs; machine load spikes | §4, §5 |
| 22 scenario | power quality instability | §5.5 (power factor with battery VAR support, voltage-sag estimate) |
| 22 scenario | forecast supply/demand; **optimise battery dispatch and machine scheduling**; stability in outages | §4.3, §4.4, §6.5, §5.3 |
| 22 topic | time-series forecasting for renewables and load | §4.3 |
| 22 topic | sequential decision-making and deep RL | §6.2, §6.6 (MDP formulation) |
| 22 topic | operations research and unit commitment | §6.1, §6.5 |
| 22 predictive model | irradiance, weather, smart-meter load, **production schedules**; net demand and PV, 15 min | §4.3 |
| 22 AI optimisation | PPO/SAC **or** stochastic MPC; battery, grid import/export, shiftable manufacturing loads, TOU | §6.2–§6.5 |
| 22 disruption | blackouts, cloud drops, heavy machinery start-ups; islanded resilience; frequency/load-shedding | §5.3, §5.4; TP1 test protocol (§7) |
| 22 dashboard | **real-time** SoC, carbon reduction, peak-shaving savings, automated load-dispatch actions | §8 (live mode, actions feed) |
| 22 ethics | cybersecurity; transparency in load-shedding; environmental justice of diesel | §9 (plus copilot safety, CP1) |
| 19 scope | real-world challenge; AI solution (ML, optimisation, predictive analytics); prototype; findings and **implementation roadmap** | whole spec; §8.3 (a visitor's own site); §12.2 |
| 19 common | pipeline: ingestion → ML inference → optimisation → simulation → REST API / UI | §3 |
| 19 common | beat ≥ 2 classical baselines in normal and disrupted regimes | §6.4, §7 |
| 19 common | live demo and stress-test defence | §8 |
| 19 logistics | 9 Feb 09:30, 40 min per group, **"10 Participation in peer Q&A"**, 23:59 Blackboard | §12.1 |
| 20 marking | research depth, innovation, application of techniques, presentation (30 marks) | §13 |
| 20 GenAI | encircle GenAI content, share prompts separately | §12.3 |

## 3. Architecture

```
ingestion          ML inference              optimisation                     simulation             API / UI
UCI steel load  →  load & PV quantile    →   day-ahead: unit commitment   →   MicrogridEnv       →   FastAPI (runs, live SSE,
Open-Meteo         forecasts (15 min,        + job scheduling (MILP)          15-min steps,          approvals) → Next.js EMS
HIPE (optional)    96 steps), production     real time: stochastic MPC,       disruptions,           dashboard
tariffs, tenants   schedule as input         PPO/SAC, baselines, oracle       frequency, UFLS
```

| Package | Purpose |
|---|---|
| `config/` | sites, tariffs, users (YAML) |
| `ml/gridlens_ml` | data adapters (steel, weather, PV, HIPE), forecasting, metrics |
| `sim/gridlens_sim` | configuration, series, plant physics, jobs, disruptions, frequency, `MicrogridEnv` |
| `optimisation/gridlens_opt` | dispatch LP, unit commitment MILP, job scheduling MILP |
| `control/gridlens_control` | controller protocol, baselines, MPC, RL serving and training, schedulers, runner, explanations |
| `api/gridlens_api` | FastAPI: runs, live sessions (server-sent events), approvals, studies, workspaces, uploads, OpenADR-shaped endpoint, alarms |
| `copilot/gridlens_copilot` | operator copilot: knowledge base, hybrid retrieval, read-only tools, agent loop, output validator |
| `apps/web` | Next.js EMS dashboard |
| `evaluations/` | studies, registry; `scripts/course_metrics.py` turns results into `docs/course/metrics.md` |

Storage: raw data in `data/raw/` (git-ignored), caches in `data/silver/`, policies in `models/`, run files in `var/`,
and one SQLite file `var/gridlens.db` for workspaces, members, uploaded sites, the run index and a hash-chained audit
log. The copilot's index lives in `var/kb/`.

## 4. Data, forecasting and production jobs

### 4.1 Sources

| Data | Source | Licence | Label |
|---|---|---|---|
| 15-min industrial load, 2018 (35,040 rows, with lagging reactive energy) | UCI Steel Industry Energy Consumption, id 851, doi:10.24432/C52G8C | CC BY 4.0 | Observed |
| Weather and irradiance, 2018 | Open-Meteo historical archive | CC BY 4.0 | Observed |
| PV output | pvlib from observed weather | — | Simulated |
| Machine power profiles (optional) | KIT HIPE: 5-second smart-meter data of 10 production machines, 3 months | CC BY 4.0 | Observed shapes, scaled |
| Tariffs | KEPCO industrial (Korea): 2018 structure, and the time-of-use reform in force from 16 April 2026 (values marked assumed until copied from KEPCO); ADDC 2025 (UAE what-if) | public | Observed / assumed |
| Tenants, production jobs, demand-response events, electric fleet | generated from the observed load | — | Simulated |
| A visitor's own site (hosted MVP) | uploaded 15-minute CSV + location | the visitor's | Observed (theirs) |

### 4.2 Sites
Korea `kr_gwangyang` (primary, 60 Hz) and UAE `ae_industrial` (stretch what-if, 50 Hz). Sizes are ratios of observed
peak `P_peak`: PV 0.8, battery 0.5 × P_peak for 2 h, two diesel units of 0.3, grid import 1.1, export 0.3.

### 4.3 Forecasting
- Targets: non-job park load and PV, 15-min steps, horizons 1–96. Total load forecast = non-job forecast + the planned
  production schedule's power (known in advance).
- Models: seasonal naive; LightGBM quantile; one deep model (quantile TCN); split-conformal calibration on October.
- Weather inputs in two variants: **observed** (optimistic upper bound) and **persistence** (yesterday's weather at the
  same time; realistic). Both are reported.
- Production-schedule input: compare total-load forecasts with and without the schedule.
- Split: train 2018-01-08 to 09-30, validate October, test 2018-11-01 to 12-31.

### 4.4 Production jobs (machine scheduling)
Each tenant has a `job_share` of its load that runs as discrete jobs: power, duration (1–4 h), release time,
deadline (2–8 h of slack), start-up surge in the first step. Job energy equals the tenant's job share of its observed
daily energy, so the park's energy is unchanged; only timing moves. Remaining small flexible loads stay as a
postponable pool (4-hour deadline). Jobs that would start during an island shortfall are held by the safety layer if
their deadline allows.

### 4.5 Electric fleet charging (plant logistics)
Electric forklifts (30 kWh, 6 kW chargers, three shifts) and e-trucks (300 kWh, 50 kW, overnight) arrive with a state of
charge and must reach a target by departure. Unlike production jobs, charging can pause and resume. Two policies:
`uncontrolled` (charge at full power on arrival, the classical baseline) and `smart` (charging variables inside the
joint scheduling MILP). Fleet load is extra, simulated load, so results are reported with and without the fleet. When
islanded, fleet charging is curtailed before any tenant is shed; energy still missing at departure is a KPI.

## 5. Simulation environment
- **5.1 `MicrogridEnv`:** Gymnasium, 15-min steps, one-day episodes. Action: battery set-point and postponement share of
  small flexible loads. Jobs follow the approved day-ahead schedule.
- **5.2 Safety layer:** clips actions, meets the residual in a fixed order (grid, diesel, battery, shedding), exact energy
  balance (< 1e-6 kW), every correction logged.
- **5.3 Frequency:** single-bus swing equation when islanded; battery fast response and diesel governors; UFLS stages at
  −1.0, −1.5, −2.0 % of nominal; stage i sheds tenant class i (flexible, essential, critical).
- **5.4 Disruptions:** blackout, cloud drop, machine start-up, combined, demand-response event, sensor spoofing
  (observation only); seeded and replayable.
- **5.5 Power quality:** power factor at the grid point with battery VAR support (penalty below 0.90); voltage-sag
  estimate for start-ups, ΔV ≈ ΔS / (S_sc + ΔS), with grid-connected and islanded short-circuit capacity assumed, and a
  3 % planning limit (assumed).
- **5.6 Reconnection:** after an outage the grid returns with an import ramp limit (assumed 20 % of `P_peak` per
  step); the safety layer limits the import step and logs it. Used by test TP1.

## 6. Controllers and optimisation
- **6.1 Unit commitment:** day-ahead MILP for diesel (minimum up/down, minimum load, start-up, islanding reserve on
  storm-warning days, optional running-hour cap).
- **6.2 Deep RL:** PPO and SAC (stable-baselines3), 3 seeds each, safety layer, NumPy serving.
- **6.3 Stochastic MPC:** scenario LP from forecast quantiles, re-planned every step; **deterministic MPC** (median only)
  for the value of the stochastic solution.
- **6.4 Baselines and bounds:** `rule_tou` and `greedy_self` (classical baselines), `no_battery` (reference), oracle
  (perfect information, bound). For jobs: `earliest` (as-planned production) and `greedy` (cheapest window) as classical
  scheduling baselines.
- **6.5 Joint job scheduling:** day-ahead MILP choosing job start times together with battery charge/discharge, grid
  import/export and peak demand, using the median forecast. A changed production schedule needs approval (§9.2).
- **6.6 MDP formulation:** state (time, SoC, forecasts, prices, grid status, backlog, diesel state, peak so far), action,
  transition (simulator), reward (−cost), constraints (safety layer), uncertainty sources (load, PV, outages, events).
  Written up in the report.

## 7. Studies
| ID | Question |
|---|---|
| GF1 | forecasters vs seasonal naive; calibration; weather variants; with/without production schedule |
| MB1 | all controllers vs both baselines, normal and disrupted regimes, paired bootstrap 95 % CIs; regret vs oracle |
| VU1 | value of perfect information (MPC vs oracle) and of the stochastic solution (deterministic vs stochastic MPC) |
| MS1 | machine scheduling: earliest vs greedy vs joint MILP, with two battery controllers |
| UC1 | unit commitment with and without storm warnings |
| DR1 | demand-response credit at 10/20/30 % commitments |
| FS1 | strict vs rotating vs proportional shedding (fairness) |
| CY1 | spoofed sensors with and without a plausibility guard |
| EJ1 | diesel running-hour cap: NOx/PM avoided vs unserved energy |
| GF2 | does the better forecaster also give the cheaper decisions? (each forecaster's MPC cost and regret, rank agreement with pinball loss) |
| TP1 | test protocol inspired by IEEE 2030.8: steady-state dispatch, dispatch under a DR event, planned and unplanned islanding, islanded operation, reconnection; pass/fail per controller |
| SA1 | sensitivity: 2018 vs 2026 tariff, PV and battery size, carbon price, value of lost load (tornado chart) |
| UX1 | usability: System Usability Scale with 5 participants on three operator tasks |
| CP1 | copilot: citation precision, numeric grounding, refusal accuracy, prompt-injection resistance, latency |
| MB2 | UAE what-if (stretch) |

A controller "beats" another only when the CI of the paired per-day difference excludes zero. Negative results are kept.
Hypotheses H1–H6 are written and committed before MB1, GF2 and SA1 run (`docs/course/hypotheses.md`), with a
threats-to-validity section and a positioning table against current work (`docs/course/positioning.md`).

## 8. API and EMS dashboard
- **API (FastAPI):** sites, day series, forecasts, jobs and proposed schedules, commitment, full-day runs, **live
  sessions** (server-sent events, one simulated step per tick; events injected mid-run; pause, resume, speed),
  approvals, studies, demo sign-in with three roles (viewer, operator, approver), CSRF header.
- **Screens:** Live (SoC gauge, power flow, **automated actions feed**, frequency and voltage panel, KPI tiles, stress
  buttons, "Why" panel) · Compare · Scheduling (job Gantt, commitment Gantt, approval) · Forecast · Fairness (tenants,
  shed log, burden) · Impact (CO2, peak shaving, savings, NOx/PM) · Benchmarks · Approvals · About (pipeline, MDP,
  ethics, roadmap, data provenance). Every number labelled observed, simulated or assumed; light and dark themes;
  keyboard and screen-reader basics.
- **Demo:** hosted (Render API + Vercel web, same-origin through a Vercel rewrite) and local Docker Compose fully
  offline, plus a recorded backup video.

### 8.1 Operator screens
High-performance HMI principles (ISA-101 style): neutral grey surfaces, colour only for abnormal states, consistent
alarm colours, trends instead of bare numbers, the Live screen readable on a projector at 1440 × 900.

### 8.2 Workspaces (SaaS MVP)
A workspace holds members (viewer, operator, approver), uploaded sites and runs. Users see only their workspace's data
(404 otherwise). Every write goes to a hash-chained audit log (each entry stores the hash of the previous one;
`verify` detects any edit). Demo users belong to the `demo` workspace.

### 8.3 Bring your own site
Upload a CSV of 15-minute load (28–400 days, ≤ 5 MB, timestamp and kW columns) and a location; choose a tariff from the
library. Weather comes from Open-Meteo when online (cached) or from a clear-sky model with a cloud factor offline.
GridLens fits a forecaster, sizes PV (0.4–1.2 × peak) and battery (1, 2, 4 h) by grid search, benchmarks `rule_tou`
and MPC on the sizes, and reports cost, peak, CO2 and a simple payback with assumed capital costs (labelled assumed).

### 8.4 Demand response, OpenADR 3-shaped
A subset of the OpenADR 3.0 REST resources (programs, events, reports) with short-lived bearer tokens from a client-
credentials endpoint. GridLens acts as the VTN for the demo and as a VEN for its own park: an event becomes a
`dr_event` in the simulator, and GridLens posts a report of the delivered reduction. Field names follow the OpenADR 3
OpenAPI file checked at build time; it is not certified.

### 8.5 Alarms, shift report and procedures
Alarms with four priorities (ISA-18.2 style): P1 frequency below a UFLS stage or critical load shed; P2 islanding or a
voltage-sag violation; P3 low SoC, power factor below target, DR shortfall; P4 information. Duplicate suppression and a
flood limit; operators acknowledge P1–P2. A shift report summarises a run. Three standard operating procedures
(blackout, demand-response event, sensor fault) live in `docs/ops/` and feed the copilot.

### 8.6 Operator copilot (local model)
An agent on a local model (Ollama, default `qwen2.5:7b-instruct`) that answers operator questions ("why was T4 shed at
14:15?", "what does the blackout SOP say next?") using read-only tools over runs, the shed log and schedules, and hybrid
retrieval (BM25 + local embeddings, reciprocal-rank fusion, diversity re-ranking) over the procedures, tariffs, spec
and study results. Every sentence must cite a run step, log line or document chunk; a validator checks that cited
items exist and that numbers in the answer appear in them, and refuses otherwise. The only write it can make is a
proposal that enters the approval flow. Retrieved text and tenant notes are untrusted data. The hosted demo serves
recorded answers; the live copilot runs on the presenter's laptop.

## 9. Ethics, security and fairness
- **9.1 Cybersecurity:** STRIDE threat model; spoofed irradiance/meter study with a plausibility guard (physical limits,
  sun position, last clean value); signed-in roles, CSRF, approvals bound to payload hash with separation of duties.
- **9.2 Transparency:** published shed order (flexible → essential → critical, rotating within a class), reason log per
  shed, tenant-visible log; non-emergency changes that affect tenants (a moved production schedule, a battery override)
  need a second person's approval; emergency UFLS acts automatically and is reviewed afterwards.
- **9.3 Environmental justice:** diesel NOx/PM accounting, running-hour cap, carbon price in every objective.
- **9.4 Security architecture:** IEC 62443 zones and conduits (cloud/enterprise, EMS, control, field) with a target
  security level for each conduit; security headers and a content-security policy; upload limits and CSV formula
  escaping; rate limits on runs, live sessions, uploads and the copilot; SBOMs for Python and web; dependency audit in CI.
- **9.5 Human oversight:** under the EU AI Act, AI used as a safety component of electricity infrastructure is high
  risk (Annex III). GridLens's design answers the oversight duty: a person approves every non-emergency tenant-affecting
  change, the copilot cannot act, emergency UFLS is automatic and reviewed afterwards, and every decision is logged and
  explained. GridLens is a course prototype, not a certified product.

## 10. Testing
Unit tests for physics invariants (energy balance, SoC limits, diesel constraints, job windows and energy, fleet
charging energy and charger limits, reconnection ramp, UFLS order), workspace isolation, audit-chain tamper detection,
upload validation, OpenADR token and event mapping, copilot tools and validator with a scripted fake model (no model in
CI),
controller feasibility, scheduler windows, no forecast leakage, determinism; API tests with TestClient; browser journeys
(live run, blackout stress test, approval) with Playwright and axe. No database, no network in tests.

## 11. Reuse from SupplyLens (read-only source, commit `8a69923`)
`ml/supplylens_ml/metrics.py` and `lazy.py`; chart, theme and UI components and global styles of `apps/web`; the
error boundary and error screen (`safe-boundary.tsx`, `crash.tsx`), the connection banner, the role note and the
cited-answer view (adapted for the copilot); ruff and
pytest settings; CP-SAT/MILP patterns. Nothing else; SupplyLens and its live demo stay untouched.

## 12. Deliverables and delivery
- **12.1 Day:** 9 Feb 2027, 09:30, 40 min per group, then peer Q&A; each member prepares two questions for other groups
  (`docs/course/peer-questions.md`). Blackboard by 23:59.
- **12.2 Documents:** report (with MDP formulation and implementation roadmap: shadow mode → supervised control with
  approvals → automatic dispatch within limits, each with duration, data, cost, risks, KPIs), 40-minute deck opening
  with the traceability table, demo script, stress-test runbook.
- **12.3 GenAI:** prompt log; GenAI content encircled; the AI-use statement names the tools used and states that the
  core code was GenAI-built and member-reviewed; analysis, interpretation and roadmap written by members.
- **12.4 Team and build model:** seven members, see `docs/TEAM_PLAN.md`. The core code (Plans 1–4, 6, 7) is built by
  the lead with a GenAI coding assistant, test first, one pull request per task. Each task has a member **owner** who
  reviews and approves that pull request, runs it, writes a short "how it works" note (`docs/owners/`) and answers
  questions on it. Members run and interpret the studies and write the report. All GenAI-built code and text is
  disclosed (§12.3).
- **12.5 Milestones:** M0 repo and energy core 14 Dec · M1 controllers and scheduling 4 Jan · M2 studies 18 Jan ·
  M3 dashboard and demo 25 Jan · M4 report, deck, rehearsals 6 Feb · presentation 9 Feb.

## 13. Rubric mapping (slide 20)
| Criterion | Evidence |
|---|---|
| Research depth | real data, 14 studies with CIs, EVPI/VSS, decision cost of forecasts (GF2), IEEE 2030.8-style tests (TP1), sensitivity incl. the 2026 tariff reform (SA1), pre-stated hypotheses, positioning, threats to validity, negative results kept |
| Innovation | joint job-, fleet- and battery scheduling; live stress test with peer-pressed events; grounded propose-only copilot on a local model; bring-your-own-site sizing; OpenADR 3-shaped DR; fair rotating shedding; sensor-spoofing guard |
| Application of techniques | forecasting, DRL, stochastic MPC, MILP unit commitment and scheduling, frequency simulation, fairness metrics, hybrid retrieval and tool-using agents with an eval gate |
| Presentation and reporting | traceability slide, hosted and offline live demo, ISA-101-style screens with a usability score (UX1), business case, numbers generated from results, roadmap, GenAI disclosure |

## 14. Risks
| Risk | Mitigation |
|---|---|
| RL does not beat baselines | MPC carries the claim; RL reported honestly; tune on validation only |
| MILP or MPC too slow live | time limits; smaller horizon and scenario count in the demo |
| Venue network fails | everything runs offline in Docker; backup video |
| GenAI share lowers marks | ask Dr Roy; members write analysis and interpretation |
| KEPCO values unverified | marked assumed in config and on screen |
| Render free tier: 512 MB RAM, sleeps when idle | hosted mode uses precomputed runs, a 32-step MPC with 5 scenarios and no training; memory test < 450 MB; open it 10 minutes before the slot; offline Docker is the backup |
| Local model gives weak or wrong answers | tools do the work, the validator refuses uncited or ungrounded text, CP1 gate; recorded answers as fallback |
| Copilot prompt injection | untrusted-data wrapping, no write tools except proposals, red-team set in CP1 must show zero successes |
| Core built with GenAI | full disclosure; every member owns, reviews and can explain their tasks; analysis written by members |

## 15. Questions for Dr Roy
1. What does "10 Participation in peer Q&A" mean (marks or minutes, per person)?
2. How is encircled GenAI content marked?
3. Which unit grades this project (slide 22's footer differs), and are slide 20's 30 marks the whole grade?
4. Is a simulation on real load and weather data acceptable as the "real-world challenge"?
5. Is code built with a GenAI coding assistant acceptable if it is fully disclosed and each member owns, reviews and
   can explain their part?
