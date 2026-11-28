"use client";
import dynamic from "next/dynamic";
import { useEffect, useMemo, useRef, useState } from "react";
import { demoRun } from "@/scene/demo-run";
import { encode } from "@/scene/encodings";
import { sample } from "@/scene/playhead";
import { useCan3D } from "@/scene/scene-loader";
import plan from "@/scene/siteplan.json";
import type { SitePlan } from "@/scene/types";

const ParkCanvas = dynamic(() => import("@/scene/park-canvas"), { ssr: false });
const SITE = plan as SitePlan;
const TENANTS = SITE.tenants.map((t) => t.id);
export const POSTER_ALT = "Concept render of a fictional park, not a real installation";

/** Landing hero (Plan 8 Task 7): the poster is the first paint; the 3D park (marketing register, a slow time-lapse of
 *  the demo day with a gentle camera drift) fades in over it only when motion is allowed, WebGL works, the hero is on
 *  screen and the tab is visible. */
export function Hero3D() {
  const { ok } = useCan3D();
  const box = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  const [t, setT] = useState(40);
  const steps = useMemo(() => demoRun(), []);

  useEffect(() => {
    if (!ok || !box.current) return;
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting && document.visibilityState === "visible"));
    io.observe(box.current);
    const onVis = () => setVisible(document.visibilityState === "visible");
    document.addEventListener("visibilitychange", onVis);
    return () => { io.disconnect(); document.removeEventListener("visibilitychange", onVis); };
  }, [ok]);

  // the time-lapse: about two steps (30 simulated minutes) a second, looping over the day
  useEffect(() => {
    if (!visible) return;
    let raf = 0, last = performance.now();
    const tick = (now: number) => {
      setT((x) => (x + ((now - last) / 1000) * 2) % (steps.length - 1));
      last = now;
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [visible, steps.length]);

  const state = useMemo(() => encode(sample(steps, t), { peakKw: 1000, tenantIds: TENANTS }), [steps, t]);
  return (
    <div ref={box} className="absolute inset-0">
      {/* eslint-disable-next-line @next/next/no-img-element -- a fixed-size poster rendered from our own 3D scene */}
      <img src="/3d/hero-poster.png" alt={POSTER_ALT} width={1600} height={900}
        className="absolute inset-0 size-full object-cover object-right" fetchPriority="high" />
      {ok && visible && (
        <div className="absolute inset-0 animate-[fade_1.2s_ease-out]" aria-hidden>
          <ParkCanvas plan={SITE} state={state} register="marketing" initialShot="hero_left_space" playing drift
            clock={() => t} />
        </div>
      )}
    </div>
  );
}
