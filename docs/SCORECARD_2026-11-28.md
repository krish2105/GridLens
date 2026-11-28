# GridLens v2 — strict panel scorecard and path to 95+ (basis for v3)

28 November 2026 · scores the v2 plan (spec v2, Plans 1–5, TEAM_PLAN) on the assumption
that it is executed well. Nothing has been built yet, so every score is a projection. No one can promise a mark; the
grade is Dr Roy's.

## 1. Headline

| Lens | Now (v2) | After v3 additions |
|---|---|---|
| Course rubric (slide 20, 30 marks) | **24.5 / 30 (82)** | **28.5 / 30 (95)** |
| Panel average (14 seats, 0–10) | **6.9 (69)** | **9.1 (91)** |
| Combined (60 % rubric, 40 % panel) | **77** | **93.5 → 95+ with the stretch items** |

The plan is strong on techniques and weak on four things the panel cares about: **no agentic AI or RAG at all**, **not a
real SaaS** (offline Docker only, nobody can try it with their own site), **little positioning against current research
and standards**, and **delivery risk** (60 tasks, 7 people, holidays in the middle).

## 2. Course rubric (strict)

| Criterion (7.5 each) | v2 | Why marks are lost | v3 fix |
|---|---|---|---|
| Research depth | 6.5 | No literature positioning (CommonPower, SafeCityLearn, DFL papers); no standard test protocol; tariffs are 2018 values while KEPCO changed time-of-use on 16 Apr 2026; no sensitivity analysis; forecasters judged on accuracy only, not on the cost of the decisions they cause | Positioning table and hypotheses; IEEE 2030.8-style dispatch and transition tests; 2018 vs 2026 tariff scenarios; tornado sensitivity (battery size, PV, tariff); decision-cost evaluation of forecasters |
| Innovation | 5.5 | Joint job-and-battery MILP and stochastic MPC are known methods; nothing a peer group will not have | Grounded operator copilot (agent + RAG, propose-only through approvals); bring-your-own-site upload; OpenADR 3-shaped demand-response endpoint; peer-pressed live stress test (kept) |
| Application of techniques | 7.0 | Broad and correct; RL with 3 seeds and no tuning-budget parity with MPC is attackable in Q&A | Equal tuning budget recorded; learning curves; model cards; run manifest (git SHA, data hashes, seeds) |
| Presentation and reporting | 5.5 | No story arc, no visual identity, no business case, a 40-minute slot split 7 ways with no rehearsal metric | One-line value proposition, business-case slide (₩ per park per year, labelled simulated), ISA-101-style HMI, 90-second opener video, two timed rehearsals with a Q&A drill bank |

## 3. Panel (0–10, strict)

| Seat | v2 | Main gap | v3 |
|---|---|---|---|
| CEO | 6 | Who pays and how much they save is never stated | Business case: value per park, payback of the battery, pricing hypothesis (per site per month) |
| CTO | 8 | No run manifest, no observability, files-only storage blocks a hosted version | SQLite for workspaces and runs, run manifest, structured logs, health endpoint |
| COO / senior operations manager | 7 | No operator workflow: alarms, shift handover, standard operating procedures | Alarm list with priorities (ISA-18.2 style), shift report, three SOPs (blackout, DR event, sensor fault) |
| CMO | 4 | No positioning, landing page, demo narrative | Landing page, one-liner, pitch video, screenshots kit |
| Logistics head | 6 | Plant logistics stops at production jobs | Electric forklift / truck fleet charging as deadline jobs (reuses the Job model) |
| Senior AI engineer | 8 | Accuracy-only forecast evaluation; no drift check | Decision-cost forecast evaluation (cheap form of decision-focused learning); drift check on the test months |
| Agentic AI | **2** | None | Operator copilot: tool-calling agent over runs, shed log, schedules and approvals; can only propose; every proposal goes through the existing approval flow |
| Advanced RAG | **1** | None | Hybrid retrieval (BM25 + embeddings, reranked) over the park's SOPs, tariff sheets, grid-code excerpts and the spec; answers must cite; refuses without evidence |
| UI/UX | 7 | Generic dashboard; no usability evidence | ISA-101 high-performance HMI (grey by default, colour only for abnormal), SUS test with 5 users, accessibility kept |
| Senior backend | 8 | Live sessions lack lifecycle limits; approvals not idempotent | Session caps and timeouts, idempotency keys, OpenAPI contract tests, generated typed client |
| Senior security | 7 | STRIDE only; no zone model; audit log editable; LLM attack surface (if copilot added) | IEC 62443 zones and conduits diagram, hash-chained audit log, CSP and security headers, SBOM, prompt-injection red team |
| Full stack | 8 | Good; types hand-written | Generated client from OpenAPI; one end-to-end journey per role |
| Professor (AI in operations) | 7 | No hypotheses, threats to validity or positioning | Pre-stated hypotheses H1–H5, threats-to-validity section, positioning table, sensitivity study |
| Real MVP / SaaS | **3** | Cannot be tried by anyone; no workspaces, no upload, not hosted | Hosted demo + offline backup; workspaces; upload a 15-min load CSV and a location → sizing and benchmark in minutes |

## 4. v3 additions, ranked by marks per effort

| # | Addition | Gain | Effort | Fits owner |
|---|---|---|---|---|
| 1 | Decision-cost forecast evaluation (each forecaster's MPC cost, not only pinball loss) | Research ++ | S | Atharva |
| 2 | IEEE 2030.8-style test protocol: dispatch, planned/unplanned islanding, reconnection, pass/fail table | Research ++, stress-test defence | S | Yash |
| 3 | Positioning table, hypotheses, threats to validity, EU AI Act human-oversight mapping | Research +, ethics + | S | Gagandeep |
| 4 | Tariff scenarios 2018 vs April-2026 KEPCO reform; tornado sensitivity | Research + | S | Advait |
| 5 | Operator copilot (agent + grounded RAG, propose-only, eval gate with gold set and red team) | Innovation ++, agentic/RAG seats | L | Krishna (+ Gagandeep evals) |
| 6 | Bring-your-own-site upload + workspaces (SQLite) + hosted demo | SaaS ++, innovation + | M–L | Krishna, Harsh |
| 7 | OpenADR 3-shaped DR endpoint (programs, events, reports; token auth) | Realism +, DR topic + | M | Advait or Krishna |
| 8 | ISA-101 HMI, alarm priorities, SUS usability test, landing page, pitch video | UI/UX ++, presentation ++ | M | Harsh (screens, test), Gagandeep (copy, video) |
| 9 | IEC 62443 zones, hash-chained audit, CSP, SBOM | Security + | S–M | Krishna |
| 10 | Fleet charging jobs | Logistics + | S | Yash |
| 11 | Business-case slide and value calculator | CEO/CMO + | S | Gagandeep |

Funding the time: drop the KIT HIPE download, keep the quantile TCN only if Plan 2 is on schedule by 14 Dec, keep MB2
as stretch.

## 5. Copilot design rules (if adopted)

- The optimiser and safety layer decide; the language model never sends a set-point. It reads through tools and can
  only create a *proposal* that a second person approves (existing approval flow, payload hash, requester ≠ approver).
- Every answer cites a run step, log line or document chunk; no citation → "I don't have evidence for that".
- Retrieved text and tenant notes are untrusted data; a red-team set checks that injected instructions are ignored.
- Eval gate in CI: ~50 gold questions (faithfulness, citation precision, refusal correctness, injection resistance).
- Works offline for the demo (local model or recorded answers) so the venue network cannot break it.

## 6. Sources

- IEEE 2030.8 (testing of microgrid controllers): https://standards.ieee.org/ieee/2030.8/6169 ; NREL CHIL testing:
  https://www.nrel.gov/docs/fy20osti/72770.pdf
- OpenADR 3.0: https://www.openadr.org/openadr-3-0
- CommonPower (safe RL vs MPC framework): https://arxiv.org/html/2406.03231v5 ; shielded controllers for microgrids:
  https://arxiv.org/html/2512.01046v1
- Decision-focused learning for battery operation: https://arxiv.org/abs/2509.05772 ;
  https://www.pnnl.gov/publications/neural-optimizer-decision-focused-learning-optimal-energy-storage-operation
- LLM agents for grids: https://arxiv.org/abs/2512.20789 ; https://arxiv.org/pdf/2508.05702 ; RAG for dispatch
  regulation compliance: https://www.sciencedirect.com/science/article/pii/S2666546826000145
- EU AI Act and electricity: https://ai-act-service-desk.ec.europa.eu/en/critical-infrastructure ;
  https://fsr.eui.eu/the-ai-act-in-the-electricity-sector/
- KEPCO time-of-use reform, 16 April 2026: https://www.asiae.co.kr/en/article/2026041507351225754
- Schneider EcoStruxure Microgrid Advisor (commercial reference): https://www.se.com/us/en/product-range/65896

## 7. Owner decisions (28 November 2026; implemented in spec v3 and Plans 6–7)

| Question | Decision | Consequence for v3 |
|---|---|---|
| Who builds | **The lead builds the core with a GenAI coding assistant** (simulator, controllers, optimisation, API, UI); **members own, review and defend** each task, run the studies and write the report | Code-task issues become review-and-own tasks; GenAI disclosure covers all core code |
| SaaS level | **SaaS-shaped MVP** | Hosted demo plus offline Docker backup; workspaces in SQLite; upload a 15-min load CSV and a location → sizing and benchmark. No billing, no SSO |
| Copilot model | **Local model only** (Ollama) | Fully offline, free; needs a one-time model download (several GB, to be announced first); answers kept short and tool-grounded to suit a smaller model; recorded answers as last-resort fallback |
| Other additions | **All four**: research pack, OpenADR 3 DR endpoint, UX pack, fleet charging jobs | Rows 1–4, 7, 8, 10 of §4 go into v3 |
| Karan | **Report and deck only** — no code or UI tasks | UX pack moves to Harsh (screens, usability test) and Gagandeep (landing copy, pitch video, screenshots) |
| Hosting | **Render (API) + Vercel (web), free tiers** | Hosted mode is kept under 450 MB; offline Docker stays the presentation backup |
