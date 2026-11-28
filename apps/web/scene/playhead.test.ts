import { describe, expect, it } from "vitest";
import { createPlayhead, isStale, liveTarget, sample } from "./playhead";
import type { StepPayload, StepRecord } from "./types";

const rec = (k: number, over: Partial<StepRecord> = {}): StepRecord => ({
  k, grid_available: true, soc: 0.5, load_kw: 1000, pv_kw: 0, pv_used_kw: 0, battery_kw: 0, grid_import_kw: 1000,
  grid_export_kw: 0, diesel_kw: 0, diesel_on: 0, shed_kw: 0, tenant_demand_kw: [500, 500],
  shed_by_tenant: [0, 0], stages_tripped: [], ...over,
});
const step = (r: StepRecord): StepPayload => ({ k: r.k, record: r, explanation: [], actions: [] });
const steps = [step(rec(0, { soc: 0.4, battery_kw: -100 })),
  step(rec(1, { soc: 0.6, battery_kw: 100, grid_available: false, shed_kw: 500, shed_by_tenant: [0, 500] }))];

describe("sample", () => {
  it("interpolates continuous values between steps", () => {
    const r = sample(steps, 0.5);
    expect(r.soc).toBeCloseTo(0.5);
    expect(r.battery_kw).toBeCloseTo(0);
  });
  it("snaps on/off states at step boundaries: never half-shed, never half-islanded", () => {
    const r = sample(steps, 0.99);
    expect(r.grid_available).toBe(true);
    expect(r.shed_by_tenant).toEqual([0, 0]);
    expect(sample(steps, 1).shed_by_tenant).toEqual([0, 500]);
  });
  it("clamps outside the day", () => {
    expect(sample(steps, -3).k).toBe(0);
    expect(sample(steps, 99).k).toBe(1);
  });
});

describe("live", () => {
  it("renders one step behind the newest sample so there is always a next step to blend to", () => {
    expect(liveTarget(0)).toBe(0);
    expect(liveTarget(1)).toBe(0);
    expect(liveTarget(10)).toBe(8);
  });
  it("marks the stream stale after 5 seconds without a step", () => {
    expect(isStale(1_000, 5_999)).toBe(false);
    expect(isStale(1_000, 6_001)).toBe(true);
  });
});

describe("playhead store", () => {
  it("notifies subscribers and leaves live mode when scrubbed back", () => {
    const p = createPlayhead({ mode: "live" });
    const seen: number[] = [];
    p.subscribe(() => seen.push(p.get().t));
    p.set({ t: 3, mode: "replay" });
    expect(seen).toEqual([3]);
    expect(p.get()).toMatchObject({ t: 3, mode: "replay", speed: 1, playing: false });
  });
});
