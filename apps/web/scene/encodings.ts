import type { StepRecord } from "./types";

export const LOW_SOC = 0.15;       // P3 alarm threshold (Plan 6 Task 4)
export const IDLE_KW = 1;          // below this a cable is drawn idle

export type Flow = { id: string; kw: number; direction: 1 | -1 | 0; width: number; density: number;
  abnormal: boolean };
export type SceneState = {
  flows: Flow[]; soc: number; socLow: boolean; batteryMode: "charge" | "discharge" | "idle";
  shedTenants: string[]; islanded: boolean; blackout: boolean; gensetsRunning: number; uflsStages: number[];
  forecast: boolean;
};

function flow(id: string, signedKw: number, peakKw: number, abnormal = false): Flow {
  const kw = Math.abs(signedKw);
  if (kw < IDLE_KW) return { id, kw: 0, direction: 0, width: 0, density: 0, abnormal };
  const share = Math.min(kw / peakKw, 1);
  // Width (static magnitude cue) and density (motion) both grow with kW; both are capped at 1.
  return { id, kw, direction: signedKw > 0 ? 1 : -1, width: 0.15 + 0.85 * share, density: share, abnormal };
}

export function encode(r: StepRecord, opts: { peakKw: number; tenantIds: string[]; forecast?: boolean }): SceneState {
  const islanded = !r.grid_available;
  const served = r.load_kw - r.shed_kw;
  const blackout = islanded && r.load_kw > 0 && served <= 1e-6;
  const shed = opts.tenantIds.filter((_, i) => (r.shed_by_tenant[i] ?? 0) >= IDLE_KW);
  const perUnit = r.diesel_on > 0 ? r.diesel_kw / r.diesel_on : 0;
  const flows: Flow[] = [
    flow("pv", r.pv_used_kw, opts.peakKw),
    flow("battery", r.battery_kw, opts.peakKw),
    flow("grid", r.grid_import_kw - r.grid_export_kw, opts.peakKw, islanded),
    flow("DG_1", r.diesel_on >= 1 ? perUnit : 0, opts.peakKw),
    flow("DG_2", r.diesel_on >= 2 ? perUnit : 0, opts.peakKw),
    ...opts.tenantIds.map((id, i) => {
      const demand = r.tenant_demand_kw[i] ?? 0;
      const cut = r.shed_by_tenant[i] ?? 0;
      return flow(id, Math.max(demand - cut, 0), opts.peakKw, cut >= IDLE_KW);
    }),
  ].map((f) => (blackout ? { ...f, kw: 0, direction: 0 as const, width: 0, density: 0 } : f));
  return {
    flows, soc: r.soc, socLow: r.soc < LOW_SOC,
    batteryMode: r.battery_kw >= IDLE_KW ? "discharge" : r.battery_kw <= -IDLE_KW ? "charge" : "idle",
    shedTenants: shed, islanded, blackout, gensetsRunning: r.diesel_on, uflsStages: r.stages_tripped,
    forecast: Boolean(opts.forecast),
  };
}
