import ReactThreeTestRenderer from "@react-three/test-renderer";
import { describe, expect, it } from "vitest";
import { encode } from "./encodings";
import { ParkScene } from "./park-scene";
import plan from "./siteplan.json";
import type { SitePlan, StepRecord } from "./types";

const site = plan as SitePlan;
const ids = site.tenants.map((t) => t.id);
const r: StepRecord = { k: 57, grid_available: false, soc: 0.3, load_kw: 1000, pv_kw: 0, pv_used_kw: 0,
  battery_kw: 400, grid_import_kw: 0, grid_export_kw: 0, diesel_kw: 300, diesel_on: 2, shed_kw: 150,
  tenant_demand_kw: [350, 250, 150, 150, 100], shed_by_tenant: [0, 0, 0, 150, 0], stages_tripped: [] };

describe("ParkScene", () => {
  it("draws every site-plan object under its own name", async () => {
    const r3f = await ReactThreeTestRenderer.create(
      <ParkScene plan={site} state={encode(r, { peakKw: 1000, tenantIds: ids })} register="operator" />);
    for (const id of [...ids, "BESS_01", "DG_1", "DG_2", "SUB_01", "CR_01"]) {
      expect(r3f.scene.findAll((n) => n.props.name === id).length, id).toBeGreaterThan(0);
    }
  });
  it("ghosts exactly the shed tenant and marks it", async () => {
    const r3f = await ReactThreeTestRenderer.create(
      <ParkScene plan={site} state={encode(r, { peakKw: 1000, tenantIds: ids })} register="operator" />);
    const ghosted = r3f.scene.findAll((n) => n.props.userData?.ghosted === true).map((n) => n.props.name);
    expect(ghosted).toEqual(["T4"]);
    expect(r3f.scene.findAll((n) => n.props.name === "T4-shed-marker")).toHaveLength(1);
  });
  it("shows as many running gensets as the step reports", async () => {
    const r3f = await ReactThreeTestRenderer.create(
      <ParkScene plan={site} state={encode({ ...r, diesel_on: 1 }, { peakKw: 1000, tenantIds: ids })}
        register="operator" />);
    const running = r3f.scene.findAll((n) => n.props.userData?.running === true).map((n) => n.props.name);
    expect(running).toEqual(["DG_1"]);
  });
});
