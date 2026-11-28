# GridLens — Group 2 team plan

Project: *Intelligent Microgrid Energy Dispatch & Demand Response for Smart Industrial Parks* (Dr Sandip Kumar Roy).
Presentation **9 February 2027, 09:30** (40 minutes + peer Q&A); Blackboard by **23:59** the same day.
Design: [`docs/spec/gridlens-design.md`](spec/gridlens-design.md) · Plans: [`docs/plans/`](plans/) · Why this scope:
[`docs/GAP_REVIEW_2026-11-28.md`](GAP_REVIEW_2026-11-28.md).

Every task below is a GitHub issue labelled with its owner (`owner:<first name>`) and its plan (`plan-N`). Once you
accept the collaborator invitation, an hourly workflow assigns your issues to you and GitHub notifies you. Confirm your
role in your onboarding issue; swaps are agreed in the weekly check-in and recorded in `CONTRIBUTIONS.md`.

## Who does what

| # | Member | Role | Plan tasks | Report sections | Deck |
|---|---|---|---|---|---|
| 1 | **Krishna Mathur** | Lead · repository, API, integration | Plan 1 (all 5); Plan 4 Tasks 1–4, 8 (API, live mode, sign-in, approvals, Docker, CI); reviews every pull request; asks Dr Roy the open questions | 1, 10 (architecture), 11 | Title and traceability; drives the live demo |
| 2 | **Atharva Soundankar** | Data, forecasting, energy studies | Plan 2 Tasks 1–3, 11, 12; Plan 3 Tasks 7, 13; Plan 5 Tasks 3 (GF1) and 6 (UC1, DR1, EJ1) | 3 (forecasting), 4, 5 | Data; forecasting and calibration |
| 3 | **Yash Petkar** | Simulator, production jobs, fairness | Plan 2 Tasks 4–9; Plan 3 Tasks 1–3, 11; Plan 5 Task 4 (FS1) | 6, 9 (fairness) | Simulator, disruptions, frequency, power quality |
| 4 | **Harsh Verma** | Deep RL, explanations, web app build | Plan 3 Tasks 8–10, 14 (NumPy serving, PPO/SAC × 3 seeds, explanations, actions feed); Plan 4 Tasks 5–7 (web app, screens, browser journeys); RL arms of MB1 | 3 (DRL), 7 (RL) | PPO and SAC |
| 5 | **Advait Dalvi** | Optimisation and machine scheduling | Plan 2 Task 10; Plan 3 Tasks 4–6, 12, 15 (LP, MPC, oracle, unit commitment, job schedulers, comparison); Plan 5 Tasks 7 (VU1) and 8 (MS1) | 3 (MPC, UC, scheduling), 7, 8 (VU1, MS1) | Machine scheduling; MPC and decision under uncertainty |
| 6 | **Karan** | **UI polish only — no backend** | Plan 4 Task 9: style guide, responsive layouts, themes, loading/empty/error states, accessibility checks, report and deck screenshots, backup demo recording | 10 (screens) | Co-drives the demo; slide visuals |
| 7 | **Gagandeep** | Evaluation, ethics, report lead | Plan 2 Task 13; Plan 5 Tasks 1, 2 (MB1), 5 (CY1 and threat model), 9 (course pack: report editor, deck assembly, demo script, runbook, roadmap, GenAI log, references, submission) | 2, 8 (MB1), 9 (cyber, diesel), 12; final edit | Benchmark vs baselines; ethics; roadmap |

Karan changes files only under `apps/web` (look, layout, states, accessibility); anything that needs new data goes to
Harsh or Krishna as an issue.

Everyone: log GenAI prompts in `docs/course/genai-prompts.md`; write your own analysis and interpretation; prepare two
questions for other groups (`docs/course/peer-questions.md`); attend both rehearsals.

## Timeline

```
Week of    Krishna            Atharva            Yash               Harsh              Advait             Karan              Gagandeep
1 Dec      Plan 1; Dr Roy     P2 T1–T3           P2 T4–T6           SB3 tutorial       read P2/P3         style guide        P5 T1; literature
8 Dec      reviews; P4 T1     P2 T11–T12 (GF1)   P2 T7–T9           P3 T8              P2 T10             mock-ups           P2 T13; report outline
15 Dec     P4 T1–T2           P3 T7, T13         P3 T1–T3, T11      P3 T10, T14        P3 T4–T6           mock-ups           threat model
22 Dec–4 Jan (holidays; long runs in the background)
           P4 T2–T3           —                  —                  P3 T9 (training)   P3 T12, T15        —                  —
5 Jan      P4 T4, T8          P5 T3 (GF1)        P5 T4 (FS1)        P4 T5–T6           P5 T7 (VU1)        P4 T9 (polish)     P5 T2 (MB1)
12 Jan     integration        P5 T6 (UC1/DR1/EJ1) report §6         P4 T7              P5 T8 (MS1)        P4 T9 (a11y)       P5 T5 (CY1)
19–26 Jan  all: report sections final, deck slides; Karan screenshots and backup recording; Gagandeep assembles P5 T9
2 Feb      Rehearsal 1 (timed, full)          · fixes
6 Feb      Rehearsal 2 (timed, fully offline) · freeze, tag v1.0-final
9 Feb      09:30 presentation · 23:59 Blackboard submission (Gagandeep uploads, Krishna checks)
```

Milestones (GitHub milestones with due dates): M0 repository and energy core 14 Dec · M1 controllers and scheduling
4 Jan · M2 studies 18 Jan · M3 dashboard and demo 25 Jan · M4 report, deck, rehearsals 6 Feb.

Hand-offs: Atharva → Yash (site config, Plan 2 T1 before T4); Yash → Harsh and Advait (environment, Plan 2 T9; jobs,
Plan 3 T11 before T12); Atharva → Advait (cached forecasts, Plan 3 T7); Harsh and Advait → Gagandeep (controllers
before MB1); Krishna → Harsh (API, Plan 4 T3, before screens beyond the live view); Harsh → Karan (screens before
polish).

## How we work

- **Nobody pushes to `main`, Krishna included.** `main` is protected: changes arrive only through pull requests with one
  approval from another member; no force-pushes or deletion.
- Branch per task: `<name>/p<plan>-t<task>-<short-title>` (for example `atharva/p2-t12-gf1`); link the issue in the pull
  request (`Closes #12`).
- Test first: write the failing test, make it pass, commit.
- Numbers in the report and deck come only from `docs/course/metrics.md`.
- Weekly 30-minute check-in; decisions and actions go in the meeting log in `CONTRIBUTIONS.md`.
- Say so in the group chat before downloading data or starting runs that take hours.

## Open items

- GitHub usernames of the six members go into `.github/team.json` (by pull request) so the assignment workflow can find
  them.
- Ask Dr Roy (spec §15): peer-Q&A meaning, GenAI marking, which unit, simulation as the real-world challenge.
