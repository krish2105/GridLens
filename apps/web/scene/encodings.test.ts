import { describe, expect, it } from "vitest";
import { encode, LOW_SOC } from "./encodings";
import type { StepRecord } from "./types";

const base: StepRecord = {
  k: 40, grid_available: true, soc: 0.6, load_kw: 1000, pv_kw: 300, pv_used_kw: 300, battery_kw: 0,
  grid_import_kw: 700, grid_export_kw: 0, diesel_kw: 0, diesel_on: 0, shed_kw: 0,
  tenant_demand_kw: [350, 250, 150, 150, 100], shed_by_tenant: [0, 0, 0, 0, 0], stages_tripped: [],
};
const opts = { peakKw: 1000, tenantIds: ["T1", "T2", "T3", "T4", "T5"] };
const flow = (s: ReturnType<typeof encode>, id: string) => s.flows.find((f) => f.id === id)!;

describe("encode", () => {
  it("sizes flows by kW and gives their direction", () => {
    const s = encode(base, opts);
    expect(flow(s, "grid")).toMatchObject({ kw: 700, direction: 1 });
    expect(flow(s, "pv").width).toBeLessThan(flow(s, "grid").width);
    expect(flow(s, "battery")).toMatchObject({ kw: 0, direction: 0, density: 0 });
  });
  it("uses the simulator's battery sign: positive is discharge", () => {
    expect(encode({ ...base, battery_kw: 200 }, opts).batteryMode).toBe("discharge");
    expect(encode({ ...base, battery_kw: -200 }, opts)).toMatchObject({ batteryMode: "charge" });
    expect(flow(encode({ ...base, battery_kw: -200 }, opts), "battery").direction).toBe(-1);
  });
  it("marks a shed tenant and stops its feeder", () => {
    const s = encode({ ...base, shed_kw: 150, shed_by_tenant: [0, 0, 0, 150, 0] }, opts);
    expect(s.shedTenants).toEqual(["T4"]);
    expect(flow(s, "T4")).toMatchObject({ kw: 0, abnormal: true });
    expect(flow(s, "T1").abnormal).toBe(false);
  });
  it("tells islanding from a full blackout", () => {
    const island = encode({ ...base, grid_available: false, grid_import_kw: 0, battery_kw: 400, diesel_kw: 300,
      diesel_on: 2 }, opts);
    expect(island).toMatchObject({ islanded: true, blackout: false, gensetsRunning: 2 });
    expect(flow(island, "grid").abnormal).toBe(true);
    const dark = encode({ ...base, grid_available: false, grid_import_kw: 0, pv_used_kw: 0, shed_kw: 1000,
      shed_by_tenant: [350, 250, 150, 150, 100] }, opts);
    expect(dark.blackout).toBe(true);
    expect(dark.flows.every((f) => f.density === 0)).toBe(true);
  });
  it("flags low charge and passes under-frequency stages through for the 2D readout", () => {
    expect(encode({ ...base, soc: LOW_SOC - 0.01 }, opts).socLow).toBe(true);
    expect(encode({ ...base, stages_tripped: [1] }, opts).uflsStages).toEqual([1]);
  });
  it("never lets a flow get wider than the cap, however large the power", () => {
    expect(flow(encode({ ...base, grid_import_kw: 99_999 }, opts), "grid").width).toBeLessThanOrEqual(1);
  });
});
