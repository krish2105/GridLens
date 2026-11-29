import type { StepPayload, StepRecord } from "./types";

/** Shown wherever this run is used: it is not a simulator result. */
export const DEMO_NOTE =
  "Synthetic demo day for the 3D preview, not a simulator result. Real runs replace it once Plans 2 and 3 exist.";

export const ISLAND: [number, number] = [56, 64];          // grid outage 14:00–16:00 (steps 56–63)
const SHARES = [0.35, 0.25, 0.15, 0.15, 0.1];              // T1..T5, as the simulator's DEFAULT_TENANTS
const FLEXIBLE = [4, 3];                                   // shed order: T5, then T4
const PV_KWP = 800, CAP_KWH = 2000, BATT_KW = 400, DG_KW = 200, DT_H = 0.25;
const ISLAND_BATT_KW = 200, STORM_PV = 0.3;          // the outage comes with a storm: clouds, inverter limit

/** A smooth, deterministic day: load, solar, a battery that charges at midday and covers the evening peak, and a
 *  two-hour storm with a grid outage: solar drops, both gensets run, and the flexible tenants are shed so the island
 *  stays balanced. Energy balances exactly. */
export function demoRun(): StepPayload[] {
  let soc = 0.55;
  const out: StepPayload[] = [];
  for (let k = 0; k < 96; k++) {
    const h = k / 4;
    const work = h >= 7 && h < 19 ? 1 : h >= 6 && h < 21 ? 0.5 : 0;
    const load = 520 + 330 * work + 90 * Math.sin((Math.PI * k) / 48);
    const grid = !(k >= ISLAND[0] && k < ISLAND[1]);
    const pv = Math.max(0, Math.sin((Math.PI * (h - 6)) / 13)) * PV_KWP * 0.8 * (grid ? 1 : STORM_PV);
    const demand = SHARES.map((s) => s * load);

    let battery = 0;                                       // positive = discharge
    if (grid && h >= 10 && h < 14) battery = -Math.min(BATT_KW * 0.7, (0.95 - soc) * CAP_KWH / DT_H);
    if (grid && h >= 17 && h < 21) battery = Math.min(BATT_KW * 0.8, (soc - 0.1) * CAP_KWH / DT_H);
    if (!grid) battery = Math.min(ISLAND_BATT_KW, (soc - 0.1) * CAP_KWH / DT_H);

    const dieselOn = grid ? 0 : 2;
    let diesel = 0, pvUsed = pv, imp = 0, exp = 0, shed = 0;
    const shedBy = [0, 0, 0, 0, 0];
    if (grid) {
      const net = load - pv - battery;
      imp = Math.max(net, 0);
      exp = Math.max(-net, 0);
    } else {
      diesel = dieselOn * DG_KW;
      const supply = pv + battery + diesel;
      if (supply >= load) {
        // more than enough: run the gensets lower rather than spill (minimum 40% each), then curtail solar
        diesel = Math.max(dieselOn * DG_KW * 0.4, load - pv - battery);
        pvUsed = Math.max(0, load - battery - diesel);
      } else {
        let short = load - supply;
        for (const i of FLEXIBLE) {
          const cut = Math.min(short, demand[i]);
          shedBy[i] = cut; short -= cut;
        }
        shed = shedBy.reduce((a, b) => a + b, 0);
        if (short > 1e-9) {                                // still short: use the battery harder (never happens here)
          battery += short;
        }
      }
    }
    soc = Math.min(0.95, Math.max(0.1, soc - (battery * DT_H) / CAP_KWH));
    const record: StepRecord = {
      k, grid_available: grid, soc, load_kw: load, pv_kw: pv, pv_used_kw: pvUsed, battery_kw: battery,
      grid_import_kw: imp, grid_export_kw: exp, diesel_kw: diesel, diesel_on: dieselOn, shed_kw: shed,
      tenant_demand_kw: demand, shed_by_tenant: shedBy, stages_tripped: [],
    };
    const hhmm = `${String(Math.floor(h)).padStart(2, "0")}:${String((k % 4) * 15).padStart(2, "0")}`;
    const explanation = !grid
      ? [`${hhmm}: storm, grid lost; the park runs islanded on both gensets and the battery.`,
        ...(shed > 0 ? [`Flexible tenants shed (${Math.round(shed)} kW) to keep the island balanced.`] : [])]
      : battery < -1 ? [`${hhmm}: solar surplus charges the battery.`]
      : battery > 1 ? [`${hhmm}: the battery covers part of the evening peak.`]
      : [`${hhmm}: normal operation.`];
    out.push({ k, record, explanation, actions: [] });
  }
  return out;
}
