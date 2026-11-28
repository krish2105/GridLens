# GridLens

**AI energy management for industrial-park microgrids.** 15-minute load and solar forecasts, joint machine-job, fleet
and battery scheduling, stochastic MPC and deep reinforcement learning (PPO, SAC), diesel unit commitment, islanded
resilience with frequency and load-shedding, OpenADR-shaped demand response, a live EMS dashboard and a grounded
operator copilot on a local model — as a SaaS-shaped MVP you can try with your own site's load data.

Group 2 final project (Dr Sandip Kumar Roy), S P Jain, Dubai: Krishna Mathur, Atharva Soundankar, Yash Petkar,
Harsh Verma, Advait Dalvi, Karan and Gagandeep.

Status: the build is at [Plan 1](docs/plans/01-repository-setup.md), repository setup; the features above are the
design. See [`PROJECT_STATUS.md`](PROJECT_STATUS.md).

- Design: [`docs/spec/gridlens-design.md`](docs/spec/gridlens-design.md)
- Roadmap and plans: [`docs/plans/`](docs/plans/00-roadmap.md)
- Who does what: [`docs/TEAM_PLAN.md`](docs/TEAM_PLAN.md) and the GitHub issues (label `owner:<name>`)
- Contributions: [`CONTRIBUTIONS.md`](CONTRIBUTIONS.md)

`main` is protected: every change arrives through a pull request approved by another member.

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
