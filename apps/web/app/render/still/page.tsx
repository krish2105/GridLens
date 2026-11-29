"use client";
import dynamic from "next/dynamic";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo } from "react";
import { demoRun } from "@/scene/demo-run";
import { encode } from "@/scene/encodings";
import plan from "@/scene/siteplan.json";
import type { SitePlan } from "@/scene/types";

const ParkCanvas = dynamic(() => import("@/scene/park-canvas"), { ssr: false });
const SITE = plan as SitePlan;
const ENABLED = process.env.NODE_ENV !== "production" || process.env.NEXT_PUBLIC_ENABLE_STILLS === "1";

/** Still export (Plan 8 Task 8): renders one named shot at an exact pixel size for the deck, report and posters.
 *  Development builds only. Save with the browser's "Save image" or a Playwright screenshot of the canvas. */
function Still() {
  const q = useSearchParams();
  const w = Number(q.get("w") ?? 1600), h = Number(q.get("h") ?? 900), step = Number(q.get("step") ?? 40);
  const register = q.get("register") === "operator" ? "operator" : "marketing";
  const state = useMemo(() => {
    const run = demoRun();
    return encode(run[Math.min(Math.max(step, 0), run.length - 1)].record,
      { peakKw: 1000, tenantIds: SITE.tenants.map((t) => t.id) });
  }, [step]);
  const transparent = q.get("bg") === "transparent";
  // a transparent export: clear the page colour and the aurora, so the capture keeps the alpha channel
  useEffect(() => {
    if (!transparent) return;
    document.documentElement.style.background = "transparent";
    document.querySelector<HTMLElement>(".aurora")?.style.setProperty("display", "none");
  }, [transparent]);
  if (!ENABLED) return <p className="p-6">The still export is available in development builds only.</p>;
  return (
    <div style={{ width: w, height: h }}>
      <ParkCanvas plan={SITE} state={state} register={register} initialShot={q.get("shot") ?? "park"} still preserve
        clock={() => step} dpr={[1, 1]} background={!transparent} dark={q.get("theme") === "dark"}
        ground={q.get("ground") !== "slab"} zoom={Number(q.get("zoom") ?? 4)} />
    </div>
  );
}

export default function StillPage() {
  return <Suspense><Still /></Suspense>;
}
