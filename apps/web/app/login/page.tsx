"use client";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { Button, Card, ErrorState } from "@/components/ui";
import { post } from "@/lib/api";
import type { Role } from "@/lib/queries";

const ACCOUNTS: { role: Role; label: string; can: string }[] = [
  { role: "viewer", label: "Viewer", can: "Read every screen." },
  { role: "operator", label: "Operator", can: "Run days and live sessions, request changes." },
  { role: "approver", label: "Approver", can: "Approve or reject requests made by someone else." },
];

function Login() {
  const router = useRouter();
  const params = useSearchParams();
  const [busy, setBusy] = useState<Role | null>(null);
  const [error, setError] = useState<unknown>(null);
  const next = params.get("next");
  const suggested = params.get("as");
  const signIn = async (role: Role) => {
    setBusy(role); setError(null);
    try {
      await post("/api/auth/login", { email: `${role}@gridlens.local` });
      router.replace(next && next.startsWith("/") && !next.startsWith("//") ? next : "/");
    } catch (e) { setError(e); setBusy(null); }
  };
  return (
    <main id="main" className="mx-auto flex min-h-screen max-w-md flex-col justify-center gap-6 p-6">
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">GridLens</p>
        <h1 className="display mt-1 text-3xl font-semibold">Sign in to the demo</h1>
        <p className="mt-2 text-sm text-muted">
          Local demo accounts — no passwords. A real deployment would use the company&apos;s single sign-on.
        </p>
      </div>
      <Card className="divide-y divide-line">
        {ACCOUNTS.map((a) => (
          <div key={a.role} className="flex items-center justify-between gap-4 p-4">
            <div>
              <p className="font-medium">{a.label}</p>
              <p className="text-sm text-muted">{a.can}</p>
            </div>
            <Button variant={suggested === a.role ? "primary" : "outline"} busy={busy === a.role}
              disabled={busy !== null} onClick={() => signIn(a.role)}>{a.label}</Button>
          </div>
        ))}
      </Card>
      {error != null && <ErrorState error={error} />}
    </main>
  );
}

export default function LoginPage() {
  return <Suspense><Login /></Suspense>;
}
