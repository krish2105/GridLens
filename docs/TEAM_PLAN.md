# GridLens — Group 2 team plan (v3)

Project: *Intelligent Microgrid Energy Dispatch & Demand Response for Smart Industrial Parks* (Dr Sandip Kumar Roy).
Presentation **9 February 2027, 09:30** (40 minutes + peer Q&A); Blackboard by **23:59** the same day.
Design: [`docs/spec/gridlens-design.md`](spec/gridlens-design.md) · Plans: [`docs/plans/`](plans/) · Why this scope:
[`docs/SCORECARD_2026-11-28.md`](SCORECARD_2026-11-28.md), [`docs/GAP_REVIEW_2026-11-28.md`](GAP_REVIEW_2026-11-28.md).

Every task is a GitHub issue labelled with its owner (`owner:<first name>`) and its plan (`plan-N`). Once you accept the
collaborator invitation, an hourly workflow assigns your issues to you and GitHub notifies you. Confirm your role in
your onboarding issue; swaps are agreed in the weekly check-in and recorded in `CONTRIBUTIONS.md`.

## How the work is done (v3)

- **Core code** (Plans 1–4, 6, 7; label `build:core`) is built by Krishna with a GenAI coding assistant, one task per
  pull request, tests first. **The issue's owner reviews and approves that pull request within 48 hours**, runs it on
  their laptop, writes a 150-word note in `docs/owners/p<plan>-t<task>.md` (what it does, how it is tested, one known
  limitation) and is the person who answers questions on it. For Krishna's own tasks the second reviewer named in the
  plan approves.
- **Ownership change (29 November 2026).** Krishna owns all UI and 3D work (the web app, screens, landing page and
  video build, the copilot panel, the UI parts of Plan 6 and all of Plan 8), so one person builds the interface end to
  end. To keep the load fair, Harsh takes the copilot tools and agent (Plan 7 Tasks 2–3) and reviews every UI and 3D
  pull request; the UX1 study stays his. Gagandeep keeps the landing copy, pitch-video script and voice-over. Issue
  labels follow this table.
- **Studies** (Plan 5, label `study`) are run, checked and written up by their owners; interpretation is your own
  writing. Every study has a report section and a slide owner.
- **Disclosure.** The AI-use statement and the prompt log say plainly that the core code was GenAI-built and
  member-reviewed, and name the tools used (slide 20).

## Who does what

| # | Member | Role | Owns (review, run, defend) | Studies and writing | Deck |
|---|---|---|---|---|---|
| 1 | **Krishna Mathur** | Lead, integration, all UI and 3D | Plan 1 (all); Plan 4 Tasks 1–8, Task 9 (screen polish) and Task 10 (landing page and video build); Plan 6 Tasks 1, 5, 6 and the UI parts of Tasks 2–4 (Sites page, DR button, alarm list); Plan 7 Task 4 (copilot panel); Plan 8 (all: 3D park, twin, stills, video shots); asks Dr Roy | report §1, §10 | title, traceability; drives the live demo |
| 2 | **Atharva Soundankar** | Data, forecasting, tariffs | Plan 2 Tasks 1–3, 11, 12, 14 (2026 tariff); Plan 3 Tasks 7, 13; Plan 6 Task 2 (bring-your-own-site) | GF1 (P5 T3), GF2 (P5 T10), UC1/DR1/EJ1 (P5 T6); report §3, §4, §5 | data; forecasting and forecast value |
| 3 | **Yash Petkar** | Simulator, operations | Plan 2 Tasks 4–9; Plan 3 Tasks 1–3, 11, 16 (fleet), 17 (reconnection); Plan 6 Task 4 (alarms, shift report, procedures) | FS1 (P5 T4), TP1 (P5 T11); report §6, §9 (fairness) | simulator, disruptions, test protocol |
| 4 | **Harsh Verma** | Deep RL, copilot, UX study | Plan 3 Tasks 8–10, 14; Plan 7 Tasks 1–3 (retrieval, copilot tools, agent and validator); second reviewer of every UI and 3D pull request (Plan 4 Tasks 5–10, Plan 7 Task 4, Plan 8) | RL arms of MB1; UX1 usability study (P4 T9); report §3, §7 (RL), §10 (UX) | PPO and SAC; co-drives the demo |
| 5 | **Advait Dalvi** | Optimisation, scheduling, DR | Plan 2 Task 10; Plan 3 Tasks 4–6, 12, 15; Plan 6 Task 3 (OpenADR) | VU1 (P5 T7), MS1 with fleet (P5 T8), SA1 (P5 T12); report §3, §7, §8 | machine scheduling; MPC, uncertainty, sensitivity |
| 6 | **Karan** | **Report and deck only — no code or UI** | — | deck template, visuals and assembly; report §12 (limitations, threats to validity) and reference formatting; rehearsal timekeeper and log | roadmap and limitations |
| 7 | **Gagandeep** | Evaluation, ethics, report lead | Plan 2 Task 13; Plan 4 Task 10 writing (landing copy, pitch-video script and voice-over; Krishna builds the page and assembles the video); Plan 7 Task 5 (CP1) | MB1 (P5 T2), CY1 (P5 T5), statistics (P5 T1), research framing and business case (P5 T13), course pack lead (P5 T9); report §2, §8, §9, §11; final edit | business case; benchmark; ethics and copilot safety |

Everyone: log GenAI prompts in `docs/course/genai-prompts.md`; write your own analysis and interpretation; prepare two
questions for other groups (`docs/course/peer-questions.md`); attend both rehearsals.

## Timeline

```
Week of     Core build (Krishna)                    Owners review / run                          Studies and writing
1 Dec       Plan 1; Plan 2 T1–T9                    Atharva, Yash review P2                      Gagandeep: P5 T1; Karan: deck template
8 Dec       Plan 2 T10–T14; Plan 3 T1–T6            Advait, Gagandeep review                     Atharva: GF1 first numbers
15 Dec      Plan 3 T7–T17 (RL training starts)      Harsh, Yash, Advait review                   Gagandeep: positioning, threats draft
22 Dec–4 Jan (holidays) Plan 4 T1–T8; RL training in the background; reviews when back
5 Jan       Plan 6 T1–T4; Plan 7 T1–T3              Krishna's 2nd reviewers, Atharva, Advait,    Gagandeep: hypotheses committed (before
                                                    Yash, Harsh                                  MB1/GF2/SA1); GF2, FS1, TP1, VU1 runs
12 Jan      Plan 6 T5–T6; Plan 7 T4; Plan 4 T9      Harsh, Gagandeep                             MB1, MS1, SA1, UC1/DR1/EJ1, CY1 runs
19 Jan      fixes; hosted demo live                  all                                          UX1 sessions (Harsh); CP1 (Gagandeep);
                                                                                                  landing copy, screenshots
26 Jan      freeze features                          all                                          report sections, deck (Karan assembles),
                                                                                                  pitch video
2 Feb       Rehearsal 1 (timed, full; Karan keeps time) · fixes
6 Feb       Rehearsal 2 (timed, fully offline) · freeze, tag v1.0-final
9 Feb       09:30 presentation · 23:59 Blackboard submission (Gagandeep uploads, Krishna checks)
```

Milestones (GitHub milestones with due dates): M0 repository and energy core 14 Dec · M1 controllers and scheduling
4 Jan · M2 studies 18 Jan · M3 dashboard, SaaS MVP and copilot 25 Jan · M4 report, deck, rehearsals 6 Feb.

## How we work

- **Nobody pushes to `main`, Krishna included.** `main` is protected: changes arrive only through pull requests with one
  approval from another member; no force-pushes or deletion.
- Branch per task: `<name>/p<plan>-t<task>-<short-title>` (for example `krishna/p2-t12-gf1`); link the issue in the pull
  request (`Closes #12`).
- Test first: write the failing test, make it pass, commit.
- Numbers in the report and deck come only from `docs/course/metrics.md`.
- Weekly 30-minute check-in; decisions and actions go in the meeting log in `CONTRIBUTIONS.md`.
- Say so in the group chat before downloading data or models or starting runs that take hours.

## Open items

- GitHub usernames of the six members go into `.github/team.json` (by pull request) so the assignment workflow can find
  them.
- Ask Dr Roy (spec §15): peer-Q&A meaning, GenAI marking, which unit, simulation as the real-world challenge — and
  whether GenAI-built code with full disclosure is acceptable.
