import type { Metadata } from "next";
import { Card, PageHeader } from "@/components/ui";

export const metadata: Metadata = { title: "About" };

export default function AboutPage() {
  return (
    <>
      <PageHeader eyebrow="About" title="GridLens">
        AI energy management for industrial-park microgrids: a course prototype by Group 2, S P Jain, Dubai.
      </PageHeader>
      <Card className="space-y-3 p-6 text-sm leading-relaxed">
        <p>Every number on these screens carries its provenance: observed, simulated or assumed. The park, its tenants and
          its jobs are simulated; the industrial load and the weather are observed public data.</p>
        <p>The demo sign-in has no passwords and is for local use only. A change that affects tenants always needs a
          second person&apos;s approval, and the copilot can only propose, never act.</p>
        <p>The core code was built with a GenAI coding assistant and reviewed by the team; see the course&apos;s AI-use
          statement and prompt log.</p>
      </Card>
    </>
  );
}
