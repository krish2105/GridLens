import { describe, expect, it } from "vitest";
import plan from "./siteplan.json";
import shots from "./shots.json";
import type { SitePlan, Shot } from "./types";

const site = plan as SitePlan;

describe("site plan", () => {
  it("names tenants exactly as the simulator does, in its order", () => {
    expect(site.tenants.map((t) => t.id)).toEqual(["T1", "T2", "T3", "T4", "T5"]);
  });
  it("has one genset per diesel unit in config/sites/kr_gwangyang.yaml (diesel_units: 2)", () => {
    expect(site.gensets.map((g) => g.id)).toEqual(["DG_1", "DG_2"]);
  });
  it("connects every cable to things that exist", () => {
    const ids = new Set(["BUS", "PV", site.battery.id, site.substation.id, ...site.gensets.map((g) => g.id),
      ...site.tenants.map((t) => t.id)]);
    for (const c of site.cables) {
      expect(ids.has(c.from), c.id).toBe(true);
      expect(ids.has(c.to), c.id).toBe(true);
    }
  });
  it("keeps every camera target inside the site", () => {
    for (const s of shots as Shot[]) {
      const [x, , z] = s.target;
      expect(Math.abs(x) <= site.halfSize[0] && Math.abs(z) <= site.halfSize[1], s.id).toBe(true);
    }
  });
});
