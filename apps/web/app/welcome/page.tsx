import { BatteryCharging, ShieldCheck, Zap } from "lucide-react";
import type { Metadata } from "next";
import { HeroDiorama } from "@/components/hero-diorama";
import { ScrollStory } from "@/components/scroll-story";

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
      <HeroDiorama />
      <ScrollStory />
      <section className="mx-auto grid max-w-7xl gap-4 px-6 py-16 md:grid-cols-3">
        {BENEFITS.map((b) => (
          <div key={b.title} className="card card-hover p-6">
            <b.icon className="size-5 text-accent" aria-hidden />
            <h2 className="mt-3 font-semibold">{b.title}</h2>
            <p className="mt-2 text-sm text-muted">{b.text}</p>
          </div>
        ))}
      </section>
    </main>
  );
}
