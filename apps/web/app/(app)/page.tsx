import type { Metadata } from "next";
import Link from "next/link";
import { Card, Empty, PageHeader } from "@/components/ui";

export const metadata: Metadata = { title: "Live" };

export default function LivePage() {
  return (
    <>
      <PageHeader eyebrow="Operations" title="Live">
        One simulated 15-minute step per tick, with stress-test events from the audience.
      </PageHeader>
      <Card className="p-6">
        <Empty title="Live sessions are not available yet">
          They start once the simulator and controllers exist (Plans 2 and 3) and the API serves live sessions
          (Plan 4 Task 2). Until then, the <Link className="font-medium text-accent underline" href="/twin">Spatial twin</Link> replays
          a synthetic demo day.
        </Empty>
      </Card>
    </>
  );
}
