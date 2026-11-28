# GridLens — Group 2 team plan (7 members, v2)

Project: *Intelligent Microgrid Energy Dispatch & Demand Response for Smart Industrial Parks* (Dr Sandip Kumar Roy).
Presentation **9 February 2027, 09:30** (40 minutes + peer Q&A); Blackboard by **23:59** the same day.
Design: [`docs/spec/gridlens-design.md`](spec/gridlens-design.md) · Plans: [`docs/plans/`](plans/) · Why v2:
[`docs/GAP_REVIEW_2026-11-28.md`](GAP_REVIEW_2026-11-28.md).

A proposal by Krishna. Each member confirms or swaps their row at the first meeting; the agreed version goes into
`CONTRIBUTIONS.md` with the date. Members 4–7: replace "Member N" with your name.

## Who does what

| # | Member | Role | Plan tasks | Report sections | Deck |
|---|---|---|---|---|---|
| 1 | **Krishna Mathur** | Lead · repository, API, integration | Plan 1 (all); Plan 4 Tasks 1–4 and 8 (API, live mode, sign-in, approvals, Docker, CI); reviews and merges every pull request | 1, 10, 11 (co) | Title, traceability slide; drives the live demo |
| 2 | **Atharva Soundankar** | Data and forecasting | Plan 2 Tasks 1–3, 11, 12; Plan 3 Tasks 7, 13; Plan 5 Task 3 (GF1: TCN, conformal, weather and schedule variants) | 3 (forecasting), 4, 5 | Data; forecasting and calibration |
| 3 | **Yash Petkar** | Simulator, jobs and fairness | Plan 2 Tasks 4–9; Plan 3 Tasks 1–3, 11 (production jobs in the simulator, voltage sag); Plan 5 Task 4 (FS1) | 6, 9 (fairness) | Simulator, disruptions, frequency, power quality |
| 4 | **Member 4** | Deep reinforcement learning | Plan 3 Tasks 8–9 (NumPy serving, PPO and SAC × 3 seeds); RL arms of MB1 | 3 (DRL), 7 (RL) | PPO and SAC |
| 5 | **Member 5** | Optimisation and scheduling | Plan 2 Task 10; Plan 3 Tasks 4–6, 12, 15 (LP, MPC, oracle, unit commitment, job schedulers, comparison); Plan 5 Tasks 6–8 (UC1, DR1, EJ1, VU1, MS1) | 3 (MPC, UC, scheduling), 7, 8 (VU1, MS1, UC1, DR1) | Machine scheduling; MPC and decision under uncertainty |
| 6 | **Member 6** | EMS dashboard | Plan 3 Tasks 10, 14 (explanations, actions feed); Plan 4 Tasks 5–7 (web app, screens, browser tests, backup recording) | 10 (screens), appendix screenshots | Co-drives the demo; hands the keyboard to peers |
| 7 | **Member 7** | Evaluation, ethics, report lead | Plan 2 Task 13; Plan 5 Tasks 1, 2, 5, 9 (statistics, MB1, CY1 and threat model, course pack) | 2, 8 (MB1), 9 (cyber, diesel), 11, 12; final edit | Benchmark vs baselines; ethics; roadmap |

Everyone: log GenAI prompts in `docs/course/genai-prompts.md`; write your own analysis and interpretation; prepare two
questions for other groups (`docs/course/peer-questions.md`); attend both rehearsals.

## Timeline (re-based on 28 November)

```
Week of    Krishna (1)          Atharva (2)        Yash (3)             M4 RL              M5 Optimisation      M6 UI                M7 Eval/Report
1 Dec      Plan 1; ask Dr Roy   P2 T1–T3           P2 T4–T6             SB3 tutorial       read P2/P3           P4 T5 scaffold       P5 T1; literature
8 Dec      reviews; P4 T1       P2 T11–T12 (GF1)   P2 T7–T9             read P3 T8–T9      P2 T10               P4 T5 components     P2 T13; report outline
15 Dec     P4 T1                P3 T7, T13         P3 T1–T3, T11        P3 T8              P3 T4–T6             P3 T10               threat model
22 Dec–4 Jan (holidays; long runs in the background)
           P4 T2–T3             —                  —                    P3 T9 (training)   P3 T12, T15          P3 T14               —
5 Jan      P4 T4, T8            P5 T3 (GF1)        P5 T4 (FS1)          RL write-up        P5 T6, T7 (VU1)      P4 T6 screens        P5 T2 (MB1)
12 Jan     integration          report §4–5        report §6            report §7 RL       P5 T8 (MS1)          P4 T7 e2e + video    P5 T5 (CY1)
19–26 Jan  all: report sections final, deck slides, demo script; M7 assembles the course pack (P5 T9)
2 Feb      Rehearsal 1 (timed, full)              · fixes
6 Feb      Rehearsal 2 (timed, fully offline)     · freeze, tag v1.0-final
9 Feb      09:30 presentation · 23:59 Blackboard submission (M7 uploads, Krishna checks)
```

Milestones: M0 repository and energy core 14 Dec · M1 controllers and scheduling 4 Jan · M2 studies 18 Jan ·
M3 dashboard and demo 25 Jan · M4 report, deck, rehearsals 6 Feb.

Critical hand-offs: Atharva → Yash (site config, Plan 2 T1 before T4); Yash → Members 4, 5 (environment, Plan 2 T9;
jobs, Plan 3 T11 before T12); Atharva → Member 5 (cached forecasts, Plan 3 T7); Members 4, 5 → Member 7 (controllers
before MB1); Krishna → Member 6 (API, Plan 4 T3, before screens beyond the live view).

## How we work

- Branch per task `<name>/p<plan>-t<task>-<short-title>`; pull request to `main`; one reviewer from another area plus
  Krishna; CI green before merge.
- Test first: write the failing test, make it pass, commit.
- Numbers in the report and deck come only from `docs/course/metrics.md`.
- Weekly 30-minute check-in; decisions and actions go in the meeting log in `CONTRIBUTIONS.md`.
- Say so in the group chat before downloading data or starting runs that take hours.

## Open items

- Names of Members 4–7.
- Ask Dr Roy this week (`docs/spec/gridlens-design.md` §15): peer-Q&A meaning, GenAI marking, which unit, simulation as
  the real-world challenge.
- Krishna creates the GitHub repository and invites everyone (Plan 1 Task 5).
