"use client";
import clsx from "clsx";
import { Activity, Box, CheckSquare, Info, LogOut, Monitor, Moon, Sun, Trophy } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { type ReactNode, useEffect, useSyncExternalStore } from "react";
import { ConnectionBanner } from "@/components/connection-banner";
import { SafeBoundary } from "@/components/safe-boundary";
import { ApiError, post } from "@/lib/api";
import { useMe } from "@/lib/queries";

export const NAV = [
  { href: "/", label: "Live", icon: Activity },
  { href: "/twin", label: "Spatial twin", icon: Box },
  { href: "/benchmarks", label: "Benchmarks", icon: Trophy },
  { href: "/approvals", label: "Approvals", icon: CheckSquare },
  { href: "/about", label: "About", icon: Info },
] as const;

const THEMES = [
  { key: "light", label: "Light", icon: Sun },
  { key: "dark", label: "Dark", icon: Moon },
  { key: "system", label: "System", icon: Monitor },
] as const;

const noop = () => () => {};
function ThemeSwitch() {
  const { theme, setTheme } = useTheme();
  const mounted = useSyncExternalStore(noop, () => true, () => false);
  return (
    <div role="radiogroup" aria-label="Theme" className="flex rounded-lg border border-line p-0.5">
      {THEMES.map((t) => (
        <button key={t.key} role="radio" aria-checked={mounted && theme === t.key} aria-label={t.label} title={t.label}
          onClick={() => setTheme(t.key)}
          className={clsx("grid size-8 place-items-center rounded-md",
            mounted && theme === t.key ? "bg-accent-soft text-accent" : "text-muted hover:bg-surface-2")}>
          <t.icon className="size-4" aria-hidden />
        </button>
      ))}
    </div>
  );
}

export function Shell({ children }: { children: ReactNode }) {
  const me = useMe();
  const router = useRouter();
  const path = usePathname();
  useEffect(() => {
    if (me.error instanceof ApiError && me.error.status === 401) {
      router.replace(`/login?next=${encodeURIComponent(path)}`);
    }
  }, [me.error, path, router]);
  const signOut = async () => {
    // a full navigation after sign-out, so no cached data of this account stays in memory
    try { await post("/api/auth/logout", {}); } finally { window.location.assign("/login"); } // eslint-disable-line @next/next/no-location-assign-relative-destination
  };
  return (
    <div className="min-h-screen md:grid md:grid-cols-[220px_1fr]">
      <aside className="border-b border-line bg-surface md:sticky md:top-0 md:h-screen md:border-b-0 md:border-r">
        <div className="flex items-center justify-between gap-2 p-4">
          <Link href="/" className="display text-lg font-semibold">Grid<span className="text-accent">Lens</span></Link>
          <span className="rounded bg-surface-2 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-muted">demo</span>
        </div>
        <nav aria-label="Main" className="flex gap-1 overflow-x-auto px-2 pb-2 md:flex-col md:overflow-visible">
          {NAV.map((n) => {
            const active = n.href === "/" ? path === "/" : path.startsWith(n.href);
            return (
              <Link key={n.href} href={n.href} aria-current={active ? "page" : undefined}
                className={clsx("flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-sm",
                  active ? "bg-accent-soft font-semibold text-accent" : "text-ink hover:bg-surface-2")}>
                <n.icon className="size-4" aria-hidden /> {n.label}
              </Link>
            );
          })}
        </nav>
        <div className="hidden space-y-3 p-4 md:block">
          <ThemeSwitch />
          {me.data && (
            <div className="text-xs text-muted">
              <p>Signed in as <b className="text-ink">{me.data.name}</b> ({me.data.role})</p>
              <button onClick={signOut} className="mt-1 inline-flex items-center gap-1 font-semibold text-accent hover:underline">
                <LogOut className="size-3.5" aria-hidden /> Sign out
              </button>
            </div>
          )}
        </div>
      </aside>
      <div className="min-w-0">
        <SafeBoundary name="connection status"><ConnectionBanner waking={me.isPending} /></SafeBoundary>
        <main id="main" className="mx-auto max-w-7xl p-4 md:p-8">{children}</main>
      </div>
    </div>
  );
}
