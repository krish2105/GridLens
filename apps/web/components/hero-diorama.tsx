"use client";
import { ArrowRight } from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useTheme } from "next-themes";
import { useEffect, useMemo, useRef, useState } from "react";
import { demoRun } from "@/scene/demo-run";
import { encode } from "@/scene/encodings";
import { PinLayer, pinSpecs, PinTracker } from "@/scene/pins";
import { sample } from "@/scene/playhead";
import { useCan3D } from "@/scene/scene-loader";
import plan from "@/scene/siteplan.json";
import type { SitePlan } from "@/scene/types";

const ParkCanvas = dynamic(() => import("@/scene/park-canvas"), { ssr: false });
const SITE = plan as SitePlan;
const TENANTS = SITE.tenants.map((t) => t.id);
export const POSTER_ALT = "Concept render of a fictional park, not a real installation";
const LOOP: [number, number] = [52, 66];                 // 13:00–16:30: the storm, the island and the recovery
const hhmm = (k: number) => `${String(Math.floor(k / 4)).padStart(2, "0")}:${String((k % 4) * 15).padStart(2, "0")}`;
const kw = (v: number) => `${Math.round(Math.abs(v))} kW`;

/** Landing hero: the park as a floating isometric diorama over the aurora. It auto-plays the storm (one step a second)
 *  with labels pinned to the assets and live tiles below, while the camera drifts. Only while on screen; under reduced
 *  motion or without WebGL a poster stands in. Values come from the synthetic demo day and say so. */
export function HeroDiorama() {
  const { ok } = useCan3D();
  const { resolvedTheme } = useTheme();
  const box = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  const [fit, setFit] = useState(3.6);                  // orthographic zoom that fits the island to its stage
  const [t, setT] = useState(54);
  const steps = useMemo(() => demoRun(), []);

  useEffect(() => {
    if (!ok || !box.current) return;
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting));
    io.observe(box.current);
    // the island is about 300 units wide and 170 tall in the isometric view: fill the stage, leaving a small margin
    const ro = new ResizeObserver(([e]) => {
      const { width, height } = e.contentRect;
      setFit(Math.max(1.5, Math.min(width / 300, height / 170)));
    });
    ro.observe(box.current);
    return () => { io.disconnect(); ro.disconnect(); };
  }, [ok]);

  useEffect(() => {
    if (!visible) return;
    let raf = 0, last = performance.now();
    const tick = (now: number) => {
      if (document.visibilityState === "visible") {
        setT((x) => { const n = x + (now - last) / 1000; return n >= LOOP[1] ? LOOP[0] : n; });
      }
      last = now;
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [visible]);

  const r = useMemo(() => sample(steps, t), [steps, t]);
  const state = useMemo(() => encode(r, { peakKw: 1000, tenantIds: TENANTS }), [r]);
  const k = Math.floor(t);
  const discrete = useMemo(() => encode(steps[k].record, { peakKw: 1000, tenantIds: TENANTS }), [steps, k]);
  const dark = resolvedTheme === "dark";
  const pins = useMemo(() => pinSpecs(SITE, r, state), [r, state]);
  const tiles: [string, string, boolean][] = [
    ["Time", hhmm(k), false],
    ["Grid", discrete.islanded ? "islanded" : "connected", discrete.islanded],
    ["Battery", `${Math.round(r.soc * 100)}% · ${r.battery_kw > 1 ? "discharging" : r.battery_kw < -1 ? "charging" : "idle"}`, false],
    ["Tenants shed", discrete.shedTenants.length ? discrete.shedTenants.join(", ") : "none", discrete.shedTenants.length > 0],
  ];

  return (
    <section className="relative flex flex-col items-center px-6 pt-14 text-center md:pt-16">
      <p className="eyebrow">AI operations · industrial-park microgrids</p>
      <h1 className="display mt-3 max-w-4xl text-[clamp(34px,4.4vw,64px)] leading-[1.02]">
        AI runs the park&apos;s energy. People stay in charge.
      </h1>
      <p className="mt-3 max-w-2xl text-base text-muted md:text-lg">
        Forecasts, scheduling and control every 15 minutes — and a copilot that explains each decision but can only
        propose. A person approves every change that affects a tenant.
      </p>
      <div className="relative z-10 mt-5 flex flex-wrap justify-center gap-3">
        <Link href="/login" className="inline-flex h-11 items-center gap-2 rounded-xl bg-ink px-5 font-medium text-bg hover:opacity-90">
          Try the live demo <ArrowRight className="size-4" aria-hidden />
        </Link>
        <Link href="/about" className="inline-flex h-11 items-center rounded-xl border border-line-strong px-5 font-medium hover:bg-surface-2">
          How it works
        </Link>
      </div>

      {/* a tall, full-width stage, so the island is the largest thing on the screen */}
      <div ref={box} className="relative -mt-2 h-[86vh] min-h-[560px] w-screen">
        {ok && visible ? (
          <div className="absolute inset-0 animate-[fade_1s_ease-out]" aria-hidden>
            <ParkCanvas plan={SITE} state={state} register="marketing" initialShot="iso_overview" background={false}
              ground={false} zoom={fit} drift playing clock={() => t} dark={dark}>
              <PinTracker specs={pins} scope="hero" />
            </ParkCanvas>
            <PinLayer specs={pins} scope="hero" />
          </div>
        ) : (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element -- poster rendered from our own 3D scene */}
            <img src="/3d/diorama.png" alt={POSTER_ALT} width={1600} height={900}
              className="absolute inset-0 size-full object-contain dark:hidden" />
            {/* eslint-disable-next-line @next/next/no-img-element -- the dark-theme poster */}
            <img src="/3d/diorama-dark.png" alt={POSTER_ALT} width={1600} height={900}
              className="absolute inset-0 hidden size-full object-contain dark:block" />
          </>
        )}
      </div>

      <section role="region" aria-label="Live readout"
        className="relative z-10 -mt-28 grid w-[min(100%,56rem)] grid-cols-2 gap-3 md:grid-cols-4">
        {tiles.map(([label, value, warn]) => (
          <div key={label} className="glass !rounded-2xl px-4 py-3 text-left">
            <p className="eyebrow">{label}</p>
            <p className={`num mt-1 text-lg font-medium ${warn ? "text-risk" : ""}`}>{value}</p>
          </div>
        ))}
      </section>
      <p className="relative z-10 mb-6 mt-4 text-xs text-muted">Synthetic demo day · {POSTER_ALT.toLowerCase()} · {kw(r.load_kw)} load</p>
    </section>
  );
}
