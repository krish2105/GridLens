"use client";
import type { CameraControls } from "@react-three/drei";
import { ArrowRight } from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useTheme } from "next-themes";
import { useEffect, useMemo, useRef, useState } from "react";
import { demoRun } from "@/scene/demo-run";
import { encode } from "@/scene/encodings";
import { shot } from "@/scene/park-canvas";
import { sample } from "@/scene/playhead";
import { useCan3D } from "@/scene/scene-loader";
import plan from "@/scene/siteplan.json";
import type { SitePlan } from "@/scene/types";

const ParkCanvas = dynamic(() => import("@/scene/park-canvas"), { ssr: false });
const SITE = plan as SitePlan;
const TENANTS = SITE.tenants.map((t) => t.id);
export const POSTER_ALT = "Concept render of a fictional park, not a real installation";

/** One chapter per screen of scrolling: the playhead step and the camera shot it settles on. */
const CHAPTERS = [
  { t: 30, shot: "hero_left_space", eyebrow: "07:30 · morning", title: null, text: null },
  { t: 44, shot: "pv", eyebrow: "11:00 · solar", title: "The sun charges the battery.",
    text: "Rooftop solar covers part of the load; the surplus charges the battery instead of flowing back to the grid at a low price." },
  { t: 58, shot: "substation", eyebrow: "14:30 · storm", title: "The grid fails. The park keeps running.",
    text: "The park islands on its battery and both diesel units. Only a flexible tenant is shed, and the reason is logged." },
  { t: 74, shot: "battery", eyebrow: "18:30 · evening peak", title: "The battery covers the expensive hour.",
    text: "Forecasts every 15 minutes decide when to charge and when to discharge, so the peak costs less." },
  { t: 88, shot: "park", eyebrow: "22:00 · review", title: "A person approves every change.",
    text: "Changes that affect a tenant need a second person. The copilot explains and proposes; it never acts." },
] as const;

const lerp = (a: number, b: number, f: number) => a + (b - a) * f;
const ease = (f: number) => f * f * (3 - 2 * f);

/** Landing story (Plan 8 Task 7, scroll variant): the 3D park stays pinned while the page scrolls, scrolling moves the
 *  playhead through the synthetic demo day and the camera between shots. Text stays in the page, so it reads and
 *  navigates normally; under reduced motion or without WebGL the poster replaces the 3D view. */
export function ScrollStory() {
  const { ok } = useCan3D();
  const { resolvedTheme } = useTheme();
  const wrap = useRef<HTMLDivElement>(null);
  const controls = useRef<CameraControls | null>(null);
  const [progress, setProgress] = useState(0);              // 0..CHAPTERS.length-1
  const steps = useMemo(() => demoRun(), []);

  useEffect(() => {
    if (!ok) return;
    let raf = 0;
    const read = () => {
      raf = 0;
      const el = wrap.current;
      if (!el) return;
      const span = el.offsetHeight - window.innerHeight;
      const f = span > 0 ? Math.min(Math.max(-el.getBoundingClientRect().top / span, 0), 1) : 0;
      setProgress(f * (CHAPTERS.length - 1));
    };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(read); };
    read();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => { window.removeEventListener("scroll", onScroll); window.removeEventListener("resize", onScroll); cancelAnimationFrame(raf); };
  }, [ok]);

  const i = Math.min(Math.floor(progress), CHAPTERS.length - 2);
  const f = ease(progress - i);
  const a = CHAPTERS[i], b = CHAPTERS[i + 1];
  const t = lerp(a.t, b.t, f);
  const state = useMemo(() => encode(sample(steps, t), { peakKw: 1000, tenantIds: TENANTS }), [steps, t]);

  // the camera follows the scroll between the two chapters' shots
  useEffect(() => {
    const c = controls.current;
    if (!c) return;
    const sa = shot(a.shot), sb = shot(b.shot);
    const p = sa.position.map((v, k) => lerp(v, sb.position[k], f)) as [number, number, number];
    const q = sa.target.map((v, k) => lerp(v, sb.target[k], f)) as [number, number, number];
    c.setLookAt(...p, ...q, false);
  }, [a.shot, b.shot, f]);

  return (
    <div ref={wrap} className="relative" style={{ height: ok ? `${CHAPTERS.length * 100}vh` : undefined }}>
      <div className="sticky top-0 -mb-[100vh] h-screen overflow-hidden" aria-hidden={ok || undefined}>
        {/* eslint-disable-next-line @next/next/no-img-element -- a fixed poster rendered from our own 3D scene */}
        <img src="/3d/hero-poster.png" alt={POSTER_ALT} width={1600} height={900} fetchPriority="high"
          className="absolute inset-0 size-full object-cover object-right dark:hidden" />
        {/* eslint-disable-next-line @next/next/no-img-element -- the dark-theme poster */}
        <img src="/3d/hero-poster-dark.png" alt={POSTER_ALT} width={1600} height={900}
          className="absolute inset-0 hidden size-full object-cover object-right dark:block" />
        {ok && (
          <div className="absolute inset-0 animate-[fade_1.2s_ease-out]">
            <ParkCanvas plan={SITE} state={state} register="marketing" initialShot="hero_left_space" playing
              clock={() => t} controls={controls} dark={resolvedTheme === "dark"} />
          </div>
        )}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-bg via-bg/70 to-transparent md:via-bg/40" />
      </div>

      <div className="relative">
        <section className="flex min-h-screen items-center px-6 md:px-16">
          <div className="max-w-xl">
            <p className="eyebrow">GridLens · course prototype</p>
            <h1 className="display mt-3 text-[clamp(40px,5.4vw,76px)] leading-[1.02]">
              Energy management for an industrial park, step by step.
            </h1>
            <p className="mt-5 max-w-lg text-lg text-muted">
              Forecasts, scheduling and control for a microgrid of factories, solar, a battery and diesel units — with a
              person approving every change that affects a tenant.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/login" className="inline-flex h-11 items-center gap-2 rounded-xl bg-ink px-5 font-medium text-bg hover:opacity-90">
                Try the live demo <ArrowRight className="size-4" aria-hidden />
              </Link>
              <Link href="/about" className="inline-flex h-11 items-center rounded-xl border border-line-strong px-5 font-medium hover:bg-surface-2">
                How it works
              </Link>
            </div>
            <p className="eyebrow mt-8">{ok ? "Scroll to play the day" : CHAPTERS[0].eyebrow}</p>
          </div>
        </section>
        {CHAPTERS.slice(1).map((c, k) => {
          const near = Math.max(0, 1 - Math.abs(progress - (k + 1)) * 1.6);
          return (
            <section key={c.eyebrow} className="flex min-h-screen items-center px-6 md:px-16">
              <div className="card card-hover max-w-md p-7 transition-opacity duration-300"
                style={{ opacity: ok ? 0.35 + 0.65 * near : 1 }}>
                <p className="eyebrow !text-accent">{c.eyebrow}</p>
                <h2 className="display mt-2 text-[clamp(26px,2.6vw,38px)] leading-tight">{c.title}</h2>
                <p className="mt-3 text-muted">{c.text}</p>
              </div>
            </section>
          );
        })}
      </div>
      <p className="pointer-events-none sticky bottom-3 z-10 px-6 text-right text-xs text-muted md:px-16">
        Concept render of a fictional park, not a real installation · synthetic demo day
      </p>
    </div>
  );
}
