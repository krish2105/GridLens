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
type DocWithVT = Document & { startViewTransition?: (cb: () => void) => unknown };

/** Light / dark / system, with a sliding thumb and a lens reveal from the pressed button (RetentionLens). The reveal is
 *  skipped under reduced motion and in browsers without view transitions. */
export function ThemeSwitch() {
  const { theme, setTheme } = useTheme();
  const mounted = useSyncExternalStore(noop, () => true, () => false);
  // the server cannot know the theme: place the thumb only after mount, so the first render matches (no hydration error)
  const at = mounted ? Math.max(0, THEMES.findIndex((t) => t.key === theme)) : 0;
  const pick = (key: string, e: React.MouseEvent<HTMLButtonElement>) => {
    const doc = document as DocWithVT;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!doc.startViewTransition || still) { setTheme(key); return; }
    const r = e.currentTarget.getBoundingClientRect();
    document.documentElement.style.setProperty("--vt-x", `${r.left + r.width / 2}px`);
    document.documentElement.style.setProperty("--vt-y", `${r.top + r.height / 2}px`);
    doc.startViewTransition(() => setTheme(key));
  };
  return (
    <div role="radiogroup" aria-label="Theme"
      className="relative isolate grid grid-cols-3 rounded-full border border-line bg-surface-2 p-1">
      <span aria-hidden className={clsx("absolute inset-y-1 left-1 -z-10 w-[calc((100%-8px)/3)] rounded-full bg-ink shadow",
        "transition-transform duration-[420ms] [transition-timing-function:cubic-bezier(.34,1.36,.44,1)]", !mounted && "opacity-0")}
        style={{ transform: `translateX(${at * 100}%)` }} />
      {THEMES.map((t) => {
        const on = mounted && theme === t.key;
        return (
          <button key={t.key} role="radio" aria-checked={on} aria-label={t.label} title={t.label}
            onClick={(e) => pick(t.key, e)}
            className={clsx("grid h-8 place-items-center rounded-full transition-colors", on ? "text-bg" : "text-muted hover:text-ink")}>
            <t.icon className={clsx("size-4 transition-transform duration-500", on && "-rotate-12 scale-110")} aria-hidden />
          </button>
        );
      })}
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
    <div className="min-h-screen gap-4 p-3 md:grid md:grid-cols-[236px_1fr] md:p-4">
      <aside className="card flex flex-col md:sticky md:top-4 md:h-[calc(100vh-32px)]">
        <div className="flex items-center justify-between gap-2 p-4">
          <Link href="/" className="flex items-center gap-2.5">
            <span aria-hidden className="size-8 rounded-[10px] bg-[conic-gradient(from_200deg,var(--accent),var(--violet),var(--magenta),var(--accent))] shadow-[0_0_18px_-4px_var(--accent)]" />
            <span><strong className="display block text-[17px] leading-tight">GridLens</strong>
              <small className="num text-[11px] text-muted">Park demo</small></span>
          </Link>
        </div>
        <nav aria-label="Main" className="flex gap-1 overflow-x-auto px-2 pb-2 md:flex-col md:overflow-visible">
          {NAV.map((n) => {
            const active = n.href === "/" ? path === "/" : path.startsWith(n.href);
            return (
              <Link key={n.href} href={n.href} aria-current={active ? "page" : undefined}
                className={clsx("flex min-h-10 shrink-0 items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium transition-colors",
                  active ? "bg-surface-2 text-ink shadow-[inset_3px_0_0_var(--accent)]" : "text-muted hover:bg-surface-2 hover:text-ink")}>
                <n.icon className="size-4" aria-hidden /> {n.label}
              </Link>
            );
          })}
        </nav>
        <div className="mt-auto hidden space-y-3 border-t border-line p-4 md:block">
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
        <main id="main" className="mx-auto max-w-7xl px-1 py-4 md:px-4">{children}</main>
      </div>
    </div>
  );
}
