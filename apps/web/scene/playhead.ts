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
