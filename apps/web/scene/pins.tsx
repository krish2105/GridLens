"use client";
import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import * as THREE from "three";
import type { SceneState } from "./encodings";
import type { SitePlan, StepRecord } from "./types";

type Tone = "accent" | "alert" | "fault";
export type PinSpec = { id: string; at: [number, number, number]; label: string; value: string; tone: Tone };
const COLOR: Record<Tone, string> = { accent: "var(--accent)", alert: "var(--alert)", fault: "var(--danger)" };
const kw = (v: number) => `${Math.round(Math.abs(v))} kW`;

/** Tags on solar, battery, gensets and grid (and any shed tenant), lifted to different heights so they never overlap. */
export function pinSpecs(plan: SitePlan, r: StepRecord, state: SceneState): PinSpec[] {
  const roof = plan.tenants[2].building, b = plan.battery.box, g = plan.gensets[0].box, s = plan.substation.box;
  const mode = r.battery_kw < -1 ? "charging" : r.battery_kw > 1 ? "discharging" : "idle";
  return [
    { id: "pv", at: [roof.x - 12, roof.h + 12, roof.z], label: "Rooftop solar", value: kw(r.pv_used_kw), tone: "accent" },
    { id: "bess", at: [b.x - 6, 34, b.z], label: "Battery", value: `${Math.round(r.soc * 100)}% · ${mode}`, tone: state.socLow ? "alert" : "accent" },
    { id: "dg", at: [g.x + 4, 20, g.z], label: "Gensets", value: r.diesel_on ? `${r.diesel_on} running` : "off", tone: r.diesel_on ? "alert" : "accent" },
    { id: "grid", at: [s.x, 14, s.z], label: "Grid", value: r.grid_available ? kw(r.grid_import_kw - r.grid_export_kw) : "lost · islanded",
      tone: r.grid_available ? "accent" : "fault" },
    ...plan.tenants.filter((t) => state.shedTenants.includes(t.id)).map((t): PinSpec => ({
      id: `shed-${t.id}`, at: [t.building.x, t.building.h + 10, t.building.z], label: `${t.id} shed`,
      value: kw(r.shed_by_tenant[plan.tenants.indexOf(t)]), tone: "alert" })),
  ];
}

/** Inside the canvas: projects each pin's 3D point to the screen every frame and moves its DOM tag there (found by
 *  `data-pin="<scope>:<id>"`). Plain DOM tags, not one React root per label, keep every label mounted. */
export function PinTracker({ specs, scope }: { specs: PinSpec[]; scope: string }) {
  const v = useRef(new THREE.Vector3());
  useFrame(({ camera, size }) => {
    for (const s of specs) {
      const el = document.querySelector<HTMLElement>(`[data-pin="${scope}:${s.id}"]`);
      if (!el) continue;
      const p = v.current.set(...s.at).project(camera);
      el.style.opacity = p.z > 1 || p.z < -1 ? "0" : "1";
      el.style.transform = `translate3d(${((p.x + 1) / 2) * size.width}px, ${((1 - p.y) / 2) * size.height}px, 0)`;
    }
  });
  return null;
}

/** Outside the canvas: the tags themselves, anchored by the dot at the bottom of their leader line. Decorative: the same
 *  values are in the page's live readout. */
export function PinLayer({ specs, scope }: { specs: PinSpec[]; scope: string }) {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      {specs.map((s) => {
        const color = COLOR[s.tone];
        return (
          <div key={s.id} data-pin={`${scope}:${s.id}`} className="absolute left-0 top-0 opacity-0 will-change-transform">
            <div className="flex -translate-x-1/2 -translate-y-full flex-col items-center">
              <div className="glass whitespace-nowrap !rounded-lg px-2.5 py-1.5 text-left" style={{ borderColor: color }}>
                <p className="num text-[9px] uppercase tracking-[0.14em]" style={{ color }}>{s.label}</p>
                <p className="num text-[12px] font-medium text-ink">{s.value}</p>
              </div>
              <span className="h-5 w-px" style={{ background: color }} />
              <span className="size-2 rounded-full" style={{ background: color, boxShadow: `0 0 12px ${color}` }} />
            </div>
          </div>
        );
      })}
    </div>
  );
}
