"use client";
import { useQuery } from "@tanstack/react-query";
import { Card, Empty, Loading, PageHeader, QueryError, Status } from "@/components/ui";
import { api } from "@/lib/api";

type Study = { run_id: string; study: string; status: string; headline: string | null; metrics: unknown };

export default function BenchmarksPage() {
  const q = useQuery({ queryKey: ["studies"], queryFn: () => api<Study[]>("/api/studies") });
  return (
    <>
      <PageHeader eyebrow="Evidence" title="Benchmarks">
        Study results come from the study registry and each run&apos;s committed metrics, never typed by hand.
      </PageHeader>
      <Card className="p-5">
        <QueryError q={q} what="studies" />
        {q.isPending && <Loading label="Loading studies" />}
        {q.data?.length === 0 && (
          <Empty title="No study runs yet">The studies (Plan 5) run once the simulator and controllers exist.</Empty>
        )}
        <ul className="divide-y divide-line">
          {q.data?.map((s) => (
            <li key={s.run_id} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <div><p className="font-medium">{s.study} · <span className="num text-sm">{s.run_id}</span></p>
                <p className="text-sm text-muted">{s.headline ?? "Not reviewed yet"}</p></div>
              <Status value={s.status} />
            </li>
          ))}
        </ul>
      </Card>
    </>
  );
}
