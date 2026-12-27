import { openLoop, usedIn, type Voyage } from "@/lib/shift-high/voyage";

/** What a planet has been to a team, in the same words on the map and in the list. `now` is null outside the loop being flown. DRAFT */
export function planetUse(team: Voyage, n: number): { now: string | null; ever: string; used: boolean } {
  const count = usedIn(team, n).length;
  return {
    now: openLoop(team)?.planets.includes(n) ? "อยู่ในรอบนี้" : null,
    ever: count > 0 ? `ใช้แล้ว ${count} รอบ` : "ยังไม่เคยใช้",
    used: count > 0,
  };
}
