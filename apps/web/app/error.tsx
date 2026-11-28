"use client";
import { Crash } from "@/components/crash";

export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <Crash error={error} reset={reset} />;
}
