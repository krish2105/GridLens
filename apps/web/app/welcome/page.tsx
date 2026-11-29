import { ArrowRight, BatteryCharging, ShieldCheck, Zap } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Hero3D } from "@/components/hero-3d";

export const metadata: Metadata = {
  title: "GridLens — AI energy management for industrial-park microgrids",
  description: "Forecasts, scheduling and control for an industrial-park microgrid, with a person approving every change.",
};

// Draft copy: Gagandeep writes the final landing copy (Plan 4 Task 10), tying each benefit to a study result.
const BENEFITS = [
  { icon: Zap, title: "Plans every 15 minutes", text: "Load and solar forecasts drive the battery, the diesel units and the production schedule together." },
  { icon: BatteryCharging, title: "Rides through a grid outage", text: "When the grid is lost the park islands, critical tenants stay supplied, and every shed is logged with its reason." },
  { icon: ShieldCheck, title: "A person approves every change", text: "Changes that affect tenants need a second person. The copilot explains and proposes; it never acts." },
];

export default function WelcomePage() {
  return (
    <main id="main">
      <section className="relative min-h-[88vh] overflow-hidden bg-bg-deep">
        <Hero3D />
        <div className="pointer-events-none absolute inset-y-0 left-0 w-full bg-gradient-to-r from-bg via-bg/85 to-transparent md:w-3/5" />
        <div className="relative mx-auto flex min-h-[88vh] max-w-7xl flex-col justify-center px-6 py-24">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">GridLens · course prototype</p>
          <h1 className="display mt-3 max-w-xl text-4xl font-semibold leading-tight md:text-6xl">
            Energy management for an industrial park, step by step.
          </h1>
          <p className="mt-5 max-w-lg text-lg text-muted">
            Forecasts, scheduling and control for a microgrid of factories, solar, a battery and diesel units — with a
            person approving every change that affects a tenant.
          </p>
          <div className="pointer-events-auto mt-8 flex flex-wrap gap-3">
            <Link href="/login" className="inline-flex h-11 items-center gap-2 rounded-lg bg-accent px-5 font-medium text-accent-ink hover:brightness-110">
              Try the live demo <ArrowRight className="size-4" aria-hidden />
            </Link>
            <Link href="/about" className="inline-flex h-11 items-center rounded-lg border border-line-strong bg-surface px-5 font-medium hover:bg-surface-2">
              How it works
            </Link>
          </div>
          <p className="mt-6 text-xs text-muted">Concept render of a fictional park, not a real installation.</p>
        </div>
      </section>
      <section className="mx-auto grid max-w-7xl gap-4 px-6 py-16 md:grid-cols-3">
        {BENEFITS.map((b) => (
          <div key={b.title} className="card p-6">
            <b.icon className="size-5 text-accent" aria-hidden />
            <h2 className="mt-3 font-semibold">{b.title}</h2>
            <p className="mt-2 text-sm text-muted">{b.text}</p>
          </div>
        ))}
      </section>
    </main>
  );
}
