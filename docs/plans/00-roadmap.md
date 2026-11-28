# GridLens implementation roadmap (v3, 28 November 2026)

**Spec:** `docs/spec/gridlens-design.md` (v3) · **Team:** `docs/TEAM_PLAN.md` · **Why v3:** `docs/SCORECARD_2026-11-28.md`
· **Why v2:** `docs/GAP_REVIEW_2026-11-28.md` · **Deadline:** 9 February 2027, 09:30 presentation; Blackboard by 23:59.

GridLens is built in its own lean repository. SupplyLens is untouched; a few of its files are copied read-only. Seven
plans, each leaving the repository working and tested. Nothing has been executed yet.

**Build model (v3).** The core code is built by the lead with a GenAI coding assistant, one task per pull request, test
first. Every task has a member owner who reviews and approves that pull request (within 48 hours), runs it, writes a
150-word note in `docs/owners/` and defends it in Q&A. Members run and interpret the studies and write the report.
All of this is disclosed (spec §12.3).

| # | Plan | Milestone | Owners |
|---|---|---|---|
| 1 | [Repository setup](01-repository-setup.md): project, tooling, CI, study registry, documents | 3 Dec | Krishna |
| 2 | [Energy core](02-energy-core.md): tariffs (2018 and **2026**) and sites, UCI steel + Open-Meteo + pvlib, tenants, safety-layer dispatch, disruptions, frequency/UFLS, `MicrogridEnv`, baselines, GF1 | 14 Dec | Atharva, Yash, Advait, Gagandeep |
| 3 | [Controllers and scheduling](03-controllers-and-scheduling.md): demand response, power factor, ageing, LP, stochastic and deterministic MPC, oracle, unit commitment, forecasts, PPO/SAC, explanations, production jobs and schedulers, actions feed, comparison, **fleet charging, reconnection ramp** | 4 Jan | Yash, Advait, Atharva, Harsh |
| 4 | [API and dashboard](04-api-and-dashboard.md): API, live mode with stress-test events, demo sign-in, approvals, EMS screens, browser tests, offline Docker, **operator-screen polish and usability study UX1, landing page, pitch video, backup recording** | 25 Jan | Krishna, Harsh, Gagandeep |
| 5 | [Studies, ethics, course pack](05-studies-ethics-course.md): GF1, **GF2**, MB1, VU1, MS1, UC1, DR1, FS1, CY1, EJ1, **TP1, SA1**; positioning, hypotheses, threats to validity, oversight, business case; report, deck, demo, runbook, roadmap, peer questions, GenAI disclosure (MB2 stretch) | 18 Jan (studies), 6 Feb (pack) | Gagandeep, Advait, Atharva, Yash, Harsh, Karan (deck and report only) |
| 6 | [SaaS-shaped MVP](06-saas-mvp.md): workspaces and audit chain, bring-your-own-site sizing, OpenADR 3-shaped DR, alarms and procedures, hosting on Render + Vercel, security hardening | 25 Jan | Krishna, Atharva, Advait, Yash |
| 7 | [Operator copilot](07-operator-copilot.md): knowledge base and hybrid retrieval, read-only tools, agent loop and validator on a local model, panel, study CP1 | 25 Jan | Harsh, Krishna, Gagandeep |

## What changed from v2 (same day)

| Change | Reason (scorecard) |
|---|---|
| Core code built by the lead with a GenAI assistant; members own, review, run studies and write | delivery risk of 60+ tasks over the holidays; full disclosure keeps it within slide 20 |
| Plan 6: workspaces, bring-your-own-site, OpenADR 3-shaped DR, alarms, hosting, IEC 62443 zones, SBOM | "real MVP / SaaS" seat 3/10; realism and security |
| Plan 7: grounded propose-only copilot on a local model, eval gate CP1 | agentic AI and RAG seats 2/10 and 1/10; innovation |
| GF2, TP1, SA1, 2026 tariff, hypotheses, positioning, threats to validity | research depth 6.5/7.5 |
| ISA-101 screens, alarms, UX1 usability study, landing page, pitch video, business case | UI/UX, CMO and presentation seats |
| Fleet charging, reconnection ramp | logistics seat; IEEE 2030.8-style transition tests |
| Karan: report and deck only; UX work to Harsh (screens, UX1) and Gagandeep (copy, video) | owner decision |
| HIPE download deferred (only if ahead on 12 Jan) | funds the additions |

## Before executing

- Ask Dr Roy the four questions in spec §15 this week, plus: is GenAI-built code with full disclosure acceptable?
- macOS: run `chflags nohidden .venv/lib/python3.12/site-packages/*.pth` after every `uv sync` (Plan 1).
- Downloads (UCI, Open-Meteo, the OpenADR 3 YAML, Ollama models ~5 GB, optional HIPE ~1.4 GB) and multi-hour runs (RL
  training, MB1, VU1, MS1, SA1, CP1): announce first and run in the background.
- Accounts the lead creates: Render and Vercel (free tiers), linked to the GitHub repository.
- Nobody pushes to `main`: every change is a pull request approved by another member.
