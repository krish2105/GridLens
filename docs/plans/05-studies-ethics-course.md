# GridLens Plan 5 — Studies, ethics and the course pack

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Produce the evidence and the deliverables Dr Roy grades: the formal benchmark proving (or disproving) that the AI controllers beat two classical baselines in normal and disrupted regimes, forecasting with calibrated intervals, unit commitment, fairness of load-shedding, cybersecurity under spoofed sensors, demand response and environmental justice of diesel use — then the report, the 40-minute deck, the live-demo and stress-test scripts, the GenAI disclosure and the seven-member contribution record.

**Architecture:** Every study is a script in `evaluations/` that writes `artifacts/experiments/<ID>-<UTC>/metrics.json` and `config.json`, is registered in `evaluations/study_registry.json`, and feeds `docs/course/metrics.md` through `scripts/course_metrics.py`; presentation numbers come only from there. Statistical comparisons are paired by day and scenario with bootstrap confidence intervals. Two simulator extensions support the ethics studies: selectable shed policies and observation-only spoofing events with a plausibility guard.

**Tech Stack:** Python (NumPy, pandas, multiprocessing), the Plans 2–3 packages, Markdown documents rendered by the web app and exported to PDF/PPTX by the team.

**Spec:** `docs/spec/gridlens-design.md` §7, §9, §12, §13. **Requires:** Plans 1–3 for Tasks 1–8; Plan 4 for the course pack's demo.
**Owners:** Gagandeep (Tasks 1, 2, 5, 9 lead, 13), Atharva Soundankar (Tasks 3, 6, 10), Yash Petkar (Tasks 4, 11), Advait Dalvi (Tasks 7, 8, 12), Harsh Verma (RL arms of Task 2), Karan (Task 9: deck design and assembly, limitations section, references, rehearsal timing — no code).
**Build model (v3):** study scripts are built in the core with tests first; each study's owner runs it, checks the
numbers, writes the headline and the report section, and defends it. Interpretation is the owner's own writing.

## Global Constraints

- Test period 2018-11-01 … 2018-12-31 (61 days); validation October; training January 8 … September 30. Never tune on test days.
- Regimes: `normal`, `blackout`, `cloud_drop`, `machine_start`, `combined`, `dr_event`; disrupted regimes run 5 scenario seeds per day; RL controllers run each of their 3 training seeds.
- A controller "beats" another only when the 95 % paired-bootstrap confidence interval of the per-day difference excludes zero. Negative results are reported, not hidden.
- Every number carries its kind: observed, simulated, assumed. Nothing is presented as a real-world saving.
- Worker processes of the benchmark import neither PyTorch nor LightGBM (`NumpyPolicy`, `CachedForecaster`).
- GenAI: every AI-generated paragraph, figure or code block in the deck and report is visibly encircled (CSS class `genai`, a dashed outline with a "GenAI" tag) and its prompt is logged in `docs/course/genai-prompts.md` (slide 20).
- Commit after each task; messages carry no attribution lines.

## Study index

| ID | Question | Script |
|---|---|---|
| GF1 | Do learned forecasters (LightGBM, TCN) beat seasonal naive; are intervals calibrated; what do realistic weather and the production schedule change? | `evaluations/gf1_forecast_study.py` |
| MB1 | Do MPC, PPO and SAC beat the two classical baselines in normal and disrupted regimes (Korea)? | `evaluations/mb_benchmark.py --site kr_gwangyang` |
| VU1 | Value of perfect information (EVPI) and of the stochastic solution (VSS) | `evaluations/vu1_uncertainty_study.py` |
| MS1 | Does joint job-and-battery scheduling beat as-planned production and a greedy scheduler? | `evaluations/ms1_scheduling_study.py` |
| UC1 | Does day-ahead unit commitment with storm warnings reduce unserved energy, at what diesel cost? | `evaluations/uc1_study.py` |
| FS1 | Strict vs rotating vs proportional shedding: equity vs critical load served | `evaluations/fs1_fairness_study.py` |
| CY1 | What do spoofed irradiance/meter values cost, and how much does the plausibility guard recover? | `evaluations/cy1_cyber_study.py` |
| DR1 | Which controllers earn demand-response credit at 10/20/30 % commitments? | `evaluations/dr1_demand_response_study.py` |
| EJ1 | What does a diesel running-hour cap cost in unserved energy, and how much NOx/PM does it avoid? | `evaluations/ej1_diesel_cap_study.py` |
| GF2 | Does the more accurate forecaster also give cheaper decisions? (MPC cost and regret per forecaster) | `evaluations/gf2_forecast_value.py` |
| TP1 | Test protocol inspired by IEEE 2030.8: dispatch and transition tests, pass/fail per controller | `evaluations/tp1_test_protocol.py` |
| SA1 | Sensitivity: 2018 vs 2026 tariff, PV and battery size, carbon price, value of lost load | `evaluations/sa1_sensitivity.py` |
| UX1 | Usability of the operator screens (SUS, task success) — Plan 4 Task 9 | `evaluations/ux1_usability_study.py` |
| CP1 | Copilot eval gate and red team — Plan 7 Task 5 | `evaluations/cp1_copilot_study.py` |
| MB2 | Stretch, only after everything else: MB1 for the UAE what-if | `evaluations/mb_benchmark.py --site ae_industrial` |

---

### Task 1: Statistics helpers

**Files:**
- Create: `evaluations/energy_stats.py`
- Test: `tests/test_energy_stats.py`

**Interfaces:**
- Produces: `paired_bootstrap(a, b, *, n=10_000, seed=0) -> dict` (`mean_diff` = mean(a − b), `lo`, `hi`, `n_pairs`, `beats` = "a lower" / "b lower" / "no clear difference" for costs); `gini(x) -> float`; `regret(costs, oracle_costs) -> dict` (mean and 95 % CI of `cost − oracle`).

- [ ] **Step 1: Write the failing tests**

```python
import numpy as np
import pytest

from evaluations.energy_stats import gini, paired_bootstrap


def test_clear_difference_is_detected():
    rng = np.random.default_rng(0)
    b = rng.normal(100, 5, 60)
    r = paired_bootstrap(b - 10, b)
    assert r["hi"] < 0 and r["beats"] == "a lower"


def test_no_difference_is_reported_as_such():
    rng = np.random.default_rng(1)
    a = rng.normal(100, 5, 60)
    r = paired_bootstrap(a, a + rng.normal(0, 5, 60))
    assert r["lo"] < 0 < r["hi"] and r["beats"] == "no clear difference"


def test_gini():
    assert gini([1, 1, 1, 1]) == pytest.approx(0.0)
    assert gini([0, 0, 0, 4]) == pytest.approx(0.75)
```
Make `evaluations/` importable for tests: add `evaluations/__init__.py` (empty) if it does not exist, and add `"evaluations"` to nothing else (it is imported only by tests and scripts run from the repo root).

- [ ] **Step 2: Run them to see them fail**

Run: `uv run pytest tests/test_energy_stats.py -q`
Expected: FAIL with `ModuleNotFoundError`.

- [ ] **Step 3: Write `evaluations/energy_stats.py`**

```python
"""Paired bootstrap, Gini and regret for the GridLens studies (spec §7)."""
from __future__ import annotations

import numpy as np


def paired_bootstrap(a, b, *, n: int = 10_000, seed: int = 0) -> dict:
    d = np.asarray(a, dtype=float) - np.asarray(b, dtype=float)
    rng = np.random.default_rng(seed)
    means = d[rng.integers(0, len(d), size=(n, len(d)))].mean(axis=1)
    lo, hi = np.quantile(means, [0.025, 0.975])
    beats = "a lower" if hi < 0 else "b lower" if lo > 0 else "no clear difference"
    return {"mean_diff": float(d.mean()), "lo": float(lo), "hi": float(hi), "n_pairs": int(len(d)), "beats": beats}


def gini(x) -> float:
    v = np.sort(np.asarray(x, dtype=float))
    if v.sum() == 0:
        return 0.0
    n = len(v)
    return float((2 * np.arange(1, n + 1) - n - 1) @ v / (n * v.sum()))


def regret(costs, oracle_costs, *, seed: int = 0) -> dict:
    r = paired_bootstrap(costs, oracle_costs, seed=seed)
    return {"mean": r["mean_diff"], "lo": r["lo"], "hi": r["hi"]}
```

- [ ] **Step 4: Run tests and commit**

```bash
uv run pytest tests/test_energy_stats.py -q
git add evaluations/energy_stats.py evaluations/__init__.py tests/test_energy_stats.py
git commit -m "Add paired bootstrap, Gini and regret helpers for GridLens studies"
```

---

### Task 2: Benchmark MB1/MB2

**Files:**
- Create: `evaluations/mb_benchmark.py`
- Modify: `evaluations/study_registry.json`, `scripts/course_metrics.py`

**Interfaces:**
- Consumes: `summarise`-style loop (Plan 2/3), controllers (Plan 3), `CachedForecaster`, `NumpyPolicy`, `paired_bootstrap`, `regret`.
- Produces: `artifacts/experiments/MB1-<UTC>/episodes.csv` (git-ignored, one row per day × regime × seed × controller × forecaster) and `metrics.json` (committed): per regime and controller the mean of every KPI, paired bootstrap of `operating_cost`, `total_cost`, `unserved_kwh`, `co2_kg` against `rule_tou` and `greedy_self`, regret against `oracle`, and the forecaster factor for MPC (`naive` vs `lgbm`).

- [ ] **Step 1: Write the script**

```python
"""MB1/MB2: every controller on 2018-11-01..12-31 in normal and disrupted regimes (spec §7).

    uv run python evaluations/mb_benchmark.py --site kr_gwangyang [--seeds 5] [--workers 10] [--days 61]
"""
from __future__ import annotations

import argparse
import json
import os
from concurrent.futures import ProcessPoolExecutor
from datetime import UTC, datetime
from pathlib import Path

import pandas as pd

from evaluations.energy_stats import paired_bootstrap, regret

ROOT = Path(__file__).resolve().parents[1]
REGIMES = ["normal", "blackout", "cloud_drop", "machine_start", "combined", "dr_event"]
KPIS = ["operating_cost", "total_cost", "peak_import_kw", "co2_kg", "nox_g", "pm_g", "unserved_kwh",
        "critical_served_pct", "shed_events", "min_nadir_hz", "dr_cost", "dr_shortfall_kwh", "mean_power_factor",
        "pf_penalty", "capacity_fade_pct", "battery_cycles", "diesel_unit_hours", "decision_ms_mean"]


def _episodes(job: tuple) -> list[dict]:
    site_id, day_start, regime, seed = job
    from gridlens_control.baselines import GreedySelf, NoBattery, RuleTOU
    from gridlens_control.mpc import PerfectInfoOracle, StochasticMPC
    from gridlens_control.policy import NumpyPolicy, RLController
    from gridlens_control.runner import run_episode
    from gridlens_sim.disruptions import generate
    from gridlens_sim.env import MicrogridEnv
    from gridlens_sim.factory import load_park
    from gridlens_sim.forecast import CachedForecaster, SeasonalNaiveForecaster
    from gridlens_control.scheduling import jobs_for_day
    park = load_park(site_id)
    site, s = park.site, park.series
    naive = SeasonalNaiveForecaster(s)
    lgbm = CachedForecaster(ROOT / "data" / "silver" / "energy" / f"forecasts_{site_id}.npz", naive)
    scenario = generate(seed * 100_003 + day_start, regime, site.p_peak_kw)
    jobs = jobs_for_day(s, day_start, seed * 7919 + day_start)     # as-planned production (earliest schedule)
    rows = []
    for fname, fc in (("lgbm", lgbm), ("naive", naive)):
        env = MicrogridEnv(site, s, fc)
        ctrls = [StochasticMPC(site, scenarios=5, horizon=48), StochasticMPC(site, deterministic=True, horizon=48)]
        if fname == "lgbm":
            ctrls += [NoBattery(), RuleTOU(site), GreedySelf(site), PerfectInfoOracle(site, env, horizon=48)]
            for meta_path in sorted((ROOT / "models" / "rl" / site_id).glob("*_seed*.json")):
                meta = json.loads(meta_path.read_text())
                pol = NumpyPolicy.load(meta_path.with_suffix(".npz"), expected_sha256=meta["sha256"])
                tag = f"{meta['algo']}{'_bc' if meta.get('warm_start') else ''}"
                ctrls.append(RLController(pol, site, f"{tag}|{meta['seed']}"))
        for c in ctrls:
            k = run_episode(env, c, day_start, scenario, jobs=jobs).kpis()
            name, _, train_seed = c.name.partition("|")
            rows.append({"controller": name, "train_seed": train_seed or None, "forecaster": fname,
                         "regime": regime, "day_start": day_start, "seed": seed, **k})
    return rows


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--site", default="kr_gwangyang")
    ap.add_argument("--seeds", type=int, default=5)
    ap.add_argument("--days", type=int, default=61)
    ap.add_argument("--workers", type=int, default=max(1, (os.cpu_count() or 2) - 2))
    args = ap.parse_args()
    from gridlens_sim.factory import load_park
    s = load_park(args.site).series
    days = s.day_starts("2018-11-01", "2018-12-31")[: args.days]
    jobs = [(args.site, d, r, seed) for d in days for r in REGIMES
            for seed in ([0] if r == "normal" else range(args.seeds))]
    with ProcessPoolExecutor(args.workers) as pool:
        df = pd.DataFrame([row for rows in pool.map(_episodes, jobs) for row in rows])
    study = "MB1" if args.site == "kr_gwangyang" else "MB2"
    run = f"{study}-{datetime.now(UTC):%Y%m%dT%H%M%SZ}"
    out = ROOT / "artifacts" / "experiments" / run
    out.mkdir(parents=True)
    df.to_csv(out / "episodes.csv", index=False)
    main_df = df[df.forecaster == "lgbm"]
    # RL: average over training seeds per (day, regime, scenario seed) before pairing
    agg = main_df.groupby(["controller", "regime", "day_start", "seed"])[KPIS].mean().reset_index()
    results = {}
    for regime, g in agg.groupby("regime"):
        piv = {m: g.pivot_table(index=["day_start", "seed"], columns="controller", values=m) for m in
               ("operating_cost", "total_cost", "unserved_kwh", "co2_kg")}
        res = {"means": g.groupby("controller")[KPIS].mean().round(4).to_dict(orient="index"), "comparisons": {}}
        for ctrl in piv["total_cost"].columns:
            for base in ("rule_tou", "greedy_self"):
                if ctrl == base or base not in piv["total_cost"]:
                    continue
                res["comparisons"][f"{ctrl}_vs_{base}"] = {
                    m: paired_bootstrap(piv[m][ctrl], piv[m][base]) for m in piv}
            if "oracle" in piv["total_cost"] and ctrl != "oracle":
                res["comparisons"][f"{ctrl}_regret"] = regret(piv["total_cost"][ctrl], piv["total_cost"]["oracle"])
        results[regime] = res
    mpc = df[df.controller == "stochastic_mpc"].pivot_table(index=["regime", "day_start", "seed"],
                                                             columns="forecaster", values="total_cost")
    metrics = {"study": study, "site": args.site, "days": len(days), "seeds": args.seeds,
               "results": results,
               "forecaster_effect_mpc": paired_bootstrap(mpc["lgbm"], mpc["naive"]),
               "data": {"load": "observed", "pv": "simulated from observed weather", "assets": "assumed",
                        "disruptions": "simulated, seeded", "results": "simulation, not real outcomes"}}
    (out / "metrics.json").write_text(json.dumps(metrics, indent=2, default=float) + "\n")
    (out / "config.json").write_text(json.dumps({"regimes": REGIMES, "mpc": {"scenarios": 5, "horizon": 48},
                                                 "bootstrap": 10_000}, indent=2) + "\n")
    print(run)


if __name__ == "__main__":
    main()
```
Add `artifacts/experiments/*/episodes.csv` to `.gitignore` (the whitelist only admits `metrics.json`, `config.json`, `selection.json`, `cohort.json`; confirm with `git check-ignore`).

- [ ] **Step 2: Smoke-run, then the full runs (long; run in the background on the owner's machine)**

```bash
uv run python evaluations/mb_benchmark.py --days 2 --seeds 1 --workers 4
uv run python evaluations/mb_benchmark.py --site kr_gwangyang
uv run python evaluations/mb_benchmark.py --site ae_industrial   # stretch (MB2): only if time allows
```
Expected: each prints its run ID. Open `metrics.json` and read the comparisons before writing any headline.

- [ ] **Step 3: Register and regenerate course metrics**

Add MB1 and MB2 entries to `evaluations/study_registry.json` (`status`, `headline` stating for each regime whether MPC/PPO/SAC beat `rule_tou` and `greedy_self` on total cost with the CI, the forecaster effect, and the regret; `notes` with the data kinds). Add `DATA_KIND` and size rows for MB1, MB2 in `scripts/course_metrics.py`; run it with `--check`.

- [ ] **Step 4: Commit**

```bash
git add evaluations/mb_benchmark.py evaluations/study_registry.json scripts/course_metrics.py docs/course/metrics.* \
  artifacts/experiments/MB*/metrics.json artifacts/experiments/MB*/config.json .gitignore
git commit -m "Add MB1/MB2 benchmark with paired bootstrap against both baselines and oracle regret"
```

---

### Task 3: GF1 extension — quantile TCN, conformal calibration, weather and production-schedule variants

**Files:**
- Create: `ml/gridlens_ml/conformal.py`, `evaluations/gf1_deep_child.py`
- Modify: `evaluations/gf1_forecast_study.py`
- Test: `tests/test_conformal.py`

**Interfaces:**
- Produces: `fit_band_offsets(pred (n,H,5), truth (n,H), target=0.8, bands=BANDS) -> dict[str, float]` (per horizon
  band, the additive widening that gives 80 % coverage on calibration data; split-conformal with the finite-sample
  correction); `apply_offsets(pred, offsets, bands, nonnegative=True) -> pred`; a child script that trains a quantile
  TCN in its own process (PyTorch must not share a process with LightGBM) and writes predictions to an `.npz`.

- [ ] **Step 1: Write the failing test**

```python
import numpy as np

from gridlens_ml.conformal import apply_offsets, fit_band_offsets

BANDS = {"all": (1, 96)}


def test_conformal_widening_restores_coverage():
    rng = np.random.default_rng(0)
    truth = rng.normal(0, 1, (400, 96))
    narrow = np.stack([np.full((400, 96), q) for q in (-0.4, -0.2, 0.0, 0.2, 0.4)], axis=-1)   # too narrow
    off = fit_band_offsets(narrow[:200], truth[:200], bands=BANDS)
    fixed = apply_offsets(narrow[200:], off, BANDS, nonnegative=False)
    cover = np.mean((truth[200:] >= fixed[..., 0]) & (truth[200:] <= fixed[..., 4]))
    assert 0.76 <= cover <= 0.86
```

- [ ] **Step 2: Run it to see it fail, then implement**

`ml/gridlens_ml/conformal.py`:
```python
"""Split-conformal widening of quantile intervals per horizon band (calibrated on October, applied to test)."""
from __future__ import annotations

import numpy as np

DEFAULT_BANDS = {"1h": (1, 4), "6h": (5, 24), "24h": (25, 96)}


def fit_band_offsets(pred, truth, target: float = 0.8, bands=None) -> dict[str, float]:
    bands = bands or DEFAULT_BANDS
    out = {}
    for name, (lo, hi) in bands.items():
        p, y = pred[:, lo - 1:hi], truth[:, lo - 1:hi]
        score = np.maximum(p[..., 0] - y, y - p[..., 4]).ravel()      # > 0 when outside the 80 % interval
        n = len(score)
        level = min(1.0, np.ceil((n + 1) * target) / n)
        out[name] = float(np.quantile(score, level, method="higher"))
    return out


def apply_offsets(pred, offsets: dict[str, float], bands=None, nonnegative: bool = True):
    bands = bands or DEFAULT_BANDS
    out = np.array(pred, dtype=float, copy=True)
    for name, (lo, hi) in bands.items():
        o, sl = offsets[name], slice(lo - 1, hi)
        out[:, sl, 0] -= o
        out[:, sl, 1] -= o / 2
        out[:, sl, 3] += o / 2
        out[:, sl, 4] += o
    out = np.sort(out, axis=-1)
    return np.clip(out, 0.0, None) if nonnegative else out
```
Run: `uv run pytest tests/test_conformal.py -q` → `1 passed`.

- [ ] **Step 3: Quantile TCN in a child process**

`evaluations/gf1_deep_child.py` (CLI `--site --target load|pv --weather observed|persistence --seeds 3 --out <npz>`;
imports PyTorch, never LightGBM): build the same inputs as LightGBM — for each issue time the 96 × F matrix from
`gridlens_ml.energy_forecast.features` — and train a small causal TCN (three dilated 1-D convolution blocks with 32
channels over the horizon axis, kernel 3, dilations 1, 2, 4, then a linear head to 5 quantiles) with the mean pinball
loss over the five quantiles, Adam (lr 1e-3), batch 64, early stopping on October issue times (patience 5), one model
per seed. Standardise inputs with statistics from training issue times only. Write the October and test predictions
(averaged over seeds, sorted along the quantile axis, clipped at 0) to the `.npz`. The SupplyLens TCN
(`ml/supplylens_ml/tcn.py` at `8a69923`) can be read for structure, but it is tied to the retail panel and is not copied.

- [ ] **Step 4: Extend the study**

In `evaluations/gf1_forecast_study.py`:
1. Run the child for `load` and `pv` (`subprocess.run([sys.executable, ...], check=True)  # noqa: S603`) and add `tcn`
   to the results.
2. Fit conformal offsets on October for every model; report raw and calibrated coverage and pinball loss on test.
3. **Weather variants:** train and score LightGBM and the TCN twice, with observed weather and with persistence weather
   (`persistence()` from Plan 3 Task 13); report both. Observed weather is the optimistic bound.
4. **Production schedule:** generate each test day's jobs (`jobs_for_day`) and score total-load forecasts two ways:
   (a) inner forecast of the observed load with no schedule information; (b) `ScheduleAwareForecaster` with the
   earliest schedule. Report the MAE difference (this answers the brief's "production schedules" input).
5. Write everything into one new `GF1-<UTC>` run; mark the Plan 2 GF1 run `"superseded"` in the registry with the
   reason "extended protocol: TCN, conformal, weather and schedule variants".

- [ ] **Step 5: Run, register, commit**

```bash
uv run python evaluations/gf1_forecast_study.py
uv run python scripts/course_metrics.py && uv run python scripts/course_metrics.py --check
git add -A ml/gridlens_ml/conformal.py evaluations tests/test_conformal.py scripts/course_metrics.py docs/course \
  artifacts/experiments/GF1-*/metrics.json artifacts/experiments/GF1-*/config.json
git commit -m "Extend GF1: quantile TCN, conformal calibration, weather and production-schedule variants"
```

---

### Task 4: Shed policies and study FS1 (fairness)

**Files:**
- Modify: `sim/gridlens_sim/tenants.py` (`allocate_shed(..., policy="rotating")`), `sim/gridlens_sim/env.py` (`MicrogridEnv(..., shed_policy="rotating")`)
- Create: `evaluations/fs1_fairness_study.py`
- Test: `tests/test_shed_policies.py`

**Interfaces:**
- Produces: shed policies `"strict"` (fixed order, no rotation), `"rotating"` (default, Plan 2), `"proportional"` (non-critical tenants shed in proportion to their demand; critical only after all non-critical load is shed).

- [ ] **Step 1: Write the failing tests**

```python
import numpy as np
import pytest

from gridlens_sim.tenants import DEFAULT_TENANTS, allocate_shed

KW = np.array([350.0, 250.0, 150.0, 150.0, 100.0])


def test_strict_ignores_rotation():
    a = allocate_shed(200.0, KW, DEFAULT_TENANTS, rotation=0, policy="strict")
    b = allocate_shed(200.0, KW, DEFAULT_TENANTS, rotation=1, policy="strict")
    assert a.tolist() == b.tolist() == [0, 0, 0, 150, 50]


def test_proportional_spreads_over_non_critical():
    out = allocate_shed(130.0, KW, DEFAULT_TENANTS, rotation=0, policy="proportional")
    assert out[0] == 0 and out.sum() == pytest.approx(130.0)
    np.testing.assert_allclose(out[1:] / KW[1:], np.full(4, 130.0 / KW[1:].sum()))


def test_proportional_reaches_critical_last():
    out = allocate_shed(700.0, KW, DEFAULT_TENANTS, rotation=0, policy="proportional")
    assert out[1:].tolist() == KW[1:].tolist() and out[0] == pytest.approx(50.0)
```

- [ ] **Step 2: Implement**

In `tenants.py` change the signature to `allocate_shed(shed_kw, tenant_kw, tenants, rotation, policy="rotating")`; for `"strict"` call the existing loop with `rotation=0`; for `"proportional"`:
```python
    if policy == "proportional":
        out = np.zeros(len(tenants))
        non = np.array([t.priority != "critical" for t in tenants])
        pool = float(tenant_kw[non].sum())
        take = min(float(shed_kw), pool)
        if pool > 0:
            out[non] = tenant_kw[non] * (take / pool)
        rest = float(shed_kw) - take
        if rest > 1e-9:
            crit = ~non
            cpool = float(tenant_kw[crit].sum())
            if rest > cpool + 1e-6:
                raise ValueError(f"cannot shed {shed_kw:.3f} kW")
            out[crit] = tenant_kw[crit] * (rest / cpool)
        return out
```
In `env.py` add the constructor argument `shed_policy: str = "rotating"` and pass it to `allocate_shed`. UFLS stages are unchanged (they are physical relays by class).
Run: `uv run pytest tests -q`.

- [ ] **Step 3: Write `evaluations/fs1_fairness_study.py`**

For each policy in (`strict`, `rotating`, `proportional`) and controllers (`rule_tou`, `stochastic_mpc` with cached LightGBM forecasts), run the 61 test days under `blackout` and `combined` with 5 seeds; per tenant accumulate demand and shed energy; report per policy: Gini of `shed / demand` across non-critical tenants, maximum single-tenant share of all shed energy, number of distinct tenants shed first, critical-load served %, total unserved kWh, total cost; paired bootstrap of unserved kWh and Gini between policies. Write `FS1-<UTC>/metrics.json` and `config.json`; register; add to course metrics.

- [ ] **Step 4: Run and commit**

```bash
uv run python evaluations/fs1_fairness_study.py
git add -A sim evaluations tests scripts/course_metrics.py docs/course artifacts/experiments/FS1-*/*.json
git commit -m "Add strict/rotating/proportional shed policies and fairness study FS1"
```

---

### Task 5: Spoofed sensors, plausibility guard and study CY1 (cybersecurity)

**Files:**
- Modify: `sim/gridlens_sim/disruptions.py` (kinds `spoof_pv`, `spoof_load`; `Scenario.spoof_factor(kind, k)`), `sim/gridlens_sim/env.py` (controllers see spoofed observations; physics uses the truth)
- Create: `control/gridlens_control/guard.py`, `evaluations/cy1_cyber_study.py`, `docs/security/gridlens-threat-model.md`
- Test: `tests/test_cyber.py`

**Interfaces:**
- Produces: `Event("spoof_pv" | "spoof_load", start, duration, magnitude)` where magnitude multiplies the *observed* value and the observed forecast for the next 8 steps; `PlausibilityGuard(inner: Controller, site)` (name `f"{inner.name}+guard"`) that flags PV above `1.05 × kWp × inverter efficiency` or above 5 % of kWp while the sun is down (pvlib solar position), and load outside `[0, 1.3 × P_peak]` or more than `0.5 × P_peak` away from the last clean observation; it replaces flagged values (PV 0 at night, otherwise the last clean forecast median), counts detections (`guard.detections`) and passes the cleaned observation to the inner controller.

- [ ] **Step 1: Write the failing tests**

```python
import numpy as np

from gridlens_control.baselines import GreedySelf
from gridlens_control.guard import PlausibilityGuard
from gridlens_control.runner import run_episode
from gridlens_sim.disruptions import Event, Scenario
from gridlens_sim.env import MicrogridEnv
from gridlens_sim.forecast import PerfectForecaster
from gridlens_sim.testing import synthetic_series


def env_and_scenario(site):
    s = synthetic_series(site, days=3)
    env = MicrogridEnv(site, s, PerfectForecaster(s))
    sc = Scenario(seed=0, regime="spoof", events=(Event("spoof_pv", 76, 8, 5.0),))   # fake sun at 19:00
    return s, env, sc


def test_spoof_changes_what_the_controller_sees_not_the_physics(site):
    s, env, sc = env_and_scenario(site)
    _, info = env.reset(options={"day_start": 96, "scenario": sc})
    for _ in range(76):
        _, _, _, _, info = env.step(np.array([0.0, 0.0], dtype=np.float32))
    assert info["observation"].pv_kw > 0                 # spoofed observation
    rec = env.step(np.array([0.0, 0.0], dtype=np.float32))[4]["record"]
    assert rec.pv_kw == 0                                  # real PV at night is zero


def test_guard_detects_and_limits_the_damage(site):
    s, env, sc = env_and_scenario(site)
    raw = run_episode(env, GreedySelf(site), 96, sc).kpis()["total_cost"]
    guard = PlausibilityGuard(GreedySelf(site), site)
    guarded = run_episode(env, guard, 96, sc).kpis()["total_cost"]
    assert guard.detections >= 8 and guarded <= raw
```
(With spoofed sun, greedy self-consumption believes there is surplus and charges from the grid at night, so the guarded run is cheaper or equal.)

- [ ] **Step 2: Implement spoofing in the simulator**

`disruptions.py`: add `SPOOF_KINDS = ("spoof_pv", "spoof_load")` and
```python
    def spoof_factor(self, kind: str, k: int) -> float:
        f = 1.0
        for e in self.events:
            if e.kind == kind and e.active(k):
                f *= e.magnitude
        return f
```
For `spoof_pv` at night (true PV 0) a multiplicative factor has no effect, so define the observed PV as `true_pv * f + (f - 1) * 0.1 * kWp` when `f > 1` — document this ("an attacker injects a plausible-looking daytime value"); add `regime="spoof"` handling to `generate`: one `spoof_pv` event of 2–4 h starting 17:00–21:00 with magnitude 5.0, or one `spoof_load` event of 1–2 h with magnitude 0.3 (under-reporting load), chosen by the seed.
`env.py`: keep `self._obs` as the truth for physics; build the controller's view with
```python
    def _view(self, o: Observation) -> Observation:
        sc, k, kwp = self.scenario, o.k, self.site.pv.kwp
        fp, fl = sc.spoof_factor("spoof_pv", k), sc.spoof_factor("spoof_load", k)
        if fp == 1.0 and fl == 1.0:
            return o
        pv = o.pv_kw * fp + (max(fp - 1.0, 0.0) * 0.1 * kwp)
        fc = o.forecast.copy()
        fc[1, :8] = fc[1, :8] * fp + max(fp - 1.0, 0.0) * 0.1 * kwp
        fc[0, :8] = fc[0, :8] * fl
        return dataclasses.replace(o, pv_kw=pv, load_kw=o.load_kw * fl, forecast=fc)
```
and return `self._view(self._obs)` in `info["observation"]` and as the basis of the observation vector (both in `reset` and `step_action`), while `step_action` keeps using `self._obs` for the physics.

- [ ] **Step 3: Write `control/gridlens_control/guard.py`**

```python
"""Plausibility guard against spoofed irradiance and meter values (spec §9.1, study CY1).

Checks use only what an attacker on the data feed cannot change: physical limits, the sun's position (pvlib) and
the last observation the guard accepted as clean. A spoofed forecast cannot vouch for a spoofed reading."""
from __future__ import annotations

import dataclasses

import pandas as pd
from pvlib import solarposition

from gridlens_sim.env import Action, Observation


class PlausibilityGuard:
    def __init__(self, inner, site):
        self.inner, self.site = inner, site
        self.name = f"{inner.name}+guard"
        self.reset()

    def reset(self) -> None:
        self.inner.reset()
        self.last_clean: Observation | None = None
        self.detections = 0

    def _sun_up(self, ts: pd.Timestamp) -> bool:
        sp = solarposition.get_solarposition(pd.DatetimeIndex([ts + pd.Timedelta(minutes=7.5)]),
                                             self.site.latitude, self.site.longitude)
        return float(sp["apparent_elevation"].iloc[0]) > 0.0

    def act(self, obs: Observation) -> Action:
        site, ref = self.site, self.last_clean
        pv, load = obs.pv_kw, obs.load_kw
        sun = self._sun_up(obs.timestamp)
        pv_cap = 1.05 * site.pv.kwp * site.pv.inverter_efficiency
        bad_pv = pv > pv_cap or (not sun and pv > 0.05 * site.pv.kwp)
        bad_load = load < 0 or load > 1.3 * site.p_peak_kw or (
            ref is not None and abs(load - ref.load_kw) > 0.5 * site.p_peak_kw)
        if not (bad_pv or bad_load):
            self.last_clean = obs
            return self.inner.act(obs)
        self.detections += 1
        pv_fix = 0.0 if not sun else (float(ref.forecast[1, 0, 2]) if ref is not None else 0.0)
        load_fix = float(ref.forecast[0, 0, 2]) if ref is not None else min(max(load, 0.0), site.p_peak_kw)
        clean = dataclasses.replace(obs, pv_kw=pv_fix if bad_pv else pv, load_kw=load_fix if bad_load else load)
        return self.inner.act(clean)
```
`generate` must accept the new regime: add `"spoof"` to `REGIMES` (not to `DISRUPTED`, so RL training never sees attacks unless a study asks for it).

- [ ] **Step 4: Threat model and study**

`docs/security/gridlens-threat-model.md`: STRIDE table for the EMS data flows (meters → API, weather/forecast feed → controllers, controller → safety layer → plant (simulated), operator approvals, tenant views): threat, example, impact on the park, control in GridLens (with file paths: plausibility guard, safety layer, HMAC-signed plant commands, approvals bound to payload hash with separation of duties, row-level security, append-only audit, rate limits), residual risk, and what a real deployment adds (IEC 62443 zones, OT network segregation, signed firmware). 
`evaluations/cy1_cyber_study.py`: for controllers `greedy_self`, `rule_tou`, `stochastic_mpc` (each raw and with `PlausibilityGuard`), run the 61 test days under `spoof` with 5 seeds plus the same days under `normal`; report cost increase vs normal, unserved energy, detection rate (detected steps / spoofed steps) and false alarms on normal days; paired bootstrap guard vs raw. Register CY1; add to course metrics.

- [ ] **Step 5: Run and commit**

```bash
uv run pytest tests -q && uv run python evaluations/cy1_cyber_study.py
git add -A sim control evaluations docs/security tests scripts/course_metrics.py docs/course artifacts/experiments/CY1-*/*.json
git commit -m "Add sensor-spoofing scenarios, plausibility guard, STRIDE threat model and study CY1"
```

---

### Task 6: Studies UC1, DR1 and EJ1

**Files:**
- Modify: `optimisation/gridlens_opt/unit_commitment.py` (optional `max_hours_per_unit`), `config/sites/*.yaml` (`diesel.max_hours_per_day: 8`)
- Create: `evaluations/uc1_study.py`, `evaluations/dr1_demand_response_study.py`, `evaluations/ej1_diesel_cap_study.py`
- Test: `tests/test_unit_commitment.py` (one new case)

**Interfaces:**
- Produces: `commit_day(..., max_hours_per_unit=None)` adding `Σ_h on[u,h] ≤ 4 × max_hours` per unit (planned commitment only; emergency starts in islanded mode are never blocked — safety first, and the study reports how often they happen).

- [ ] **Step 1: Write the failing test and implement the cap**

```python
def test_running_hour_cap(site):
    net90 = np.full(N, site.grid.import_limit_kw + site.battery.power_kw + 200.0)
    c = commit_day(site, np.full(N, 500.0), net90, np.full(N, 100.0), max_hours_per_unit=4)
    assert (c.on.sum(axis=0) <= 16).all()
```
Add to `commit_day`: `if max_hours_per_unit is not None: solver.Add(solver.Sum(on[u]) <= int(4 * max_hours_per_unit))` per unit. Run the tests.

- [ ] **Step 2: Write the three studies**

- `uc1_study.py`: 61 test days × (`normal`, `blackout`, `combined`) × 5 seeds; controller `stochastic_mpc` with cached forecasts; arms: no commitment, rule ("commit one unit in every step where forecast q90 net demand exceeds the grid limit"), UC without warning, UC with storm warning on blackout days. Report unserved kWh, critical served %, minimum frequency nadir, diesel unit-hours, fuel, CO2, NOx, PM, total cost; paired bootstrap UC-with-warning vs no commitment.
- `dr1_demand_response_study.py`: `dr_event` regime with committed reduction at 10 %, 20 % and 30 % of peak (override the event magnitude), controllers `rule_tou`, `greedy_self`, `stochastic_mpc`, best `ppo`, best `sac`, `oracle`; report DR credit, shortfall kWh and the share of events fully met; plus the effect on operating cost.
- `ej1_diesel_cap_study.py`: blackout and combined regimes with UC + warning; cap off vs 8 h vs 4 h per unit; report unserved kWh, critical served %, NOx and PM grams, diesel hours and emergency starts that overrode the plan; a short paragraph template in the metrics `notes` for the report's environmental-justice section (who is exposed: workers and neighbours of the generator yard; the cap is a policy lever with a measured reliability price).

Each writes `<ID>-<UTC>/metrics.json` and `config.json`, is registered, and is added to `scripts/course_metrics.py`.

- [ ] **Step 3: Run and commit**

```bash
uv run pytest tests -q
uv run python evaluations/uc1_study.py && uv run python evaluations/dr1_demand_response_study.py && uv run python evaluations/ej1_diesel_cap_study.py
uv run python scripts/course_metrics.py && uv run python scripts/course_metrics.py --check
git add -A optimisation config evaluations tests scripts/course_metrics.py docs/course artifacts/experiments/{UC1,DR1,EJ1}-*/*.json
git commit -m "Add unit-commitment, demand-response and diesel-cap studies (UC1, DR1, EJ1)"
```

---

### Task 7: Study VU1 — decision under uncertainty (value of information and of the stochastic solution)

**Files:**
- Create: `evaluations/vu1_uncertainty_study.py`, `docs/course/mdp-formulation.md`
- Test: `tests/test_vu1.py`
- Modify: `evaluations/study_registry.json`, `scripts/course_metrics.py`

**Interfaces:**
- Produces: `values(df) -> dict` computing, per regime and forecaster, **EVPI** = cost(stochastic MPC) − cost(oracle)
  and **VSS** = cost(deterministic MPC) − cost(stochastic MPC), each as a paired-bootstrap mean with a 95 % CI.

- [ ] **Step 1: Write the failing test**

```python
import pandas as pd

from evaluations.vu1_uncertainty_study import values


def test_values_are_paired_differences():
    rows = []
    for day in range(30):
        for ctrl, cost in (("oracle", 100.0), ("stochastic_mpc", 110.0), ("deterministic_mpc", 115.0)):
            rows.append({"regime": "normal", "forecaster": "lgbm", "day_start": day, "seed": 0,
                         "controller": ctrl, "total_cost": cost + day})
    v = values(pd.DataFrame(rows))["normal"]["lgbm"]
    assert v["evpi"]["mean_diff"] == 10.0 and v["vss"]["mean_diff"] == 5.0
```

- [ ] **Step 2: Write the study**

```python
"""VU1: value of perfect information (EVPI) and of the stochastic solution (VSS) for the GridLens microgrid.

EVPI = cost(stochastic MPC) - cost(perfect-information oracle); VSS = cost(deterministic MPC on the median forecast)
- cost(stochastic MPC). Both paired by day and scenario, with bootstrap 95 % CIs, for observed-weather and
persistence-weather LightGBM forecasts (more forecast error should raise both).

    uv run python evaluations/vu1_uncertainty_study.py [--days 61] [--seeds 3] [--workers 10]
"""
from __future__ import annotations

import argparse
import json
import os
from concurrent.futures import ProcessPoolExecutor
from datetime import UTC, datetime
from pathlib import Path

import pandas as pd

from evaluations.energy_stats import paired_bootstrap

ROOT = Path(__file__).resolve().parents[1]
REGIMES = ["normal", "cloud_drop", "combined"]
FORECASTERS = {"lgbm": "forecasts_{site}.npz", "lgbm-persistence": "forecasts_{site}_persistence.npz"}


def values(df: pd.DataFrame) -> dict:
    out: dict = {}
    for (regime, fc), g in df.groupby(["regime", "forecaster"]):
        piv = g.pivot_table(index=["day_start", "seed"], columns="controller", values="total_cost")
        out.setdefault(regime, {})[fc] = {
            "evpi": paired_bootstrap(piv["stochastic_mpc"], piv["oracle"]),
            "vss": paired_bootstrap(piv["deterministic_mpc"], piv["stochastic_mpc"]),
            "n": int(len(piv))}
    return out


def _episodes(job: tuple) -> list[dict]:
    site_id, ds, regime, seed, fc_name = job
    from gridlens_control.mpc import PerfectInfoOracle, StochasticMPC
    from gridlens_control.runner import run_episode
    from gridlens_control.scheduling import jobs_for_day
    from gridlens_sim.disruptions import generate
    from gridlens_sim.env import MicrogridEnv
    from gridlens_sim.factory import load_park
    from gridlens_sim.forecast import CachedForecaster, SeasonalNaiveForecaster
    park = load_park(site_id)
    site, s = park.site, park.series
    fc = CachedForecaster(ROOT / "data" / "silver" / "energy" / FORECASTERS[fc_name].format(site=site_id),
                          SeasonalNaiveForecaster(s))
    env = MicrogridEnv(site, s, fc)
    sc = generate(seed * 100_003 + ds, regime, site.p_peak_kw)
    jobs = jobs_for_day(s, ds, seed * 7919 + ds)
    rows = []
    for c in (StochasticMPC(site, deterministic=True, horizon=48), StochasticMPC(site, scenarios=10, horizon=48),
              PerfectInfoOracle(site, env, horizon=48)):
        k = run_episode(env, c, ds, sc, jobs=jobs).kpis()
        rows.append({"controller": c.name, "regime": regime, "forecaster": fc_name, "day_start": ds, "seed": seed,
                     "total_cost": k["total_cost"], "operating_cost": k["operating_cost"],
                     "unserved_kwh": k["unserved_kwh"]})
    return rows


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--site", default="kr_gwangyang")
    ap.add_argument("--days", type=int, default=61)
    ap.add_argument("--seeds", type=int, default=3)
    ap.add_argument("--workers", type=int, default=max(1, (os.cpu_count() or 2) - 2))
    args = ap.parse_args()
    from gridlens_sim.factory import load_park
    days = load_park(args.site).series.day_starts("2018-11-01", "2018-12-31")[: args.days]
    jobs = [(args.site, d, r, seed, f) for d in days for r in REGIMES for f in FORECASTERS
            for seed in ([0] if r == "normal" else range(args.seeds))]
    with ProcessPoolExecutor(args.workers) as pool:
        df = pd.DataFrame([row for rows in pool.map(_episodes, jobs) for row in rows])
    run = f"VU1-{datetime.now(UTC):%Y%m%dT%H%M%SZ}"
    out = ROOT / "artifacts" / "experiments" / run
    out.mkdir(parents=True)
    metrics = {"study": "VU1", "site": args.site, "days": len(days), "values": values(df),
               "data": {"results": "simulation on observed load and weather; jobs simulated"}}
    (out / "metrics.json").write_text(json.dumps(metrics, indent=2, default=float) + "\n")
    (out / "config.json").write_text(json.dumps({"regimes": REGIMES, "forecasters": list(FORECASTERS),
                                                 "mpc": {"stochastic_scenarios": 10, "horizon": 48}}, indent=2) + "\n")
    print(run)


if __name__ == "__main__":
    main()
```

- [ ] **Step 3: Write `docs/course/mdp-formulation.md`**

One page, in the team's own words (not GenAI-encircled text): the decision every 15 minutes as a (partially observed)
Markov decision process —
- **State:** time of day and week, battery SoC, current load and PV, forecast quantiles for 24 h, price now and ahead,
  grid status, diesel units online, backlog of postponed flexible energy, peak import so far, demand-response
  commitment ahead, jobs running and due (`obs_vector`, 64 values).
- **Action:** battery set-point (−1…1 of rated power) and postponement share of small flexible loads; jobs follow the
  approved day-ahead schedule; diesel follows unit commitment with emergency starts.
- **Transition:** the simulator (`MicrogridEnv`), including outages, cloud drops, machine start-ups and frequency.
- **Reward:** minus the step's cost: energy, demand charge, fuel, start-ups, battery wear, carbon, demand-response
  shortfall, power-factor penalty, value of lost load weighted by tenant priority, safety-layer corrections.
- **Constraints:** enforced by the safety layer, not learned (SoC, power, grid, diesel, deadlines, energy balance).
- **Uncertainty:** load, PV, outages, events; forecasts are observations of an uncertain future (hence POMDP).
- **Solution methods compared:** rules, greedy, deterministic MPC, stochastic MPC, PPO, SAC, oracle (bound);
  discount factor 0.995 for RL.

- [ ] **Step 4: Run, register, commit**

```bash
uv run pytest tests/test_vu1.py -q
uv run python evaluations/vu1_uncertainty_study.py
```
Register VU1 (headline: EVPI and VSS with CIs, per forecaster; say plainly if VSS is not clearly above zero — a
published microgrid study found little value of stochastic programming with rolling horizons, so either answer is a
finding). Add `DATA_KIND["VU1"]` and `FIELDS["VU1"]`; regenerate course metrics; commit "Add study VU1 and the MDP
formulation".

---

### Task 8: Study MS1 — machine scheduling (and optional HIPE machine profiles)

**Files:**
- Create: `evaluations/ms1_scheduling_study.py`, optional `scripts/hipe_profiles.py`
- Modify: `evaluations/study_registry.json`, `scripts/course_metrics.py`, `data/README_DATASETS.md`

- [ ] **Step 1: Write the study**

For the 61 test days × regimes `normal`, `dr_event`, `combined` × 3 seeds, with LightGBM forecasts: run
`summarise(env, [RuleTOU(site), StochasticMPC(site, scenarios=5, horizon=48)], days, regimes, seeds, with_jobs=True,
scheduler=x)` for each `x` in `earliest`, `greedy`, `milp` (in worker processes as in MB1). Also compute, from the same
jobs and schedules (`jobs_for_day(s, ds, seed * 7919 + ds)`, `make_schedule`), the mean job shift in hours
(start − release) and the MILP solve time. Report per controller and regime: operating cost, peak import, CO2, jobs
held, worst voltage sag and sag violations, and paired-bootstrap comparisons `milp` vs `earliest` and `greedy` vs
`earliest`. Write `MS1-<UTC>/metrics.json` and `config.json`.

- [ ] **Step 1b: Fleet arm (v3)** — repeat the `milp` and `earliest` arms with the electric fleet (Plan 3 Task 16):
  `uncontrolled` vs `smart` charging, reporting peak import, cost, `fleet_unmet_kwh` and island curtailment, with the
  park's KPIs shown with and without fleet load.

- [ ] **Step 2 (v3: skip unless Plan 5 is ahead of schedule on 12 Jan; ask the owner first — about 1.4 GB): real machine profiles from KIT HIPE**

Download HIPE (CC BY 4.0, https://www.energystatusdata.kit.edu/hipe.php) into `data/raw/hipe/`. Check the CSV header
first (`head -1`); the power column is expected to be `P_kW` with timestamp `SensorDateTime`. `scripts/hipe_profiles.py`
computes per machine: running threshold (10 % of the 99th-percentile power), median running power, median run length,
and start surge ratio (peak power in the first minute ÷ median running power). If the data are usable, replace
`STARTUP_FACTOR` and the duration range in `sim/gridlens_sim/jobs.py` with the measured medians (cite HIPE in the data
README and keep the old values in a comment), and rerun MS1. If not, keep the assumed shapes and say so.

- [ ] **Step 3: Run, register, commit**

```bash
uv run python evaluations/ms1_scheduling_study.py
```
Register MS1 (headline: cost and peak change of the joint MILP schedule vs as-planned production, with CIs, and the
mean job shift), add `DATA_KIND` and `FIELDS`, regenerate course metrics, commit "Add study MS1 on machine scheduling".

---

### Task 9: Course pack

**Files:**
- Create: `docs/course/final-report.md`, `final-deck.md`, `demo-script.md`, `stress-test-runbook.md`, `rubric-map.md`,
  `traceability.md`, `roadmap.md`, `peer-questions.md`, `questions-for-dr-roy.md`, `submission-checklist.md`,
  `rehearsal-log.md`, `ai-use-statement.md`, `references.md`
- Update: `docs/course/genai-prompts.md`, `CONTRIBUTIONS.md`, `README.md` (results table from `docs/course/metrics.md`)

- [ ] **Step 1: `final-report.md` skeleton with owners and word budgets** (1 Krishna, 2 Atharva, 3 Yash, 4 Harsh, 5 Advait, 6 Karan — writing only, no code, 7 Gagandeep)

1. Executive summary (300) — all, edited by 7.
2. The challenge: the park, costs, power quality, outages (500) — 7.
3. Related work and positioning: forecasting for energy and decision-focused learning; deep RL vs MPC and safe RL for
   microgrids; unit commitment; industrial job scheduling under time-of-use; UFLS; demand response and OpenADR; fair
   load-shedding; false-data injection; LLM agents for grid operations; commercial EMS; hypotheses H1–H6 (1,200) —
   2, 4, 5, 7 (from `positioning.md`, `hypotheses.md`).
4. Data and provenance (500) — 2.
5. Forecasting, GF1 and GF2 (800) — 2.
6. Simulator, jobs, fleet, disruptions, frequency, power quality, reconnection; test protocol TP1 (800) — 3.
7. Decision making: the MDP; unit commitment; job scheduling; deterministic and stochastic MPC; PPO and SAC (1,100) — 4, 5.
8. Results: MB1 (beats both baselines?), VU1 (EVPI, VSS), MS1 (machine and fleet scheduling), UC1, DR1, SA1
   (sensitivity, 2026 tariff) (1,300) — 5, 7.
9. Ethics: FS1 transparency and fairness, CY1 cybersecurity, IEC 62443 zones, EJ1 diesel justice, EU AI Act human
   oversight, copilot safety CP1 (1,000) — 3, 7.
10. The product: architecture (ingestion → ML → optimisation → simulation → API/UI), live EMS, approvals, workspaces
    and bring-your-own-site, OpenADR, alarms, copilot; usability UX1 (900) — 1, 4.
11. Business case and implementation roadmap (700) — 7 and all; from `business-case.md`, `roadmap.md`.
12. Limitations and threats to validity (500) — 6 drafts from `threats-to-validity.md`, all review. 13. References
    (formatted by 6). Appendix: GenAI disclosure, contribution record, owners' notes.
Every number is copied from `docs/course/metrics.md`. Analysis, interpretation and the roadmap are written by members.

- [ ] **Step 2: `final-deck.md` — 40 minutes, seven speakers** (deck template, visuals and assembly: Karan)

(0) Pitch video, 1.5 min (Plan 4 Task 10). (1) Title and team, 0.5 min — 1. (2) **Traceability: every line of slides
19, 20 and 22 → where GridLens meets it** (`traceability.md`), 2 min — 1. (3) The park, the problem and the business
case, 3 min — 7. (4) Data and provenance, 2 min — 2. (5) Forecasting, calibration and forecast value (GF1, GF2),
3 min — 2. (6) Simulator, disruptions, frequency, power quality and the test protocol (TP1), 3 min — 3.
(7) Machine and fleet scheduling (MS1), 2 min — 5. (8) Unit commitment, MPC, decision under uncertainty and
sensitivity (VU1, SA1), 3.5 min — 5. (9) PPO and SAC, 2 min — 4. (10) Benchmark vs both baselines, normal and disrupted
(MB1), 3 min — 7. (11) **Live demo and stress test**, with an OpenADR event, the copilot and a bring-your-own-site
upload, 8 min — 1 and 4. (12) Ethics, security and copilot safety (FS1, CY1, EJ1, CP1, UX1), 3 min — 3 and 7.
(13) Implementation roadmap and limitations, 2 min — 6. Buffer 1.5 min. Speaker notes per slide; each chart names its
study ID; GenAI-assisted content carries the encircled `genai` style.

- [ ] **Step 3: `demo-script.md`, `stress-test-runbook.md`, `roadmap.md`**

Demo (7 minutes): Docker already running offline → Live screen, Korea weekday, stochastic MPC with the approved MILP job
schedule, 4 steps/s → point at SoC, power flow, actions feed (a job starting, battery discharging in the peak band) →
pause at 14:00 during a demand-response event and read the Why panel → resume, hand the keyboard to a peer: B, C, M or
D at any moment → islanding, frequency nadir, UFLS stages, shed log with reasons, diesel emergency start, job held →
Scheduling: earliest vs greedy vs MILP Gantt and the approval → Impact vs no battery → Benchmarks: MB1 and VU1 cards
with CIs. Backup: the recorded video (Plan 4 Task 9).
Runbook: the 25 most likely questions, each with a one-paragraph answer and the screen or study that proves it
("Why not just use the rule?", "Is your RL overfitted?", "What if the forecast is wrong?" (VU1, persistence weather),
"Who decides which factory loses power?", "Is any of this real data?", "What if someone hacks the irradiance feed?",
"What does the diesel cap cost?", "Why move production jobs, and who approves it?", "How would you deploy this
tomorrow?", "What did GenAI write?", "Can the copilot switch off a tenant?", "What stops prompt injection?",
"Why a local model?", "Is your OpenADR real?", "Who would pay for this, and how much?", "What did the usability test
find?", "Does the 2026 tariff change your result?"). Fault matrix: laptop fails → backup laptop with the same image or the video;
real data missing → `demo` site; solver slow → `rule_tou` live and MPC from a stored run; hosted demo asleep → open
it 10 minutes early, else switch to the offline Docker; local model slow → recorded copilot answers.
`roadmap.md`: three phases with duration, data needed, cost, risks and KPIs — (1) shadow mode, 3 months: read-only
meters, forecasts and recommendations only; (2) supervised control, 3–6 months: battery and job schedules applied after
approval; (3) automatic dispatch within limits, with UFLS and safety layer, audits and quarterly fairness reviews.

- [ ] **Step 4: Peer Q&A and questions for Dr Roy**

`peer-questions.md`: for every other group's topic (from the Session III slides), two questions per member, sharp and
answerable in a minute, with the member's name. `questions-for-dr-roy.md`: the four questions of spec §15; record his
answers with the date.

- [ ] **Step 5: GenAI disclosure, references, checklist, rehearsals**

- `genai-prompts.md` (every prompt used), `ai-use-statement.md` (what GenAI produced, what the team verified and how,
  what is the team's own work, how encircling is done), `rubric-map.md` (slide 20 rows → evidence).
- `references.md`: only references opened and checked (author, year, title, venue, DOI/URL) — UCI steel dataset;
  Open-Meteo; pvlib; KIT HIPE (Bischof et al., e-Energy 2018); stable-baselines3; PPO (Schulman et al. 2017); SAC
  (Haarnoja et al. 2018); stochastic MPC and microgrid EMS surveys; unit commitment formulations; industrial job
  scheduling under time-of-use; ASTM E1049 rainflow; split conformal prediction; KEPCO and ADDC tariff pages.
- `submission-checklist.md`: Blackboard by 23:59 on 9 Feb 2027 — report PDF, deck, repository link and tag
  `v1.0-final`, hosted demo URL, GenAI prompt log, AI-use statement (names the tools used and states that the core
  code was GenAI-built and member-reviewed), contribution record agreed by all seven, demo video.
- `rehearsal-log.md` (Karan keeps time and the log): two timed full rehearsals (one fully offline) with per-section
  times, problems and fixes, and a 15-minute Q&A drill from the runbook.
- `references.md` (formatted by Karan) also lists: IEEE 2030.7/2030.8; OpenADR 3.0; CommonPower (Eichelbeck et al.);
  decision-focused learning for storage; LLM agents for grids (X-GridAgent); ISA-101 and ISA-18.2; IEC 62443; EU AI
  Act Annex III; the 2026 KEPCO tariff reform; Brooke's SUS — each opened and checked.

- [ ] **Step 6: Final consistency check and commit**

```bash
uv run python scripts/course_metrics.py --check
uv run pytest -q && (cd apps/web && npx playwright test --project desktop)
git add -A docs/course CONTRIBUTIONS.md README.md docs/security
git commit -m "Add the GridLens course pack: report, deck, demo, runbook, roadmap, peer questions, GenAI disclosure"
git tag -a v1.0-final -m "GridLens final submission"
```

---

### Task 10: Study GF2 — the value of a forecast (v3; owner Atharva)

**Files:** create `evaluations/gf2_forecast_value.py`; modify the registry and `scripts/course_metrics.py`.

- [ ] **Step 1: Write the study** — for the 61 test days, normal and `combined` regimes × 3 seeds, run the stochastic
  MPC with each forecaster: seasonal naive, LightGBM (observed weather), LightGBM (persistence weather), TCN, and
  LightGBM + conformal intervals; plus the oracle. Report per forecaster: pinball loss and coverage (from GF1), MPC
  operating cost, regret vs oracle with paired-bootstrap CIs, and Spearman rank agreement between "ranked by pinball"
  and "ranked by cost". The question: does better accuracy buy cheaper decisions here?
- [ ] **Step 2: Run, register, write the headline, commit** — `git commit -m "Add study GF2 on the decision value of forecasts"`.

### Task 11: Study TP1 — test protocol inspired by IEEE 2030.8 (v3; owner Yash)

IEEE 2030.7 names the two core microgrid-controller functions (dispatch and transition) and IEEE 2030.8 describes how
to test them. TP1 applies that structure to the simulator; it is *inspired by*, not a certified application of, the
standard (cite it; do not copy its text).

**Files:** create `evaluations/tp1_test_protocol.py`, `docs/course/tp1-protocol.md`; modify the registry.

| Test | Scenario | Pass if |
|---|---|---|
| D1 steady-state dispatch | normal day | energy balance < 1e-6 kW every step, no limit violations, cost within 10 % of the oracle |
| D2 dispatch under a DR event | `dr_event` day | delivered reduction ≥ 90 % of the commitment, no critical shed |
| T1 planned islanding | outage announced 4 h ahead (storm warning) | SoC at outage start ≥ the energy to carry critical load for the outage; no critical shed |
| T2 unplanned islanding | blackout without warning | frequency nadir above the stage-2 UFLS threshold or UFLS acts in order; critical load served ≥ 99 % |
| T3 islanded operation | 4-hour island | no diesel below minimum load; voltage-sag violations = 0 |
| T4 reconnection | blackout end | import ramp ≤ limit (Plan 3 Task 17); no import above the grid limit |

- [ ] **Step 1: Write the protocol doc and the study** — every controller (`rule_tou`, `greedy_self`, stochastic and
  deterministic MPC, PPO, SAC) × each test × 10 test days; pass rate per cell with a Wilson 95 % interval.
- [ ] **Step 2: Run, register, commit** — `git commit -m "Add test protocol TP1 for dispatch and transitions"`.

### Task 12: Study SA1 — sensitivity and the 2026 tariff (v3; owner Advait)

**Files:** create `evaluations/sa1_sensitivity.py`; modify the registry.

- [ ] **Step 1: Write the study** — base case: Korea site, 2018 tariff, stochastic MPC vs `rule_tou`, 20 test days,
  normal and combined regimes. One-at-a-time changes: tariff 2026 (Plan 2 Task 14); PV ratio 0.4 / 1.2; battery 1 h /
  4 h; carbon price 0 / ×2; value of lost load ×0.5 / ×2; battery degradation cost ×0.5 / ×2. Output: the MPC saving
  vs `rule_tou` with CIs for each case, a tornado chart (`artifacts/experiments/SA1-*/tornado.png`), and whether the
  "MPC beats the baselines" claim survives each change. If the 2026 tariff file still has `assumed: true`, say so in the
  headline.
- [ ] **Step 2: Run, register, commit** — `git commit -m "Add sensitivity study SA1 with the 2026 tariff"`.

### Task 13: Research framing — positioning, hypotheses, threats to validity, human oversight, business case (v3; owner Gagandeep)

**Files:** create `docs/course/positioning.md`, `hypotheses.md`, `threats-to-validity.md`, `business-case.md`; update
`docs/security/threat-model.md` §ethics.

- [ ] **Step 1: Hypotheses first** — before MB1, GF2 and SA1 run, commit `hypotheses.md` with H1–H6 (for example: H1
  stochastic MPC beats both classical baselines on cost in normal and disrupted regimes; H2 PPO/SAC do not beat MPC;
  H3 the joint MILP lowers peak import vs as-planned production; H4 forecast accuracy and decision cost rank
  forecasters differently; H5 rotating shedding lowers the burden gap at no loss of critical load; H6 the copilot
  passes the CP1 gate). The commit date is the evidence that they came first.
- [ ] **Step 2: Positioning table** — GridLens vs 6–8 references the team has read (CommonPower, a safe-RL microgrid
  paper, a decision-focused-learning paper for storage, X-GridAgent, a commercial EMS such as Schneider's Microgrid
  Advisor, a stochastic-MPC microgrid survey): what each does, data, controllers compared, uncertainty handling,
  human oversight, and what GridLens adds or lacks.
- [ ] **Step 3: Threats to validity** — internal (one year of one steel plant, simulated PV and jobs, assumed tariffs
  and costs), construct (simulated savings ≠ real savings), external (other climates, tariffs, plant types), and
  statistical (multiple comparisons; we report CIs and keep negative results).
- [ ] **Step 4: Human oversight** — a half-page mapping of the design to the EU AI Act's high-risk duties for safety
  components of electricity infrastructure (risk management, logging, transparency, human oversight): approvals with
  separation of duties, propose-only copilot, automatic UFLS reviewed after the event, audit chain. State clearly that
  GridLens is a prototype and makes no compliance claim.
- [ ] **Step 5: Business case** — value per park per year (cost and peak savings from MB1 and SA1, labelled
  simulated), battery payback under assumed capex, a pricing hypothesis (per site per month) and the first customer
  segment; one slide in the deck.
- [ ] **Step 6: Commit** — `git commit -m "Add positioning, hypotheses, threats to validity, oversight and business case"`.

---

## Done when

- GF1, GF2, MB1, VU1, MS1, UC1, FS1, CY1, DR1, EJ1, TP1, SA1, UX1 and CP1 are registered with headlines written from their metrics files
  (MB2 only if time allows); `scripts/course_metrics.py --check` passes.
- The report, deck, traceability slide, demo script, runbook, roadmap, peer questions, GenAI log, AI-use statement,
  references and contribution record are complete; Dr Roy's answers are recorded; two rehearsals are logged.
