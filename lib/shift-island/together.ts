/**
 * Time together in Discord voice (20261130150000_shift_quest_voice_together),
 * shared by the browser and the server. Pure and client-safe: the database
 * measures and decides; this file only checks the shape of
 * shift_quest_together. Totals only, the viewer's own team only.
 */

/** 15 minutes together in a Bangkok day counts as an active day (the database's shift_quest__together_min_seconds). */
export const TOGETHER_COUNTS_MINUTES = 15;

export interface TogetherState {
  /** The viewer's own minutes together in voice today. */
  todayMinutes: number;
  /** The team's: the longest any active teammate spent together today, the viewer included. */
  teamMinutes: number;
  /** Someone on the viewer's team was counted together in the last 6 minutes: the map's cue on their own plot. */
  live: boolean;
}

const whole = (v: unknown): number | null => (typeof v === "number" && Number.isSafeInteger(v) && v >= 0 ? v : null);

/** shift_quest_together, checked; null for anything else. */
export function togetherFrom(raw: unknown): TogetherState | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const r = raw as Record<string, unknown>;
  const todayMinutes = whole(r.today_minutes);
  const teamMinutes = whole(r.team_minutes);
  if (todayMinutes == null || teamMinutes == null || typeof r.live !== "boolean") return null;
  return { todayMinutes: Math.min(todayMinutes, 1440), teamMinutes: Math.min(Math.max(teamMinutes, todayMinutes), 1440), live: r.live };
}
