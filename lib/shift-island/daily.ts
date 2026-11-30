/**
 * The island's daily line, opens and turnout
 * (20261130100000_shift_quest_island_daily), shared by the browser and the
 * server. Pure and client-safe: the rules live in the database, this file
 * only checks the shapes it answers with.
 *
 * - A daily line is the student's first journal line of the Bangkok day with
 *   at least REFLECTION_MIN_CHARS characters (the roots rule). It earns the
 *   team one gift a day and never grows the tree's stage.
 * - Turnout is the lanterns' count: student-days with a daily line this
 *   season week, staff never counted. Counts only, never a name.
 * - Opens are recorded once per student per Bangkok day when the island page
 *   loads, with where they came from when the link says (`?src=`).
 */

/** Where an open came from, from the page's `?src=`; anything else is recorded as unknown. */
export const OPEN_SOURCES = ["home", "reminder", "link"] as const;
export type OpenSource = (typeof OPEN_SOURCES)[number];

/** The `?src=` value as an open source, or null (missing, repeated or unknown). */
export function openSource(raw: unknown): OpenSource | null {
  return typeof raw === "string" && (OPEN_SOURCES as readonly string[]).includes(raw) ? (raw as OpenSource) : null;
}

/** `?do=today`: the deep link the daily DM and the home-screen icon open, straight to today's line. */
export const DO_TODAY = "today";

/** The lanterns' turnout this season week: student-days with a daily line, out of target. */
export interface IslandTurnout {
  count: number;
  /** Distinct students among them. */
  students: number;
  target: number;
  /** YYYY-MM-DD, Bangkok. */
  from: string;
  to: string;
}

/** shift_quest_island_daily, checked. */
export interface IslandDaily {
  /** The viewer wrote a daily line today. */
  lineToday: boolean;
  /** Distinct Bangkok days the viewer wrote one, ever. */
  lineDays: number;
  /** Null without an active season (or a malformed answer). */
  turnout: IslandTurnout | null;
}

const DATE = /^\d{4}-\d{2}-\d{2}$/;

const whole = (v: unknown): number | null => {
  if (typeof v !== "number" || !Number.isFinite(v)) return null;
  return Math.max(0, Math.floor(v));
};

const record = (raw: unknown): Record<string, unknown> | null =>
  raw && typeof raw === "object" && !Array.isArray(raw) ? (raw as Record<string, unknown>) : null;

/** The turnout part, or null when any field is off. A target of 0 or less never qualifies. */
export function turnoutFrom(raw: unknown): IslandTurnout | null {
  const row = record(raw);
  if (!row) return null;
  const count = whole(row.count);
  const students = whole(row.students);
  const target = whole(row.target);
  const { from, to } = row;
  if (count == null || students == null || target == null || target === 0) return null;
  if (typeof from !== "string" || typeof to !== "string" || !DATE.test(from) || !DATE.test(to)) return null;
  return { count, students: Math.min(students, count), target, from, to };
}

/** The whole daily read, or null when it is not the function's shape. */
export function dailyFrom(raw: unknown): IslandDaily | null {
  const row = record(raw);
  if (!row || typeof row.line_today !== "boolean") return null;
  const lineDays = whole(row.line_days);
  if (lineDays == null) return null;
  return { lineToday: row.line_today, lineDays, turnout: turnoutFrom(row.turnout) };
}

/** shift_quest_admin_island_opens, checked: counts only. */
export interface AdminIslandOpens {
  from: string;
  to: string;
  /** Onboarded, not erased, no staff role. */
  students: number;
  openedAny: number;
  /** Students who opened the island on 4 or more of the days. */
  opened4plus: number;
  /** Students who wrote a daily line on 4 or more of the days. */
  wrote4plus: number;
  days: { day: string; opened: number; wrote: number }[];
}

export function adminOpensFrom(raw: unknown): AdminIslandOpens | null {
  const row = record(raw);
  if (!row || !Array.isArray(row.days)) return null;
  const students = whole(row.students);
  const openedAny = whole(row.opened_any);
  const opened4plus = whole(row.opened_4plus);
  const wrote4plus = whole(row.wrote_4plus);
  const { from, to } = row;
  if (students == null || openedAny == null || opened4plus == null || wrote4plus == null) return null;
  if (typeof from !== "string" || typeof to !== "string") return null;
  const days: AdminIslandOpens["days"] = [];
  for (const item of row.days) {
    const d = record(item);
    const opened = whole(d?.opened);
    const wrote = whole(d?.wrote);
    if (!d || typeof d.day !== "string" || opened == null || wrote == null) return null;
    days.push({ day: d.day, opened, wrote });
  }
  return { from, to, students, openedAny, opened4plus, wrote4plus, days };
}

/** shift_quest_day_gift's gift: {id, options} with at least one option, else null. */
export function dayGiftFrom(raw: unknown): { id: string; options: string[] } | null {
  const gift = record(record(raw)?.gift);
  if (!gift || typeof gift.id !== "string" || !Array.isArray(gift.options)) return null;
  const options = gift.options.filter((o): o is string => typeof o === "string");
  return options.length > 0 ? { id: gift.id, options } : null;
}
