"use client";
import { Component, type ReactNode, useSyncExternalStore } from "react";

let webgl2: boolean | null = null;
export function hasWebGL2(): boolean {
  if (webgl2 === null) {
    try { webgl2 = !!document.createElement("canvas").getContext("webgl2"); } catch { webgl2 = false; }
  }
  return webgl2;
}

const REDUCED = "(prefers-reduced-motion: reduce)";
const subscribe = (fn: () => void) => {
  const m = window.matchMedia(REDUCED);
  m.addEventListener("change", fn);
  return () => m.removeEventListener("change", fn);
};
/** Can this browser show the 3D view, given WebGL2 and the motion preference? */
export function useCan3D(twoDOnly = false) {
  const reduced = useSyncExternalStore(subscribe, () => window.matchMedia(REDUCED).matches, () => true);
  const gl = useSyncExternalStore(() => () => {}, hasWebGL2, () => false);
  return { ok: gl && !reduced && !twoDOnly, webgl: gl, reduced };
}

class Boundary extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(error: unknown) { console.error(error); }
  render() { return this.state.failed ? this.props.fallback : this.props.children; }
}

/** Renders the 3D children only when WebGL2 works and neither "2D only" nor reduced motion is set; otherwise, or if the
 *  3D view throws, the 2D fallback. */
export function SceneLoader({ fallback, children, twoDOnly = false }:
  { fallback: ReactNode; children: ReactNode; twoDOnly?: boolean }) {
  const { ok } = useCan3D(twoDOnly);
  return ok ? <Boundary fallback={fallback}>{children}</Boundary> : <>{fallback}</>;
}
