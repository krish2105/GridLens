# GridLens: gap review against Dr Roy's slides

Date: 28 November 2026. Compared: slides 19, 20 and 22 (photos of 17 November) with the GridLens design spec and
Plans 0–5 on GitHub `main`. Nothing has been built yet, so this checks the *plans*, not results.

## 1. Every slide requirement, traced

Legend: ✅ covered · 🟡 partly covered · ❌ missing

### Slide 22 — Group 2 brief

| Slide says | Plans today | Status |
|---|---|---|
| Rooftop PV, BESS, backup diesel, grid | all four modelled | ✅ |
| Peak-demand tariffs | time-of-use plus monthly demand charge | ✅ |
| Sudden machine load spikes | `machine_start` disruption | ✅ |
| **Power quality instability** | power factor and battery VAR support only | 🟡 nothing on voltage sag or inrush |
| Forecast supply and demand | load, PV and net demand, 15-minute steps, 24 h ahead | ✅ |
| **Optimise battery dispatch *and machine scheduling*** | machines are an aggregate "flexible energy" pool that can be postponed up to 4 h | 🟡 no real jobs, durations or machine power profiles |
| Maintain grid stability during outages | islanding, frequency model, under-frequency load-shedding | ✅ |
| Topic: time-series forecasting of renewables and load | seasonal naive, LightGBM, TCN, LSTM, conformal intervals | ✅ |
| Topic: sequential decision-making and deep RL | PPO and SAC | 🟡 no formal MDP written down (states, actions, transitions, reward, uncertainty) |
| Topic: operations research and unit commitment | MILP unit commitment, LP-based MPC | ✅ |
| Predictive model inputs: irradiance, weather, smart-meter load, **production schedules** | calendar features stand in for production schedules; observed weather used as a perfect forecast | 🟡 two weaknesses graders can spot |
| Net demand and renewables over 15-minute intervals | yes | ✅ |
| DRL (PPO or SAC) **or** stochastic MPC | both, plus an oracle | ✅ |
| Battery, grid import/export, **shiftable manufacturing loads**, TOU | yes, but loads are the aggregate pool above | 🟡 |
| Disruptions: blackout, cloud drop, heavy machinery start-up | all three plus combined | ✅ |
| Islanded resilience, frequency / load-shedding stability | frequency nadir, rate of change, UFLS stages | ✅ |
| Dashboard: **real-time** SoC | the day is precomputed and the browser animates it | 🟡 call it replay, or add a live mode |
| Dashboard: carbon footprint reduction, peak-shaving savings | CO2 avoided and peak shaved vs no battery | ✅ |
| Dashboard: automated load-dispatch actions | explanation panel plus shed log | 🟡 needs one visible "actions feed" |
| Ethics: cybersecurity | spoofing study CY1, STRIDE threat model, signed commands | ✅ |
| Ethics: transparency in load-shedding (which tenants lose power first) | published shed order, rotation, reasons log, fairness study FS1 | ✅ |
| Ethics: environmental justice of diesel | NOx/PM accounting, running-hour cap study EJ1 | ✅ |

### Slide 19 — rules common to all groups

| Slide says | Plans today | Status |
|---|---|---|
| Real-world challenge; AI solution with ML, optimisation, predictive analytics | yes | ✅ |
| Conceptual workflow or prototype; "students must demonstrate a prototype" | full prototype | ✅ |
| Present findings **and implementation roadmap** | one report section | 🟡 deserves its own slide with phases, cost, risks, KPIs |
| Pipeline: data ingestion → ML inference → optimisation solver → simulation → REST API / UI | yes | ✅ show this exact chain as one architecture slide |
| Beat **at least two classical baselines** in **normal and disrupted** regimes | rule-based TOU, greedy self-consumption, no battery; six regimes | ✅ |
| Live demo and stress-test defence | peer-pressed blackout and other events | ✅ |
| 9 Feb 09:30, 40 minutes per group | 40-minute deck plan | ✅ |
| **"10 Participation in peer Q&A"** | we only prepare to *answer* questions | ❌ if this is 10 marks or 10 minutes for asking *other* groups questions, nothing prepares for it |
| Blackboard submission by 23:59 | checklist | ✅ |

### Slide 20 — marking (30 marks)

| Criterion | What earns "Excellent (85–100%)" | Plans today |
|---|---|---|
| Research depth | extensive research, comprehensive insights | strong (8 studies, statistics, negative results); missing the decision-under-uncertainty measures in §2.3 |
| Innovation | highly innovative approach | strong (stress-test forks, fair rotating shedding, sensor-spoofing guard, DR, explanations) |
| Application of techniques | masterful application of AI in operations | strong; machine scheduling is the visible hole |
| Presentation and reporting | exceptionally clear, detailed, well structured | planned; needs the trace table above as an opening slide |
| GenAI rule | encircle GenAI content and share prompts separately | planned, but see §5: almost all code would be GenAI, which may hurt "own work" |

## 2. Missing — add these

Ordered by marks at risk.

1. **Real machine scheduling.** The brief says "optimise battery dispatch and machine scheduling". Add discrete jobs
   (energy, duration, power profile, release time, deadline, precedence) per tenant and schedule them with the battery in
   one MILP or CP-SAT model. Keep the aggregate pool only for small loads. The old SupplyLens job-shop study (JS1, CP-SAT)
   can be reused. Real machine-level data exists: the KIT **HIPE** dataset has 5-second smart-meter readings for 10
   production machines over three months (CC BY 4.0) and can supply realistic job power profiles and start-up spikes.
2. **Production schedule as a forecasting input.** The brief lists it explicitly. Feed the planned job schedule (from
   item 1) into the load forecaster and show the accuracy gain with and without it.
3. **Decision-under-uncertainty measures.** The Group 2 slide comes from a deck on *Reasoning and Decision Making under
   Uncertainty*. Report:
   - **EVPI** — cost of MPC minus cost of the perfect-information oracle (the oracle is already planned).
   - **VSS** — deterministic MPC on the median forecast vs stochastic MPC. Needs one extra controller (scenarios = 1 on
     q50). Published results disagree on whether VSS is large for battery microgrids, so either answer is a finding.
   - A written **MDP formulation**: state, action, transition, reward, constraints, sources of uncertainty.
   - Optional, for innovation: a risk-averse (CVaR) MPC variant.
4. **Honest weather forecasts.** Using observed weather as the "forecast" overstates accuracy. Add at least one
   realistic variant (persistence, or observed plus calibrated noise) and report both. Open-Meteo has a historical
   *forecast* archive, but it most likely does not reach back to 2018 — check its start date before relying on it.
5. **Peer Q&A preparation.** Ask Dr Roy what "10 Participation in peer Q&A" means. Either way, prepare two sharp
   questions per member for the other groups' topics (the other topic slides are in the same WhatsApp album).
6. **Implementation roadmap slide.** Pilot in shadow mode → supervised control with approvals → automatic dispatch
   within limits, each with duration, data needed, cost, risks and KPIs.
7. **"Real-time" wording.** Either add a live mode (simulate one step per second and stream it) or call the screen a
   replay everywhere. Graders read "real-time SoC" literally.
8. **One visible dispatch-actions feed.** A time-ordered list of automatic actions (charge, discharge, defer job X,
   start DG1, shed T4) next to the SoC gauge.
9. **Power quality beyond power factor (small).** Report a simple voltage-sag or inrush indicator for machine
   start-ups, or state clearly that power quality is measured only through power factor and frequency.

## 3. Remove or trim — cost without marks

Because GridLens now goes into a **new repository**, much of the plan is no longer needed.

| Cut | Why |
|---|---|
| **Plan 1 entirely** (rename and strip SupplyLens) | not needed in a new repository |
| **Plan 4 Tasks 1–2** (migration dropping supply-chain tables, deleting the supply-chain core) | same reason |
| Multi-tenant PostgreSQL with row-level security, Alembic migrations, Keycloak, outbox, idempotency keys | enterprise features with no marks in the rubric; a single-site SQLite or file store is enough for a prototype |
| Hosted Vercel/Neon deployment | the brief asks for a live classroom demo; a local Docker run plus a backup video is safer |
| UAE what-if site and study MB2 | stretch goal only, after everything else works |
| Both TCN and LSTM | keep one deep model; the comparison point is already made by LightGBM vs baseline |
| 5 RL seeds × 2 algorithms × warm start | 3 seeds each is enough; drop warm start unless training fails |
| Tenant bills, printable daily report, what-if sizing, 3D park | keep only if time allows; none is in the brief. Keep the 2D power-flow and SoC views |
| Signed plant commands and a sandbox plant adapter | keep human approval for non-emergency shedding (transparency), drop the plant-adapter plumbing |

Keep: demand response (it is in the title), power factor (power quality), the three ethics studies, the stress-test
forks, explanations and battery ageing (cheap, supports the cost argument).

## 4. Change — schedule and repository

- The plans' milestones started on 17–24 November and nothing has run, so the timeline needs re-basing: about
  10 weeks remain to 9 February 2027.
- Rewrite the plans for a lean new repository (reuse only the useful SupplyLens pieces: forecasting code, CP-SAT
  patterns, chart and UI components, test set-up).
- Re-cut `docs/TEAM_PLAN.md` around the new scope; the machine-scheduling owner is a natural fit for Member 5
  (optimisation).

## 5. Risks to marks

1. **GenAI share.** Slide 20 requires GenAI content to be encircled. If the AI writes nearly all code and text, most
   of the submission is encircled. Ask Dr Roy how this affects marks, and have members write the analysis,
   interpretation and roadmap in their own words.
2. **Which unit.** Slide 22's footer is *Reasoning and Decision Making under Uncertainty*; slides 19–20 are *AI in
   Operations*. Confirm which unit grades this, and whether the earlier three-member SupplyLens project is separate.
3. **"Prove the AI outperforms".** Slide 19 asks for proof. The plan reports results honestly, including losses. If RL
   does not win, the MPC result must carry the claim; tune RL on validation days only, never on the test days.
4. **Date clash.** Saved notes list other AI in Operations work due 2–9 February 2027, the same days.

## 6. Questions to ask Dr Roy

1. Does "10 Participation in peer Q&A" mean 10 marks or 10 minutes, and is it graded per person?
2. How is heavily GenAI-assisted work marked once it is encircled?
3. Which unit grades the Group 2 project, and are the 30 marks of slide 20 the whole grade?
4. Is a simulated microgrid on real load and weather data acceptable as the "real-world challenge"?

## Sources

- [KIT HIPE dataset](https://www.energystatusdata.kit.edu/hipe.php) and [Zenodo record](https://zenodo.org/records/14054902) — machine-level industrial smart-meter data
- [Bischof et al., e-Energy '18 (HIPE paper)](https://dbis.ipd.kit.edu/download/eenergy18eda-final3.pdf)
- [ORNL: impact of stochasticity in microgrid energy management](https://impact.ornl.gov/en/publications/investigating-the-impact-of-stochasticity-in-microgrid-energy-man/) — small value of stochastic programming with rolling horizons
- [Robust industrial energy scheduling with batteries and shiftable production (arXiv 2506.10824)](https://arxiv.org/pdf/2506.10824)
- [Activity and battery scheduling with load and solar forecasts (arXiv 2210.12990)](https://arxiv.org/pdf/2210.12990)
- [Time-of-use scheduling with machine states (arXiv 2601.06542)](https://arxiv.org/pdf/2601.06542)
- [Open-Meteo Historical Forecast API](https://open-meteo.com/en/docs/historical-forecast-api)
