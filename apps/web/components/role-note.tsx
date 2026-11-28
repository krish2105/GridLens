"use client";
import { useState } from "react";
import { UserRoundCog } from "lucide-react";
import { post } from "@/lib/api";
import type { Role } from "@/lib/queries";

const ARTICLE: Record<Role, string> = { viewer: "a viewer", operator: "an operator", approver: "an approver" };

/**
 * Says, in the page and not only in a tooltip, why a control is off for this role. Every account in the demo workspace
 * is a shared demo account, so it also offers to switch: sign out, sign in with the right role, come back to this page.
 */
export function RoleNote({ role, need, action }: { role: Role | undefined; need: "operator" | "approver"; action: string }) {
  const [busy, setBusy] = useState(false);
  if (!role || role === need) return null;
  const switchAccount = async () => {
    setBusy(true);
    try { await post("/api/auth/logout", {}); } catch { /* already signed out */ }
    const back = window.location.pathname + window.location.search;
    // a full navigation, not a client transition: nothing cached for the old account survives into the new session
    window.location.assign(`/login?next=${encodeURIComponent(back)}&as=${need}`); // eslint-disable-line @next/next/no-location-assign-relative-destination
  };
  return (
    <div role="note" data-testid="role-note" className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-lg border border-line bg-surface-2 px-3 py-2 text-xs text-muted">
      <span>You are signed in as {ARTICLE[role]}. Only {ARTICLE[need]} can {action}.</span>
      <button type="button" onClick={switchAccount} disabled={busy}
        className="inline-flex items-center gap-1.5 font-semibold text-accent underline-offset-2 hover:underline disabled:opacity-60">
        <UserRoundCog className="size-3.5" aria-hidden /> {busy ? "Switching…" : `Switch to the ${need} account`}
      </button>
    </div>
  );
}
