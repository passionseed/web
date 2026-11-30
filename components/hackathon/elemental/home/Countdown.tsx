"use client";

import { useEffect, useState } from "react";

import { timeLeftTh } from "@/lib/hackathon/elemental/home-phase";

/**
 * Time left until `at`, ticking every 30 seconds. `frozenNow` (the demo)
 * keeps it still. Once `at` passes it shows `doneText`.
 */
export function Countdown({ at, frozenNow, doneText }: { at: string; frozenNow?: string; doneText: string }) {
  const [now, setNow] = useState(() => new Date(frozenNow ?? Date.now()));
  useEffect(() => {
    if (frozenNow) return;
    setNow(new Date());
    const id = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(id);
  }, [frozenNow]);
  const target = new Date(at);
  return <span suppressHydrationWarning>{now >= target ? doneText : timeLeftTh(now, target)}</span>;
}
