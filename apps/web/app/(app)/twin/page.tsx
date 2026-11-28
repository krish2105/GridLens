"use client";
import { useMemo } from "react";
import { SpatialView } from "@/components/spatial-view";
import { PageHeader } from "@/components/ui";
import { DEMO_NOTE, demoRun } from "@/scene/demo-run";

export default function TwinPage() {
  const steps = useMemo(() => demoRun(), []);
  return (
    <>
      <PageHeader eyebrow="Operations" title="Spatial twin">
        The park in 3D, replaying a day step by step: power flows sized by kW, battery charge, shed tenants and the
        islanded grid. It sits beside the 2D screens; everything here is also in the table and the heads-up display.
      </PageHeader>
      <SpatialView steps={steps} note={DEMO_NOTE} />
    </>
  );
}
