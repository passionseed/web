/**
 * What the island home shows about other people (20261130120000_shift_quest_social):
 * which of the student's own waiting quests a mentor has opened, how many
 * peer checks landed on them, how many peers' works wait for a check, and
 * the daily fact DM's switch. Pure and client-safe: it only checks the shape
 * shift_quest_social answers and passes nothing else on (no names, no other
 * member's ids).
 */

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The daily fact DM's state: enabled is the team's switch (reminders_enabled), dm the student's choice. */
export interface DailyState {
  enabled: boolean;
  dm: boolean;
  hour: number | null;
}

export interface SocialState {
  /** The caller's own quests (instance ids) whose waiting submission a mentor opened. */
  seen: string[];
  /** Visible peer checks on the caller's own waiting quests, by instance id. */
  checks: Record<string, number>;
  /** Peer checks that landed on the caller's work today. */
  checkedToday: number;
  /** Peers' works the caller may check now (20 at most). */
  peerWaiting: number;
  /** Null for staff (the database sends staff no daily DM). */
  daily: DailyState | null;
}

function isObject(value: unknown): value is Record<string, unknown> {
  return value != null && typeof value === "object" && !Array.isArray(value);
}

function whole(value: unknown, max: number): number {
  const n = Number(value);
  return Number.isInteger(n) && n >= 0 ? Math.min(n, max) : 0;
}

/** shift_quest_daily_state's (or _daily_set's) answer, checked; null when it is not one. */
export function dailyStateFrom(raw: unknown): DailyState | null {
  if (!isObject(raw) || typeof raw.dm !== "boolean") return null;
  const hour = Number(raw.hour);
  return { enabled: raw.enabled === true, dm: raw.dm, hour: Number.isInteger(hour) && hour >= 0 && hour <= 23 ? hour : null };
}

/** shift_quest_social's answer, checked; null when it is not the promised shape. */
export function socialFrom(raw: unknown): SocialState | null {
  if (!isObject(raw) || !Array.isArray(raw.seen) || !Array.isArray(raw.checks)) return null;
  const checks: Record<string, number> = {};
  for (const row of raw.checks) {
    if (isObject(row) && typeof row.instance_id === "string" && UUID.test(row.instance_id)) {
      const n = whole(row.count, 99);
      if (n > 0) checks[row.instance_id] = n;
    }
  }
  return {
    seen: raw.seen.filter((id): id is string => typeof id === "string" && UUID.test(id)),
    checks,
    checkedToday: whole(raw.checked_today, 99),
    peerWaiting: whole(raw.peer_waiting, 20),
    daily: dailyStateFrom(raw.daily),
  };
}
