"use client";
import "./globals.css";
import { Crash } from "@/components/crash";

export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <html lang="en"><body><Crash error={error} reset={reset} /></body></html>;
}
