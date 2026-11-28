# GridLens implementation roadmap (v2, 28 November 2026)

**Spec:** `docs/spec/gridlens-design.md` · **Team:** `docs/TEAM_PLAN.md` · **Why v2:** `docs/GAP_REVIEW_2026-11-28.md`
· **Deadline:** 9 February 2027, 09:30 presentation; Blackboard by 23:59.

GridLens is built in its own lean repository. SupplyLens is untouched; a few of its files are copied read-only. Five
plans, each leaving the repository working and tested. Nothing has been executed yet.

| # | Plan | Milestone | Owners |
|---|---|---|---|
| 1 | [Repository setup](01-repository-setup.md): project, tooling, CI, study registry, documents | 3 Dec | Krishna |
| 2 | [Energy core](02-energy-core.md): tariffs and sites, UCI steel + Open-Meteo + pvlib, tenants, safety-layer dispatch, disruptions, frequency/UFLS, `MicrogridEnv`, baselines, GF1 | 14 Dec | Atharva, Yash, Advait, Gagandeep |
| 3 | [Controllers and scheduling](03-controllers-and-scheduling.md): demand response, power factor, ageing, LP, stochastic and deterministic MPC, oracle, unit commitment, cached and persistence-weather forecasts, PPO/SAC, explanations, **production jobs and job schedulers**, actions feed, comparison | 4 Jan | Yash, Advait, Atharva, Harsh |
| 4 | [API and dashboard](04-api-and-dashboard.md): API, **live mode** with stress-test events, demo sign-in, approvals, EMS screens, browser tests, backup recording, offline Docker | 25 Jan | Krishna, Harsh, Karan (UI polish) |
| 5 | [Studies, ethics, course pack](05-studies-ethics-course.md): GF1, MB1, VU1, MS1, UC1, DR1, FS1, CY1, EJ1 (MB2 stretch); report, deck, demo, runbook, roadmap, peer questions, GenAI disclosure | 18 Jan (studies), 6 Feb (pack) | Gagandeep, Advait, Atharva, Yash, Harsh |

## What changed from v1 (17 November)

| Change | Reason (gap review) |
|---|---|
| New repository instead of converting SupplyLens; old Plan 1 (rename/strip) and the database migration tasks dropped | owner decision of 28 Nov; enterprise platform earns no marks |
| Production jobs, earliest/greedy/MILP job schedulers, approval of moved schedules (Plan 3 T11–T12, study MS1) | brief: "optimise battery dispatch **and machine scheduling**" |
| Production schedule as a forecast input; persistence-weather forecasts (Plan 3 T13, GF1) | brief lists production schedules; observed weather as "forecast" overstates accuracy |
| Deterministic MPC, EVPI and VSS, written MDP (Plan 3 T13, study VU1) | decision under uncertainty; research depth |
| Live mode streaming one step at a time, actions feed (Plan 3 T14, Plan 4) | brief: "real-time SoC" and "automated load-dispatch actions" |
| Voltage-sag estimate (Plan 3 T11) | brief: "power quality instability" |
| Peer questions, traceability slide, roadmap document, questions for Dr Roy (Plan 5 T9) | slide 19: peer Q&A and implementation roadmap |
| Cut: hosting, multi-tenant database, single sign-on, plant adapter, tenant bills, daily report, what-if, 3D park, LSTM; RL seeds 5 → 3; UAE study MB2 → stretch | time without marks |

## Before executing

- Ask Dr Roy the four questions in spec §15 this week.
- macOS: run `chflags nohidden .venv/lib/python3.12/site-packages/*.pth` after every `uv sync` (Plan 1).
- Downloads (UCI, Open-Meteo, optional HIPE ~1.4 GB) and multi-hour runs (RL training, MB1, VU1, MS1): announce first
  and run in the background.
- Nobody pushes to `main`: every change is a pull request approved by another member.
