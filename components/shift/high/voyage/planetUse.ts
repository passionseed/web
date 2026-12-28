import { openLoop, usedIn, type Voyage } from "@/lib/shift-high/voyage";

/** What a planet has been to a team, in the same words everywhere: one goes to a planet, one does not use it. `now` is null outside the loop being flown. DRAFT */
export function planetUse(team: Voyage, n: number): { now: string | null; ever: string; count: number } {
  const count = usedIn(team, n).length;
  return {
    now: openLoop(team)?.planets.includes(n) ? "อยู่ในรอบนี้" : null,
    ever: count > 0 ? `ไปมาแล้ว ${count} รอบ` : "ยังไม่เคยไป",
    count,
  };
}
