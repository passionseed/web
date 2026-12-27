"use client";

import { useApplyClock } from "./applyClock";

/** The closing date, with the days left counted on the reader's own clock. */
export function DeadlineLine({ className = "" }: { className?: string }) {
  const { deadline } = useApplyClock();
  if (!deadline) return null;
  return <p className={className}>{deadline}</p>;
}
