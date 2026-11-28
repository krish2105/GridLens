"use client";
import type { CameraControls } from "@react-three/drei";
import clsx from "clsx";
import { Pause, Play } from "lucide-react";
import dynamic from "next/dynamic";
import { useTheme } from "next-themes";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { Button, Card, Eyebrow, Provenance } from "@/components/ui";
import { encode, type SceneState } from "@/scene/encodings";
import { shot } from "@/scene/park-canvas";
import { createPlayhead, sample, SPEEDS, usePlayhead } from "@/scene/playhead";
import { useCan3D } from "@/scene/scene-loader";
import plan from "@/scene/siteplan.json";
import type { SitePlan, StepPayload, StepRecord } from "@/scene/types";

const ParkCanvas = dynamic(() => import("@/scene/park-canvas"), {
  ssr: false,
  loading: () => <div className="grid size-full place-items-center text-sm text-muted">Loading the 3D park…</div>,
});

const SITE = plan as SitePlan;
const TENANTS = SITE.tenants.map((t) => t.id);
const NAMES: Record<string, string> = Object.fromEntries([
  ...SITE.tenants.map((t) => [t.id, `${t.id} ${t.name}`]), [SITE.battery.id, "Battery"],
  [SITE.substation.id, "Substation"], [SITE.controlRoom.id, "Control room"],
  ...SITE.gensets.map((g, i) => [g.id, `Genset ${i + 1}`]),
]);
const PRESETS = [
  { id: "park", label: "Park" }, { id: "pv", label: "PV roofs" }, { id: "battery", label: "Battery" },
  { id: "gensets", label: "Gensets" }, { id: "substation", label: "Substation" }, { id: "control_room", label: "Control room" },
] as const;
const PEAK_KW = 1000;
const TWO_D_KEY = "gridlens-2d-only";

export const hhmm = (k: number) => `${String(Math.floor(k / 4)).padStart(2, "0")}:${String((k % 4) * 15).padStart(2, "0")}`;
const kw = (v: number) => `${Math.round(Math.abs(v)).toLocaleString("en-GB")} kW`;

function summary(k: number, r: StepRecord, s: SceneState) {
  const batt = s.batteryMode === "idle" ? "idle" : `${s.batteryMode === "charge" ? "charging" : "discharging"} ${kw(r.battery_kw)}`;
  return [`Park at step ${k}, ${hhmm(k)}`, `battery ${Math.round(r.soc * 100)}% ${batt}`,
    s.blackout ? "blackout" : s.islanded ? "islanded" : "grid connected",
    ...s.shedTenants.map((t) => `${t} shed`), `${s.gensetsRunning} genset${s.gensetsRunning === 1 ? "" : "s"} running`].join(", ");
}

// "2D only" is a per-browser setting kept in localStorage.
const twoDSubs = new Set<() => void>();
function useTwoDOnly(): [boolean, (v: boolean) => void] {
  const v = useSyncExternalStore((fn) => { twoDSubs.add(fn); return () => { twoDSubs.delete(fn); }; },
    () => localStorage.getItem(TWO_D_KEY) === "1", () => false);
  return [v, (on) => { localStorage.setItem(TWO_D_KEY, on ? "1" : "0"); twoDSubs.forEach((fn) => fn()); }];
}

function StateTable({ k, r, s }: { k: number; r: StepRecord; s: SceneState }) {
  const flow = (id: string) => s.flows.find((f) => f.id === id);
  const rows: [string, string, string][] = [
    ["Grid", s.islanded ? "lost (islanded)" : "connected", kw(r.grid_import_kw - r.grid_export_kw) +
      (r.grid_export_kw > 0 ? " export" : r.grid_import_kw > 0 ? " import" : "")],
    ["Rooftop solar", "", kw(r.pv_used_kw)],
    ["Battery", `${Math.round(r.soc * 100)}% · ${s.batteryMode}`, kw(r.battery_kw)],
    ...SITE.gensets.map((g, i): [string, string, string] => [`Genset ${i + 1}`, i < s.gensetsRunning ? "running" : "off",
      kw(flow(g.id)?.kw ?? 0)]),
    ...SITE.tenants.map((t, i): [string, string, string] => [`${t.id} ${t.name}`,
      s.shedTenants.includes(t.id) ? `shed ${kw(r.shed_by_tenant[i])}` : "supplied", kw(flow(t.id)?.kw ?? 0)]),
  ];
  return (
    <table className="w-full text-left text-sm">
      <caption className="mb-2 text-left font-semibold">Park state at {hhmm(k)}</caption>
      <thead className="text-xs text-muted"><tr><th className="py-1 pr-3">Asset</th><th className="pr-3">State</th><th>Power</th></tr></thead>
      <tbody className="divide-y divide-line">
        {rows.map(([a, st, p]) => (
          <tr key={a}><td className="py-1.5 pr-3">{a}</td>
            <td className={clsx("pr-3", /shed|lost/.test(st) && "font-semibold text-risk")}>{st}</td>
            <td className="num">{p}</td></tr>
        ))}
      </tbody>
    </table>
  );
}

/** The optional 3D view of a run (Plan 8 Task 5). One playhead drives the scrubber, the heads-up display, the table and
 *  the 3D scene; on/off states snap at step boundaries, power values blend between steps. Nothing is shown only in 3D. */
export function SpatialView({ steps, note, initialStep = 40 }: { steps: StepPayload[]; note?: string; initialStep?: number }) {
  const [store] = useState(() => createPlayhead({ t: initialStep }));
  const ph = usePlayhead(store);
  const [twoDOnly, setTwoDOnly] = useTwoDOnly();
  const can = useCan3D(twoDOnly);
  const [contextLost, setContextLost] = useState(false);
  const [table, setTable] = useState(false);
  const [selected, setSelected] = useState<string | undefined>();
  const controls = useRef<CameraControls | null>(null);
  const { resolvedTheme } = useTheme();

  // advance the playhead while playing: speed in steps per second
  useEffect(() => {
    if (!ph.playing) return;
    let last = performance.now(), raf = 0;
    const tick = (now: number) => {
      const t = Math.min(store.get().t + ((now - last) / 1000) * store.get().speed, steps.length - 1);
      last = now;
      store.set({ t, playing: t < steps.length - 1 });
      if (t < steps.length - 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [ph.playing, steps.length, store]);

  const k = Math.min(Math.floor(ph.t), steps.length - 1);
  const record = useMemo(() => sample(steps, ph.t), [steps, ph.t]);
  const state = useMemo(() => encode(record, { peakKw: PEAK_KW, tenantIds: TENANTS }), [record]);
  const discrete = useMemo(() => encode(steps[k].record, { peakKw: PEAK_KW, tenantIds: TENANTS }), [steps, k]);
  const announce = `${hhmm(k)}: ${discrete.blackout ? "blackout" : discrete.islanded ? "islanded" : "grid connected"}` +
    (discrete.shedTenants.length ? `, ${discrete.shedTenants.join(" and ")} shed` : "");
  const show3D = can.ok && !contextLost;
  const goTo = (id: string) => {
    const s = shot(id);
    controls.current?.setLookAt(...s.position, ...s.target, !can.reduced);
  };

  return (
    <div className="space-y-4">
      {note && (
        <p className="flex flex-wrap items-center gap-2 rounded-lg border border-line bg-surface-2 px-3 py-2 text-xs text-muted">
          <Provenance kind="synthetic" /> {note}
        </p>
      )}
      <div className="grid gap-4 xl:grid-cols-[1fr_320px]">
        <Card className="overflow-hidden">
          {show3D ? (
            <div role="img" aria-label={summary(k, record, discrete)} className="relative h-[520px] w-full">
              <ParkCanvas plan={SITE} state={state} register="operator" playing={ph.playing} selected={selected}
                onSelect={setSelected} clock={() => store.get().t} controls={controls}
                onContextLost={() => setContextLost(true)} dark={resolvedTheme === "dark"} />
            </div>
          ) : (
            <div className="space-y-3 p-5">
              <p role="note" className="text-sm text-muted">
                The 3D view is off ({contextLost ? "the graphics context was lost" : !can.webgl ? "this browser has no WebGL2"
                  : can.reduced ? "reduced motion is on" : "2D only is on"}). The table below shows the same state.
              </p>
              <StateTable k={k} r={record} s={discrete} />
            </div>
          )}
          <div className="space-y-3 border-t border-line p-4">
            <div className="flex flex-wrap items-center gap-3">
              <Button size="sm" variant="outline" aria-label={ph.playing ? "Pause" : "Play"}
                onClick={() => store.set({ playing: !ph.playing, t: ph.t >= steps.length - 1 ? 0 : ph.t })}>
                {ph.playing ? <Pause className="size-4" aria-hidden /> : <Play className="size-4" aria-hidden />}
              </Button>
              <label className="flex flex-1 items-center gap-3 text-sm">
                <span className="num w-12">{hhmm(k)}</span>
                <input type="range" min={0} max={steps.length - 1} step={1} value={k} aria-label="Time of day"
                  aria-valuetext={hhmm(k)} className="flex-1 accent-[var(--accent)]"
                  onChange={(e) => store.set({ t: Number(e.target.value), playing: false })} />
              </label>
              <div role="group" aria-label="Speed" className="flex gap-1">
                {SPEEDS.map((s) => (
                  <button key={s} aria-pressed={ph.speed === s} onClick={() => store.set({ speed: s })}
                    className={clsx("h-8 rounded-md px-2 text-xs", ph.speed === s ? "bg-accent-soft font-semibold text-accent" : "text-muted hover:bg-surface-2")}>
                    {s}×</button>
                ))}
              </div>
            </div>
            {show3D && (
              <div role="group" aria-label="Camera presets" className="flex flex-wrap gap-1.5">
                {PRESETS.map((p) => <Button key={p.id} size="sm" variant="ghost" onClick={() => goTo(p.id)}>{p.label}</Button>)}
              </div>
            )}
            <div className="flex flex-wrap gap-4 text-xs">
              <label className="flex items-center gap-2"><input type="checkbox" checked={twoDOnly}
                onChange={(e) => setTwoDOnly(e.target.checked)} /> 2D only</label>
              {show3D && (
                <button aria-pressed={table} onClick={() => setTable(!table)} className="font-semibold text-accent hover:underline">
                  {table ? "Hide table" : "View as table"}</button>
              )}
            </div>
          </div>
        </Card>

        <Card as="section" className="space-y-4 p-5" aria-labelledby="hud-title">
          <section role="region" aria-label="Park state" className="space-y-4">
            <div>
              <Eyebrow>Park state</Eyebrow>
              <p id="hud-title" className="num mt-1 text-2xl font-semibold">{hhmm(k)}</p>
            </div>
            {(discrete.islanded || discrete.blackout) && (
              <p className={clsx("rounded-lg px-3 py-2 text-sm font-semibold",
                discrete.blackout ? "bg-danger-soft text-danger" : "bg-risk-soft text-risk")}>
                {discrete.blackout ? "Blackout: no supply" : "Grid lost: the park is islanded"}</p>
            )}
            <dl className="grid grid-cols-2 gap-x-3 gap-y-2 text-sm">
              <dt className="text-muted">Battery</dt>
              <dd className="num">{Math.round(record.soc * 100)}% · {state.batteryMode === "idle" ? "idle" : kw(record.battery_kw)}</dd>
              <dt className="text-muted">Solar</dt><dd className="num">{kw(record.pv_used_kw)}</dd>
              <dt className="text-muted">Grid</dt>
              <dd className="num">{discrete.islanded ? "islanded" : kw(record.grid_import_kw - record.grid_export_kw)}</dd>
              <dt className="text-muted">Gensets</dt><dd className="num">{discrete.gensetsRunning} running</dd>
              <dt className="text-muted">Load</dt><dd className="num">{kw(record.load_kw)}</dd>
            </dl>
            {discrete.shedTenants.length > 0 && (
              <ul className="space-y-1 text-sm">
                {discrete.shedTenants.map((t) => (
                  <li key={t} className="flex items-center gap-2 font-semibold text-risk">
                    <span aria-hidden className="size-2 rotate-45 bg-alert" />
                    {t} shed ({kw(steps[k].record.shed_by_tenant[TENANTS.indexOf(t)])})
                  </li>
                ))}
              </ul>
            )}
            <div className="text-sm">
              <Eyebrow>Why</Eyebrow>
              <ul className="mt-1 list-disc space-y-1 pl-4 text-muted">
                {steps[k].explanation.map((e) => <li key={e}>{e}</li>)}
              </ul>
            </div>
            {selected && (
              <p className="text-sm">Selected: <b>{NAMES[selected] ?? selected}</b>{" "}
                <button className="text-xs text-accent underline" onClick={() => setSelected(undefined)}>clear</button></p>
            )}
          </section>
          <p aria-live="polite" className="sr-only">{announce}</p>
        </Card>
      </div>
      {show3D && table && <Card className="p-5"><StateTable k={k} r={record} s={discrete} /></Card>}
    </div>
  );
}
