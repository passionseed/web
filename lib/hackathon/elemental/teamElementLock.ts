import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";

/**
 * True once a team may no longer change its own element (facts.ts
 * teamElementLocksAt, Fri 4 Dec 18:00 Bangkok, when the island import runs).
 * After that only staff change it (founder decision 2026-11-30).
 */
export function teamElementLocked(now: number = Date.now()): boolean {
  return now >= Date.parse(ELEMENTAL.teamElementLocksAt);
}
