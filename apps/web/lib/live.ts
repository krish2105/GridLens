"use client";
import { useEffect, useState } from "react";

export type Step = { k: number; record: Record<string, unknown>; explanation: string[]; actions: unknown[] };
type State = { id: string | null; steps: Step[]; ended: boolean; error: string | null };
const EMPTY: State = { id: null, steps: [], ended: false, error: null };

/** Follows a live session's server-sent events (Plan 4 Task 3): one "step" event per 15-minute step, then "end".
 *  State is keyed by session, so switching sessions starts empty without resetting state inside the effect. */
export function useLive(sessionId: string | null) {
  const [state, setState] = useState<State>(EMPTY);
  useEffect(() => {
    if (!sessionId) return;
    const mine = (s: State): State => (s.id === sessionId ? s : { ...EMPTY, id: sessionId });
    const es = new EventSource(`/api/live/${sessionId}/stream`);
    es.addEventListener("step", (e) =>
      setState((s) => { const m = mine(s); return { ...m, steps: [...m.steps, JSON.parse((e as MessageEvent).data)], error: null }; }));
    es.addEventListener("end", () => { setState((s) => ({ ...mine(s), ended: true })); es.close(); });
    es.onerror = () => setState((s) => ({ ...mine(s), error: "Connection lost; reconnecting…" }));
    return () => es.close();
  }, [sessionId]);
  const current = state.id === sessionId ? state : EMPTY;
  return { steps: current.steps, latest: current.steps.at(-1) ?? null, ended: current.ended, error: current.error };
}
