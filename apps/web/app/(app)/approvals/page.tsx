"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { RoleNote } from "@/components/role-note";
import { Button, Card, Empty, KV, Loading, Mono, PageHeader, QueryError, Status, TableScroll } from "@/components/ui";
import { api, post } from "@/lib/api";
import { dateTime, short } from "@/lib/format";
import { useMe } from "@/lib/queries";

type Request = {
  id: string; kind: "job_schedule" | "battery_override"; payload: Record<string, unknown>; payload_hash: string;
  reason: string; status: string; requested_by: string; decided_by: string | null; created_at: string; expires_at: string;
};

const KIND = { job_schedule: "Moved production schedule", battery_override: "Battery override" } as const;

function NewRequest() {
  const qc = useQueryClient();
  const [reason, setReason] = useState("");
  const create = useMutation({
    mutationFn: () => post<Request>("/api/requests", {
      kind: "job_schedule", reason,
      payload: { site: "demo", date: "2018-11-05", schedule: { "T2-J1": 60 } },
    }),
    onSuccess: () => { setReason(""); qc.invalidateQueries({ queryKey: ["requests"] }); },
  });
  return (
    <form className="flex flex-wrap items-end gap-3" onSubmit={(e) => { e.preventDefault(); create.mutate(); }}>
      <label className="flex min-w-64 flex-1 flex-col gap-1 text-sm">
        <span className="font-medium">Reason for moving job T2-J1 to step 60</span>
        <input value={reason} onChange={(e) => setReason(e.target.value)} required minLength={3}
          className="h-10 rounded-lg border border-line-strong bg-surface px-3" placeholder="e.g. avoid the evening peak" />
      </label>
      <Button type="submit" busy={create.isPending}>Request approval</Button>
      {create.error && <p role="alert" className="w-full text-sm text-danger">{String((create.error as Error).message)}</p>}
    </form>
  );
}

export default function ApprovalsPage() {
  const me = useMe();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["requests"], queryFn: () => api<Request[]>("/api/requests") });
  const decide = useMutation({
    mutationFn: (v: { id: string; hash: string; approve: boolean }) =>
      post<Request>(`/api/requests/${v.id}/${v.approve ? "approve" : "reject"}`, { payload_hash: v.hash }),
    onSettled: () => qc.invalidateQueries({ queryKey: ["requests"] }),
  });
  const role = me.data?.role;
  return (
    <>
      <PageHeader eyebrow="Oversight" title="Approvals">
        A change that affects tenants needs a second person: the requester cannot approve, and the approver approves the
        exact payload shown here (it is bound to its hash and expires after two hours).
      </PageHeader>
      <div className="space-y-4">
        <Card className="space-y-3 p-5">
          <h2 className="font-semibold">Request a change</h2>
          {role === "operator" ? <NewRequest /> : <RoleNote role={role} need="operator" action="request a change" />}
        </Card>
        <Card className="p-5">
          <h2 className="mb-3 font-semibold">Requests in this workspace</h2>
          <QueryError q={q} what="requests" />
          {q.isPending && <Loading label="Loading requests" />}
          {q.data?.length === 0 && <Empty title="No requests yet">Requests made by operators appear here for approval.</Empty>}
          {q.data && q.data.length > 0 && (
            <TableScroll label="Requests" min={720}>
              <table className="w-full text-left text-sm">
                <thead className="text-xs text-muted">
                  <tr><th className="py-2 pr-3">Request</th><th className="pr-3">Payload</th><th className="pr-3">Status</th><th>Decision</th></tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {q.data.map((r) => (
                    <tr key={r.id} className="align-top">
                      <td className="py-3 pr-3">
                        <p className="font-medium">{KIND[r.kind]}</p>
                        <p className="text-muted">{r.reason}</p>
                        <p className="text-xs text-muted">by {r.requested_by}, {dateTime(r.created_at)}</p>
                      </td>
                      <td className="py-3 pr-3">
                        <pre className="num max-w-xs overflow-x-auto rounded bg-surface-2 p-2 text-[11px]">{JSON.stringify(r.payload, null, 1)}</pre>
                        <KV items={[["Hash", <Mono key="h">{short(r.payload_hash, 12)}</Mono>]]} />
                      </td>
                      <td className="py-3 pr-3"><Status value={r.status} /></td>
                      <td className="py-3">
                        {r.status !== "pending" ? <span className="text-muted">{r.decided_by ?? "—"}</span>
                          : role === "approver" && r.requested_by !== me.data?.email ? (
                            <div className="flex gap-2">
                              <Button size="sm" busy={decide.isPending && decide.variables?.id === r.id && decide.variables.approve}
                                onClick={() => decide.mutate({ id: r.id, hash: r.payload_hash, approve: true })}>Approve</Button>
                              <Button size="sm" variant="danger"
                                onClick={() => decide.mutate({ id: r.id, hash: r.payload_hash, approve: false })}>Reject</Button>
                            </div>
                          ) : <RoleNote role={role} need="approver" action="decide a request" />}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </TableScroll>
          )}
          {decide.error && <p role="alert" className="mt-3 text-sm text-danger">{String((decide.error as Error).message)}</p>}
        </Card>
      </div>
    </>
  );
}
