import { describe, expect, it } from "vitest";
import { DEMO_NOTE, demoRun, ISLAND } from "./demo-run";

const run = demoRun();

describe("synthetic demo day", () => {
  it("has 96 fifteen-minute steps and says it is synthetic", () => {
    expect(run).toHaveLength(96);
    expect(run.map((s) => s.k)).toEqual([...Array(96).keys()]);
    expect(DEMO_NOTE).toMatch(/synthetic/i);
  });
  it("balances energy at every step (battery positive = discharge)", () => {
    for (const { record: r } of run) {
      const supply = r.pv_used_kw + r.grid_import_kw + r.battery_kw + r.diesel_kw;
      const use = r.load_kw - r.shed_kw + r.grid_export_kw;
      expect(Math.abs(supply - use), `step ${r.k}`).toBeLessThan(1e-6);
    }
  });
  it("islands for the injected grid outage, runs both gensets and sheds only flexible tenants", () => {
    for (const { record: r } of run) {
      const out = r.k >= ISLAND[0] && r.k < ISLAND[1];
      expect(r.grid_available, `step ${r.k}`).toBe(!out);
      if (out) {
        expect(r.diesel_on).toBe(2);
        expect(r.shed_by_tenant.slice(0, 3)).toEqual([0, 0, 0]);        // T1–T3 are critical or essential
        expect(r.grid_import_kw + r.grid_export_kw).toBe(0);
      }
    }
    expect(run.some((s) => s.record.shed_kw > 0)).toBe(true);
  });
  it("keeps the state of charge between 10% and 95%", () => {
    for (const { record: r } of run) {
      expect(r.soc).toBeGreaterThanOrEqual(0.1);
      expect(r.soc).toBeLessThanOrEqual(0.95);
    }
  });
});
