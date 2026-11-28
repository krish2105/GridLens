# GridLens Plan 8 — 3D park, time-driven digital twin, renders and pitch-video shots

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** One 3D model of the GridLens park, built with React Three Fiber (R3F) and driven by the simulator's own
runs. It is used in four places: a 3D landing-page hero, an optional "Spatial" view of the Live and replay screens that
plays the day step by step, high-resolution stills for the deck and report, and camera shots for the pitch video.

**Architecture:** Every picture is a pure function of `(steps, playhead, camera)`. `steps` is a stored run or the live
stream (Plan 4 Task 2), `playhead` is a fractional step in [0, 96), and `camera` is a named pose from `shots.json`.
Continuous values (kW, state of charge) are interpolated between steps; on/off states (shed, islanded, blackout) snap
at step boundaries. The same scene therefore serves the twin, reproducible stills, frame-exact video and stable
screenshot tests. The 2D operator screens stay the default: the 3D twin is an optional view beside them, never a
replacement.

**Tech Stack:** three 0.187.0, @react-three/fiber 9.8.2, @react-three/drei 10.7.9, React 19.3, Next.js 16.4, Vitest,
@react-three/test-renderer 9.1.1, Playwright, Remotion with @remotion/three (video only), Blender (optional stills).

**Requires:** Plan 4 Tasks 2–7 (runs, live stream, API, web app); Plan 6 Task 4 for alarm markers (Task 5 here).
**Evidence:** the research report "R3F 3D and 4D for GridLens" (29 Nov 2026), shared with the team; its sources are
cited there.
**Owner:** Krishna Mathur (all tasks; since 29 Nov 2026 Krishna owns all UI and 3D). Second reviewer: Harsh Verma.
Gagandeep writes the landing copy and the pitch-video script; Karan places the stills in the deck and report.
**Build model (v3):** core code built task by task with tests first; each task's owner reviews and approves its pull
request, runs it and writes `docs/owners/p8-t<task>.md`.

## Global Constraints

- Pin exactly: `three@0.187.0`, `@react-three/fiber@9.8.2`, `@react-three/drei@10.7.9`. Keep `react` and `react-dom`
  at `~19.3.0`: fiber 9.8.2 supports only React below 19.4. Keep three below 0.188, the ceiling of `postprocessing`.
  No automatic minor upgrades of these packages.
- WebGL renderer only. R3F v10 and the WebGPU renderer are alpha or unproven for this scene; a later spike only.
- Do not use Theatre.js or `@react-three/a11y`: both are dormant.
- The 2D screens are the default everywhere. The 3D view is a switchable "Spatial" view, and it is chosen
  automatically only when WebGL2 works and the user has not set "2D only" or reduced motion.
- **Operator register** (twin): matte grey materials, grey flows, colour only for abnormal states, teal only for
  selection; no bloom or post-processing. **Marketing register** (hero, stills, video): teal flow lines and soft
  overcast light allowed; never golden hour, so amber keeps meaning "alert". Colours come from the same design tokens
  as the 2D screens, in light and dark themes.
- Nothing is shown only in 3D. Every alarm, shed and blackout also appears in the 2D screens and the alarm list.
  Frequency and under-frequency stages are never drawn in 3D: they stay in the 2D readout.
- Every state colour also has a shape and a text tag (colour-blind safe, ISA-101).
- `prefers-reduced-motion` and the in-app "2D only / reduce motion" setting: no particle motion (static arrows sized by
  kW), camera cuts instead of flights, no auto-follow.
- Offline: no CDN fetches. Draco/Basis decoders, HDRIs and fonts are served from `apps/web/public/3d/`.
- Assets: CC0 or made by the team by default. CC-BY only with a credit; no NC, ND or editorial licences. Every asset
  is listed in `apps/web/public/3d/CREDITS.md`. No real company logos on any model.
- Realistic renders carry the caption "Concept render of a fictional park, not a real installation". Code written with
  a GenAI assistant goes into the course's GenAI disclosure like any other code.
- Budgets (design targets; measure them): the 3D chunk loads after the page's main content, at most about 350 kB gzip;
  hero model at most 2 MB; under 100 draw calls; device pixel ratio clamped to [1, 1.5] on phones; readable at the
  1440×900 projector size.
- The usability study UX1 (Plan 4 Task 9) runs on the 2D screens only, so the 3D view cannot affect the score.

## File map

| File | Purpose |
|---|---|
| `apps/web/scene/siteplan.json`, `shots.json` | park layout keyed to simulator IDs; named camera poses |
| `apps/web/scene/types.ts` | shared types |
| `apps/web/scene/encodings.ts` | step → visual state (pure) |
| `apps/web/scene/playhead.ts` | sampling and interpolation, playhead store, live and stale rules (pure) |
| `apps/web/scene/park-scene.tsx` | `<ParkScene>`: the 3D park drawn from the site plan and a visual state |
| `apps/web/scene/park-canvas.tsx`, `scene-loader.tsx` | canvas, WebGL detection, fallback, lazy loading |
| `apps/web/components/spatial-view.tsx` | Spatial tab: scrubber, presets, HUD, accessibility |
| `apps/web/app/welcome/hero-3d.tsx` | landing hero |
| `apps/web/app/render/still/page.tsx` | still export route (dev only) |
| `video/` | Remotion project for the pitch video |
| `apps/web/scene/*.test.ts(x)`, `apps/web/e2e/spatial.spec.ts` | tests |

---

### Task 1: 3D packages, site plan and camera poses (owner Krishna)

**Files:**
- Create: `apps/web/scene/types.ts`, `apps/web/scene/siteplan.json`, `apps/web/scene/shots.json`,
  `apps/web/vitest.config.ts`
- Modify: `apps/web/package.json`
- Test: `apps/web/scene/siteplan.test.ts`

**Interfaces:**
- Produces: types `SitePlan`, `Shot`, `StepRecord`, `StepPayload`; `siteplan.json` with tenant IDs `T1`–`T5` in the
  simulator's order, genset IDs `DG_1`, `DG_2`, battery `BESS_01`, substation `SUB_01`, control room `CR_01`, bus
  `BUS`; `shots.json` with poses `park`, `pv`, `battery`, `gensets`, `substation`, `control_room`, `hero_left_space`,
  `cover_portrait`, `iso_overview`.

- [ ] **Step 1: Install and pin**

```bash
cd apps/web
npm i --save-exact three@0.187.0 @react-three/fiber@9.8.2 @react-three/drei@10.7.9
npm i -D --save-exact @types/three@0.187.0 vitest @react-three/test-renderer@9.1.1
npm pkg set dependencies.react="~19.3.0" dependencies.react-dom="~19.3.0" scripts.test="vitest run"
cd -
```
If `@types/three@0.187.0` does not exist, use the newest `0.187.x` and pin it exactly. Add `apps/web/vitest.config.ts`:
```ts
import { defineConfig } from "vitest/config";
export default defineConfig({
  test: { include: ["scene/**/*.test.ts", "scene/**/*.test.tsx"], environment: "node" },
});
```

- [ ] **Step 2: Write the failing test** — `apps/web/scene/siteplan.test.ts`

```ts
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
```

- [ ] **Step 3: Run it to see it fail** — `npm --prefix apps/web test`. Expected: FAIL, cannot find `./siteplan.json`.

- [ ] **Step 4: Write the types and data**

`apps/web/scene/types.ts`:
```ts
export type Box = { x: number; z: number; w: number; d: number; h: number };   // metres; x east, z south
export type SitePlan = {
  halfSize: [number, number];
  bus: { x: number; z: number };
  tenants: { id: string; name: string; building: Box; pvRoof: boolean }[];
  battery: { id: string; box: Box };
  gensets: { id: string; box: Box }[];
  substation: { id: string; box: Box };
  controlRoom: { id: string; box: Box };
  cables: { id: string; from: string; to: string }[];
};
export type Shot = { id: string; position: [number, number, number]; target: [number, number, number];
  fov: number; orthographic?: boolean };

// The fields of the simulator's StepRecord (Plan 2 Task 9) that the scene reads. Battery: positive = discharge.
export type StepRecord = {
  k: number; grid_available: boolean; soc: number; load_kw: number; pv_kw: number; pv_used_kw: number;
  battery_kw: number; grid_import_kw: number; grid_export_kw: number; diesel_kw: number; diesel_on: number;
  shed_kw: number; tenant_demand_kw: number[]; shed_by_tenant: number[]; stages_tripped: number[];
};
export type StepPayload = { k: number; record: StepRecord; explanation: string[]; actions: unknown[] };
```

`apps/web/scene/siteplan.json` (three large sheds for T1–T3 with rooftop PV, two smaller buildings for T4–T5):
```json
{
  "halfSize": [110, 80],
  "bus": { "x": 10, "z": 10 },
  "tenants": [
    { "id": "T1", "name": "Melt shop", "building": { "x": -55, "z": -35, "w": 60, "d": 26, "h": 14 }, "pvRoof": true },
    { "id": "T2", "name": "Rolling mill", "building": { "x": -55, "z": 0, "w": 60, "d": 26, "h": 12 }, "pvRoof": true },
    { "id": "T3", "name": "Plate finishing", "building": { "x": -55, "z": 35, "w": 60, "d": 26, "h": 11 }, "pvRoof": true },
    { "id": "T4", "name": "Coil packaging", "building": { "x": 20, "z": -45, "w": 30, "d": 18, "h": 8 }, "pvRoof": false },
    { "id": "T5", "name": "Warehouse and offices", "building": { "x": 20, "z": 50, "w": 30, "d": 16, "h": 7 }, "pvRoof": false }
  ],
  "battery": { "id": "BESS_01", "box": { "x": 15, "z": 10, "w": 12.2, "d": 2.5, "h": 2.9 } },
  "gensets": [
    { "id": "DG_1", "box": { "x": 45, "z": 0, "w": 6, "d": 2.4, "h": 2.6 } },
    { "id": "DG_2", "box": { "x": 45, "z": 8, "w": 6, "d": 2.4, "h": 2.6 } }
  ],
  "substation": { "id": "SUB_01", "box": { "x": 85, "z": 10, "w": 20, "d": 16, "h": 6 } },
  "controlRoom": { "id": "CR_01", "box": { "x": 20, "z": 30, "w": 14, "d": 10, "h": 4 } },
  "cables": [
    { "id": "pv", "from": "PV", "to": "BUS" },
    { "id": "battery", "from": "BESS_01", "to": "BUS" },
    { "id": "grid", "from": "SUB_01", "to": "BUS" },
    { "id": "DG_1", "from": "DG_1", "to": "BUS" },
    { "id": "DG_2", "from": "DG_2", "to": "BUS" },
    { "id": "T1", "from": "BUS", "to": "T1" },
    { "id": "T2", "from": "BUS", "to": "T2" },
    { "id": "T3", "from": "BUS", "to": "T3" },
    { "id": "T4", "from": "BUS", "to": "T4" },
    { "id": "T5", "from": "BUS", "to": "T5" }
  ]
}
```

`apps/web/scene/shots.json`:
```json
[
  { "id": "park", "position": [140, 110, 150], "target": [0, 0, 5], "fov": 35 },
  { "id": "pv", "position": [-10, 40, -70], "target": [-55, 12, -10], "fov": 40 },
  { "id": "battery", "position": [35, 12, 30], "target": [15, 1.5, 10], "fov": 35 },
  { "id": "gensets", "position": [65, 10, 25], "target": [45, 1.3, 4], "fov": 35 },
  { "id": "substation", "position": [110, 25, 45], "target": [85, 3, 10], "fov": 35 },
  { "id": "control_room", "position": [40, 15, 55], "target": [20, 2, 30], "fov": 35 },
  { "id": "hero_left_space", "position": [60, 90, 170], "target": [-40, 0, 0], "fov": 35 },
  { "id": "cover_portrait", "position": [0, 220, 120], "target": [0, 0, 10], "fov": 30 },
  { "id": "iso_overview", "position": [150, 150, 150], "target": [0, 0, 0], "fov": 30, "orthographic": true }
]
```

- [ ] **Step 5: Run the test** — `npm --prefix apps/web test`. Expected: 4 passed.

- [ ] **Step 6: Commit** — `git add apps/web && git commit -m "Add the 3D packages, the park site plan and camera poses"`

---

### Task 2: Step → visual state (owner Krishna)

**Files:**
- Create: `apps/web/scene/encodings.ts`
- Test: `apps/web/scene/encodings.test.ts`

**Interfaces:**
- Consumes: `StepRecord`, `SitePlan` (Task 1).
- Produces: `encode(record: StepRecord, opts: { peakKw: number; tenantIds: string[]; forecast?: boolean }) ->
  SceneState`; `SceneState = { flows: Flow[]; soc: number; socLow: boolean; batteryMode: "charge" | "discharge" |
  "idle"; shedTenants: string[]; islanded: boolean; blackout: boolean; gensetsRunning: number; uflsStages: number[];
  forecast: boolean }`; `Flow = { id: string; kw: number; direction: 1 | -1 | 0; width: number; density: number;
  abnormal: boolean }`; constants `LOW_SOC = 0.15`, `IDLE_KW = 1`.

- [ ] **Step 1: Write the failing tests** — `apps/web/scene/encodings.test.ts`

```ts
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
```

- [ ] **Step 2: Run them to see them fail** — `npm --prefix apps/web test -- encodings`. Expected: FAIL, cannot find
  `./encodings`.

- [ ] **Step 3: Write `apps/web/scene/encodings.ts`**

```ts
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
```

- [ ] **Step 4: Run the tests** — `npm --prefix apps/web test`. Expected: all pass.

- [ ] **Step 5: Commit** — `git add apps/web/scene && git commit -m "Map each simulator step to the 3D scene's visual state"`

---

### Task 3: Playhead, interpolation and the live rule (owner Krishna)

**Files:**
- Create: `apps/web/scene/playhead.ts`
- Test: `apps/web/scene/playhead.test.ts`

**Interfaces:**
- Consumes: `StepPayload`, `StepRecord` (Task 1).
- Produces: `sample(steps: StepPayload[], t: number) -> StepRecord` (continuous fields interpolated, discrete fields
  from `floor(t)`); `liveTarget(n: number) -> number` (one step behind the newest); `isStale(lastArrivalMs: number,
  nowMs: number, staleMs?: number) -> boolean`; `createPlayhead(init?) -> PlayheadStore` with `get()`, `set(patch)`,
  `subscribe(fn)`; `usePlayhead(store)`; type `Playhead = { t: number; mode: "replay" | "live"; speed: number;
  playing: boolean }`; constants `SPEEDS = [0.25, 1, 4]` (steps per second).

- [ ] **Step 1: Write the failing tests** — `apps/web/scene/playhead.test.ts`

```ts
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
```

- [ ] **Step 2: Run them to see them fail** — `npm --prefix apps/web test -- playhead`. Expected: FAIL, cannot find
  `./playhead`.

- [ ] **Step 3: Write `apps/web/scene/playhead.ts`**

```ts
import { useSyncExternalStore } from "react";
import type { StepPayload, StepRecord } from "./types";

export const SPEEDS = [0.25, 1, 4] as const;   // steps per second; at 1, a day takes 96 s
const CONTINUOUS = ["soc", "load_kw", "pv_kw", "pv_used_kw", "battery_kw", "grid_import_kw", "grid_export_kw",
  "diesel_kw"] as const;

const lerp = (a: number, b: number, f: number) => a + (b - a) * f;

export function sample(steps: StepPayload[], t: number): StepRecord {
  const n = steps.length;
  if (n === 0) throw new Error("no steps");
  const tc = Math.min(Math.max(t, 0), n - 1);
  const k = Math.floor(tc);
  const f = tc - k;
  const a = steps[k].record;
  const b = steps[Math.min(k + 1, n - 1)].record;
  const out: StepRecord = { ...a, tenant_demand_kw: a.tenant_demand_kw.map((v, i) => lerp(v, b.tenant_demand_kw[i] ?? v, f)) };
  for (const key of CONTINUOUS) out[key] = lerp(a[key], b[key], f);
  return out;          // grid_available, diesel_on, shed_kw, shed_by_tenant, stages_tripped come from step k only
}

export const liveTarget = (n: number) => Math.max(0, n - 2);
export const isStale = (lastArrivalMs: number, nowMs: number, staleMs = 5_000) => nowMs - lastArrivalMs > staleMs;

export type Playhead = { t: number; mode: "replay" | "live"; speed: number; playing: boolean };
export type PlayheadStore = { get(): Playhead; set(p: Partial<Playhead>): void; subscribe(fn: () => void): () => void };

export function createPlayhead(init: Partial<Playhead> = {}): PlayheadStore {
  let state: Playhead = { t: 0, mode: "replay", speed: 1, playing: false, ...init };
  const subs = new Set<() => void>();
  return {
    get: () => state,
    set: (p) => { state = { ...state, ...p }; subs.forEach((fn) => fn()); },
    subscribe: (fn) => { subs.add(fn); return () => subs.delete(fn); },
  };
}

export const usePlayhead = (store: PlayheadStore) => useSyncExternalStore(store.subscribe, store.get, store.get);
```
The playhead lives outside React render on purpose: the 3D frame loop reads `store.get()` directly, while the
scrubber, charts and heads-up display subscribe through `usePlayhead`.

- [ ] **Step 4: Run the tests** — `npm --prefix apps/web test`. Expected: all pass.

- [ ] **Step 5: Commit** — `git add apps/web/scene && git commit -m "Add the playhead with interpolation and the live one-step-behind rule"`

---

### Task 4: The park scene and its safe loader (owner Krishna)

**Files:**
- Create: `apps/web/scene/park-scene.tsx`, `apps/web/scene/park-canvas.tsx`, `apps/web/scene/scene-loader.tsx`
- Test: `apps/web/scene/park-scene.test.tsx`

**Interfaces:**
- Consumes: `SitePlan`, `Shot` (Task 1), `SceneState`, `encode` (Task 2).
- Produces: `<ParkScene plan state register selected? onSelect? time? />` where `register` is `"operator" |
  "marketing"` and `time` is the playhead used for particle drift; every mesh is named by its site-plan ID;
  a shed tenant's building has `userData.ghosted = true` and a marker mesh named `<id>-shed-marker` (the text tag
  "SHED T4" is shown in the DOM heads-up display, Task 5); a running genset has `userData.running = true`;
  `<ParkCanvas shot ... />`; `<SceneLoader fallback={ReactNode}>` that renders the fallback when WebGL2 is missing, the
  user chose 2D only or reduced motion, or the WebGL context is lost; `hasWebGL2() -> boolean`.

- [ ] **Step 1: Write the failing test** — `apps/web/scene/park-scene.test.tsx` (set `environment: "node"` stays;
  the test renderer needs no DOM)

```tsx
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
```

- [ ] **Step 2: Run it to see it fail** — `npm --prefix apps/web test -- park-scene`. Expected: FAIL, cannot find
  `./park-scene`.

- [ ] **Step 3: Write `apps/web/scene/park-scene.tsx`** (procedural geometry from the site plan; Kenney or Blender
  props can replace the boxes later without changing names)

```tsx
"use client";
import type { SceneState } from "./encodings";
import type { Box, SitePlan } from "./types";

export type Register = "operator" | "marketing";
const COLORS = {                      // keep in step with the design tokens in app/globals.css
  operator: { ground: "#2a3441", building: "#8b95a1", flow: "#aab3bd", select: "#0d9488", alert: "#f59e0b",
    fault: "#dc2626" },
  marketing: { ground: "#1e293b", building: "#cbd5e1", flow: "#0d9488", select: "#0d9488", alert: "#f59e0b",
    fault: "#dc2626" },
} as const;

function Block({ name, b, color, ghosted = false, running = false, onSelect }:
  { name: string; b: Box; color: string; ghosted?: boolean; running?: boolean; onSelect?: (id: string) => void }) {
  return (
    <mesh name={name} userData={{ ghosted, running }} position={[b.x, b.h / 2, b.z]} castShadow receiveShadow
      onClick={(e) => { e.stopPropagation(); onSelect?.(name); }}>
      <boxGeometry args={[b.w, b.h, b.d]} />
      <meshStandardMaterial color={color} roughness={0.9} transparent={ghosted} opacity={ghosted ? 0.25 : 1} />
    </mesh>
  );
}

export function ParkScene({ plan, state, register, selected, onSelect }:
  { plan: SitePlan; state: SceneState; register: Register; selected?: string; onSelect?: (id: string) => void }) {
  const c = COLORS[register];
  const tint = (id: string) => (id === selected ? c.select : c.building);
  return (
    <group name="park">
      <mesh name="ground" rotation-x={-Math.PI / 2} receiveShadow>
        <planeGeometry args={[plan.halfSize[0] * 2, plan.halfSize[1] * 2]} />
        <meshStandardMaterial color={c.ground} roughness={1} />
      </mesh>
      {plan.tenants.map((t) => {
        const shed = state.shedTenants.includes(t.id);
        return (
          <group key={t.id}>
            <Block name={t.id} b={t.building} color={tint(t.id)} ghosted={shed} onSelect={onSelect} />
            {shed && (                                       // a cone above the building; text tag is in the HUD
              <mesh name={`${t.id}-shed-marker`} position={[t.building.x, t.building.h + 4, t.building.z]}
                rotation-x={Math.PI}>
                <coneGeometry args={[2, 4, 4]} />
                <meshBasicMaterial color={c.alert} />
              </mesh>
            )}
          </group>
        );
      })}
      <Block name={plan.battery.id} b={plan.battery.box} color={state.socLow ? c.alert : tint(plan.battery.id)}
        onSelect={onSelect} />
      {plan.gensets.map((g, i) => (
        <Block key={g.id} name={g.id} b={g.box} color={tint(g.id)} running={i < state.gensetsRunning}
          onSelect={onSelect} />
      ))}
      <Block name={plan.substation.id} b={plan.substation.box}
        color={state.islanded ? c.fault : tint(plan.substation.id)} onSelect={onSelect} />
      <Block name={plan.controlRoom.id} b={plan.controlRoom.box} color={tint(plan.controlRoom.id)}
        onSelect={onSelect} />
      {/* Flows: one tube per cable from plan.cables, width from flow.width, particles from flow.density along the
          tube, direction from flow.direction; grey in the operator register, teal in marketing; colour c.fault only
          where flow.abnormal. Under reduced motion draw a static arrow instead of particles. */}
    </group>
  );
}
```
Then draw the cables: for each `plan.cables` item, find its two end points (`BUS` = `plan.bus`, `PV` = the centre of
the PV roofs, otherwise the object's box centre) and render a `<mesh>` with `tubeGeometry` along a two-point
`CatmullRomCurve3` at 0.5 m height, radius `0.2 + flow.width`. Particle drift is `((time * flow.density) % 1)` along
the curve, computed from the playhead, never from frame deltas, so stills and video stay deterministic.

`apps/web/scene/scene-loader.tsx`:
```tsx
"use client";
import { Component, type ReactNode, useEffect, useState } from "react";

export function hasWebGL2(): boolean {
  try { return !!document.createElement("canvas").getContext("webgl2"); } catch { return false; }
}

class Boundary extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() { return this.state.failed ? this.props.fallback : this.props.children; }
}

export function SceneLoader({ fallback, children, twoDOnly = false }:
  { fallback: ReactNode; children: ReactNode; twoDOnly?: boolean }) {
  const [ok, setOk] = useState(false);
  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    setOk(hasWebGL2() && !twoDOnly && !reduced);
  }, [twoDOnly]);
  return ok ? <Boundary fallback={fallback}>{children}</Boundary> : <>{fallback}</>;
}
```
Load the canvas only on the client, from a Client Component:
```tsx
const ParkCanvas = dynamic(() => import("@/scene/park-canvas"), { ssr: false, loading: () => <Poster /> });
```
`park-canvas.tsx` renders `<Canvas dpr={[1, 1.5]} frameloop={playing ? "always" : "demand"}
gl={{ preserveDrawingBuffer: exportMode }} onCreated={({ gl }) => gl.domElement.addEventListener("webglcontextlost",
onLost)}>` with `<PerformanceMonitor>` stepping the pixel ratio down, `<CameraControls>` limited to the overview's
polar and azimuth range, three's `NeutralToneMapping`, and an `<Environment files="/3d/hdri/overcast.hdr" />` served
locally. In the operator register it renders no post-processing.

- [ ] **Step 4: Run the tests** — `npm --prefix apps/web test`. Expected: all pass. One mesh per site-plan name is
  the rule; the test fails if a name appears on a wrapper as well.

- [ ] **Step 5: Commit** — `git add apps/web/scene && git commit -m "Add the 3D park scene with a safe client-only loader"`

---

### Task 5: The Spatial view: replay, live, presets and accessibility (owner Krishna)

**Files:**
- Create: `apps/web/components/spatial-view.tsx`, `apps/web/e2e/spatial.spec.ts`
- Modify: the Live screen and run screens from Plan 4 Task 6 (a "2D | Spatial" switch; 2D is the default)

**Interfaces:**
- Consumes: `createPlayhead`, `usePlayhead`, `sample`, `liveTarget`, `isStale`, `SPEEDS` (Task 3); `encode` (Task 2);
  `ParkCanvas`, `SceneLoader` (Task 4); `useLive` (Plan 4 Task 5); alarm events (Plan 6 Task 4).
- Produces: `<SpatialView steps live? onSelectAsset? />`; `window.__sceneReady = true` after the first rendered frame;
  query flag `?freeze=<t>` that fixes the playhead and sets `frameloop="never"` (tests and stills).

- [ ] **Step 1: Write the failing browser test** — `apps/web/e2e/spatial.spec.ts`

```ts
import { expect, test } from "@playwright/test";

test("the Spatial view replays a stored run and stays usable without the mouse", async ({ page }) => {
  await page.goto("/login");
  await page.getByRole("button", { name: "Operator" }).click();
  await page.goto("/compare");                                   // a screen that shows a stored run
  await page.getByRole("tab", { name: "Spatial" }).click();
  await page.waitForFunction(() => (window as any).__sceneReady === true);
  const canvas = page.getByRole("img", { name: /park at step/i });
  await expect(canvas).toBeVisible();
  await page.getByRole("button", { name: "Battery" }).focus();
  await page.keyboard.press("Enter");                            // camera preset from the keyboard
  await page.getByRole("button", { name: "View as table" }).click();
  await expect(page.getByRole("table", { name: /park state/i })).toBeVisible();
});

test("without WebGL the 2D view is shown", async ({ browser }) => {
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await page.addInitScript(() => { HTMLCanvasElement.prototype.getContext = () => null; });
  await page.goto("/login");
  await page.getByRole("button", { name: "Operator" }).click();
  await page.goto("/compare");
  await expect(page.getByRole("tab", { name: "Spatial" })).toBeDisabled();
});
```

- [ ] **Step 2: Run it to see it fail** — `cd apps/web && npx playwright test e2e/spatial.spec.ts`. Expected: FAIL
  (no Spatial tab).

- [ ] **Step 3: Write `spatial-view.tsx`** with:
  - one `createPlayhead()` per view; a scrubber (`<input type="range" min=0 max=95 step=0.01>`), play/pause, speed
    buttons from `SPEEDS`, and keyboard steps ←/→ = 1 step, Shift+←/→ = 4 steps (only while the scrubber has focus;
    no global arrow-key capture);
  - replay mode: a `requestAnimationFrame` loop that advances `t` by `speed × dt` while playing; live mode: `t` follows
    `liveTarget(steps.length)`, a grey "stale" badge when `isStale(lastArrival, Date.now())`, and "Return to live"
    after scrubbing back;
  - the scene state `encode(sample(steps, t), { peakKw, tenantIds })`;
  - a fixed DOM heads-up display beside the canvas (never inside it): time, SoC, grid status, blackout banner,
    under-frequency stages, active alarms; alarm and shed events as ticks on the scrubber; clicking an alarm row
    moves the playhead and selects the asset;
  - DOM preset buttons (Park, PV roofs, Battery, Gensets, Substation, each tenant) calling
    `CameraControls.setLookAt(...pose, !reducedMotion)` with poses from `shots.json`;
  - the canvas wrapper `role="img"` with `aria-label="Park at step 54, 13:30: battery 42% discharging 180 kW, T4 shed,
    1 genset running, 2 alarms"` and a polite live region that announces only changes of shed, grid, blackout or
    alarms; "View as table" showing the same state as a table named "Park state"; selecting a row selects the mesh
    and the other way round;
  - the "2D only / reduce motion" setting stored in `localStorage` and passed to `SceneLoader`.

- [ ] **Step 4: Run the tests** — `npx playwright test e2e/spatial.spec.ts` and `npm test`. Expected: all pass.

- [ ] **Step 5: Commit** — `git add apps/web && git commit -m "Add the Spatial view: replay and live twin with presets and accessibility"`

---

### Task 6: Stable screenshot tests and the performance pass (owner Krishna)

**Files:**
- Modify: `apps/web/playwright.config.ts`, `.github/workflows/ci.yml` (web job)
- Create: `apps/web/e2e/scene-screens.spec.ts`

- [ ] **Step 1: Add a CPU-rendering project to Playwright** — Chromium with `--use-gl=angle --use-angle=swiftshader`
  (add `--enable-unsafe-swiftshader` if the pinned Chromium refuses software WebGL), viewport 1440×900, and a second
  project with WebGL disabled for the fallback test.

- [ ] **Step 2: Write the screenshot test**

```ts
import { expect, test } from "@playwright/test";

test("a frozen blackout step looks the same every time", async ({ page }) => {
  await page.goto("/render/still?run=blackout-demo&step=57&shot=park&w=1440&h=900&freeze=57");
  await page.waitForFunction(() => (window as any).__sceneReady === true);
  await expect(page.locator("canvas")).toHaveScreenshot("blackout-57.png", { maxDiffPixelRatio: 0.01 });
});
```

- [ ] **Step 3: Run twice, then add to CI** — `npx playwright test e2e/scene-screens.spec.ts --update-snapshots`
  once, then twice without the flag; both must pass. Add the project to the CI web job.

- [ ] **Step 4: Performance pass** — run `@next/bundle-analyzer` and record the 3D chunk size; count draw calls with
  `renderer.info.render.calls` in a dev overlay; check 1440×900 on the presentation laptop. Record the numbers in the
  pull request; any budget missed is written down with the reason.

- [ ] **Step 5: Commit** — `git commit -am "Add 3D screenshot tests on software rendering and record the performance budget"`

---

### Task 7: The landing-page hero in 3D (owner Krishna)

**Files:**
- Create: `apps/web/app/welcome/hero-3d.tsx`, `apps/web/public/3d/hero-run.json`, `apps/web/public/3d/hero-poster.webp`
- Modify: `apps/web/app/welcome/page.tsx` (Plan 4 Task 10)

**Interfaces:**
- Consumes: `ParkCanvas`, `SceneLoader` (Task 4), `encode` (Task 2), `sample` (Task 3), the still route (Task 8) to
  make the poster.

- [ ] **Step 1: Write the failing test** (append to `apps/web/e2e/landing.spec.ts`)

```ts
test("the hero shows the poster first and keeps the headline readable", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/welcome");
  await expect(page.getByRole("img", { name: /concept render of a fictional park/i })).toBeVisible();
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  expect(await page.locator("canvas").count()).toBe(0);      // reduced motion: poster only
});
```

- [ ] **Step 2: Run it to see it fail** — `npx playwright test e2e/landing.spec.ts`.

- [ ] **Step 3: Build it**
  - `hero-run.json`: a 96-step excerpt of one stored normal-day run, only the fields in `StepRecord`. It is bundled,
    so the hero makes no API call.
  - The poster is the first frame rendered from the same scene by the still route (Task 8); it is the page's largest
    image (LCP), with `alt="Concept render of a fictional park, not a real installation"`.
  - The canvas loads after the page is interactive, in the marketing register, from the `hero_left_space` pose. It
    plays the day as a slow time-lapse (sun angle, PV flows, battery fill, evening peak) with a gentle camera drift,
    and renders only while it is on screen and the tab is visible (`IntersectionObserver` plus
    `document.visibilityState`).
  - Reduced motion, "2D only" or no WebGL: the poster only.

- [ ] **Step 4: Run the tests and Lighthouse** — the test passes; Lighthouse LCP with 3D is no worse than with the
  poster alone; 30 fps on a mid-range phone.

- [ ] **Step 5: Commit** — `git commit -am "Add the 3D landing hero with a poster first and a reduced-motion fallback"`

---

### Task 8: Stills for the deck and report, offline assets and credits (owner Krishna)

**Files:**
- Create: `apps/web/app/render/still/page.tsx`, `apps/web/public/3d/CREDITS.md`, `apps/web/public/3d/hdri/`,
  `apps/web/public/3d/draco/`, `scripts/render_stills.py` (optional Blender)

**Interfaces:**
- Produces: route `/render/still?run=&step=&shot=&w=&h=&bg=transparent&register=marketing|operator&freeze=` that renders
  one frame at the requested size, sets `window.__sceneReady`, and offers a "Save PNG" button. Development builds
  only (`process.env.NODE_ENV !== "production"` or `GRIDLENS_MODE=local`).

- [ ] **Step 1: Write the failing test**

```ts
test("the still route renders A4 landscape at 300 dpi with a transparent background", async ({ page }) => {
  await page.goto("/render/still?run=blackout-demo&step=40&shot=park&w=3508&h=2480&bg=transparent&freeze=40");
  await page.waitForFunction(() => (window as any).__sceneReady === true);
  const size = await page.locator("canvas").evaluate((c: HTMLCanvasElement) => [c.width, c.height]);
  expect(size).toEqual([3508, 2480]);
});
```

- [ ] **Step 2: Run it to see it fail.**

- [ ] **Step 3: Build it**
  - Render with `frameloop="never"`, the canvas sized to `w × h`, `preserveDrawingBuffer: true`, then
    `canvas.toBlob` for the PNG. Scale line widths and particle sizes by the same factor. Use `gl.setClearAlpha(0)`
    with no scene background for `bg=transparent`.
  - Look: drei `AccumulativeShadows` on the ground, N8AO at about six samples, an overcast Poly Haven HDRI, three's
    `NeutralToneMapping`. `shot=iso_overview` uses an orthographic camera: that is the flat isometric cutaway for
    explanatory slides.
  - Download the Draco decoder files and one overcast HDRI into `public/3d/` (approved data download) and point
    `useGLTF` and `Environment` at them, so nothing comes from a CDN.
  - `CREDITS.md`: one row per asset with source URL, author and licence (CC0 rows too).
  - Optional, two to four hero images: `scripts/render_stills.py`, run as `blender -b -P scripts/render_stills.py`,
    imports the same exported GLB, loads the same HDRI and sets the camera from `shots.json`, then renders in Cycles.
    Use Blender's official MCP server only, if any.

- [ ] **Step 4: Run the test; render the set for Karan** — 3840×2160 title and divider frames, an A4 cover from
  `cover_portrait`, and the `iso_overview` cutaway. Check text contrast where Karan will place headlines.

- [ ] **Step 5: Commit** — `git commit -am "Add the still-export route, self-hosted 3D assets and the credits register"`

---

### Task 9: The pitch-video shots (owner Krishna)

**Files:**
- Create: `video/` (Remotion project), `video/src/ParkShots.tsx`, `video/src/shots.ts`

**Interfaces:**
- Consumes: `ParkScene` (Task 4), `encode` (Task 2), `sample` (Task 3), `shots.json` (Task 1), the stored blackout
  run.

- [ ] **Step 1: Check the licence first** — read Remotion's licence for a seven-person student team and record the
  answer in the pull request. If it does not allow this use, use the fallback in Step 4.

- [ ] **Step 2: Build the shots** — `<ThreeCanvas>` from `@remotion/three` sets the frameloop to `never` and advances
  once per frame, so every value comes from `useCurrentFrame()`: the playhead is `frame / fps × stepsPerSecond` and
  the camera is interpolated between two poses from `shots.json`. Use the ANGLE GL backend. Shots (3D only; the real
  Live screen is a screen recording edited in):

| # | Time | Shot | Camera | What the stored run shows |
|---|---|---|---|---|
| 1 | 0–7 s | Establishing wide | slow push-in from `park` | late morning, calm flows |
| 2 | 7–15 s | Rooftop PV | track along the sheds, `pv` | PV flows thicken over a time-lapse |
| 3 | 15–22 s | Battery | 30° orbit around `battery` | charge rising |
| 4 | 22–32 s | Grid loss | static wide | grid flow stops, islanded marker, battery takes the load |
| 5 | 32–40 s | Genset and shed tenant | cut between `gensets` and T4 | genset running; T4 ghosted with "SHED" |
| 7 | 70–80 s | Recovery | from the battery, pull out | reconnection, flows resume |
| 8 | 80–90 s | Closing wide | pull back and rise | headroom for the end card |

- [ ] **Step 3: Render** — `npx remotion render ParkShots out/park-shots.mp4 --codec=h264 --crf=18` at 1920×1080,
  30 fps. For 4K, make a native 3840×2160 composition: `--scale` does not upscale WebGL.

- [ ] **Step 4: Fallback** — if Remotion cannot be used, a `/render/video` route with `frameloop="never"` that calls
  `advance()` once per frame and encodes with WebCodecs; never record the screen in real time for the 3D shots.

- [ ] **Step 5: Commit** — `git add video && git commit -m "Add the 3D shots for the pitch video, rendered frame by frame"`

---

## Out of scope (from the research)

Gaussian splatting, 4D splatting and volumetric video, and AI-generated 3D worlds all reproduce a real place, and
GridLens has no real place to capture. A fused splat also cannot be clicked or coloured per asset. They are not used.
A scroll-driven "day in the park" section on the landing page is a stretch goal after Task 7, and the first thing to
drop.

## Schedule and cut line

| Phase | Dates | Tasks |
|---|---|---|
| 0 Foundations | 1–7 Dec 2026 | 1, 2, 3 |
| 1 First results | 8–21 Dec | 4, 7, 8 (first stills to Karan) |
| 2 Twin complete | 22 Dec – 11 Jan 2027 | 5 |
| 3 Video and hardening | 12–25 Jan | 6, 9 |
| Freeze | 1 Feb | fixes only; rehearse on the presentation laptop with "2D only" ready |

The 2D Live screen and UX1 come first. If time runs short, drop in this order: the scroll story, the Blender stills,
Task 9 (use screen recordings instead), live mode in Task 5 (keep replay).

## Risks

| Risk | Mitigation |
|---|---|
| 3D takes time from the 2D screens and UX1 | 2D done before Phase 2; 3D behind the "2D | Spatial" switch; the cut line above |
| Weak GPU or blocked WebGL at the venue | 2D default, poster fallback, "2D only" switch, offline Docker, recorded backup video |
| Dependency drift breaks the stack | exact pins, lockfile, no automatic minor bumps; v10/WebGPU only after both are stable |
| Animated flows distract | grey normal flows, capped speed, a static width cue, colour only when abnormal, static arrows under reduced motion |
| Impossible states from interpolation or the stream | discrete states snap (Task 3 tests), one step behind live, stale badge |
| Flaky headless rendering | software rendering, a ready flag, a frozen playhead, a pixel tolerance |
| Licences | CC0 or own assets, `CREDITS.md`; check the GSAP and Remotion licences before relying on them |
| A realistic render read as a real site | the caption on every render; no real logos |

## Done when

- `npm --prefix apps/web test` and the Playwright projects pass in CI, including the fallback project.
- A stored blackout run replays in the Spatial view beside the 2D screens, with every alarm and shed visible in both.
- The landing hero, the deck and report stills, and the 3D video shots all come from the same scene file.
