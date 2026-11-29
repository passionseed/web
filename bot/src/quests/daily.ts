import { QuestDbError, QuestError, type QuestApi } from "./api";

/**
 * The daily fact DM and the reviewer alerts (20261130120000_shift_quest_social).
 *
 * Founder decision 2026-11-29 ("A"): once a day, at 19:00 Bangkok, a student
 * who has not been on the island that day gets one short DM that states
 * island facts (lanterns lit or students active today, a gift waiting at the
 * team's tree, teammates who wrote today) and one Link button to the island.
 * It is on by default and turns off in one tap on the island or in /settings.
 * It never asks a question, names nobody and never counts the student's own
 * days (safeguarding section 4: broadcast only). Who gets one, when and how
 * often is decided by the database (shift_quest_enqueue_daily and
 * shift_quest_outbox_claim); the bot calls the enqueue once a minute and
 * sends what the claim hands it. The words live in DAILY_DM (./copy).
 *
 * The reviewer alerts: review_needed posts and the 09:00 overdue post
 * (shift_quest_enqueue_review_overdue) ping the reviewer role and the
 * reviewers, read at send time (shift_quest_reviewer_pings).
 *
 * The schema version does not move for this file: a database without it
 * answers SQLSTATE 42883 (undefined function), which reads as "not yet".
 */

/** SQLSTATE of a function that does not exist yet (the migration is not applied). */
const UNDEFINED_FUNCTION = "42883";

/** Whether an error says the function is missing (an older database), not that a call failed. */
export function missingFunction(error: unknown): boolean {
  return error instanceof QuestDbError && error.sqlstate === UNDEFINED_FUNCTION;
}

/** The SQLSTATE or the refusal's code only: never a database message. */
function failureCode(error: unknown): string {
  if (error instanceof QuestDbError) return `SQLSTATE ${error.sqlstate}`;
  if (error instanceof QuestError) return `sq:${error.code}`;
  return "unknown";
}

/**
 * The delivery loop's minute step for this file: queues today's daily DMs
 * and the overdue post when they are due. The database checks the hour, the
 * switch and the season first, so most minutes queue nothing. Never throws:
 * a failure (or an older database) never holds back the deliveries; it is
 * logged when its reason changes, not every minute.
 */
export function socialStep(api: QuestApi, log: (line: string) => void = console.error): () => Promise<void> {
  let problem: string | null = null;
  return async () => {
    let reason: string | null = null;
    for (const fn of ["shift_quest_enqueue_daily", "shift_quest_enqueue_review_overdue"]) {
      try {
        await api.call<number>(fn);
      } catch (error) {
        if (!missingFunction(error)) reason = `${fn} ${failureCode(error)}`;
      }
    }
    if (reason && reason !== problem) log(`[shift-quests] daily DMs or overdue post not queued this minute: ${reason}`);
    problem = reason;
  };
}

/** Who a staff review post pings: a role and up to 10 staff members. Empty when nothing is set. */
export interface ReviewerPings {
  roleId: string | null;
  userIds: string[];
}

const SNOWFLAKE = /^\d{15,22}$/;
const NO_PINGS: ReviewerPings = { roleId: null, userIds: [] };

/** shift_quest_reviewer_pings' answer, checked: only snowflakes pass, at most 10 users. */
export function reviewerPingsFrom(raw: unknown): ReviewerPings {
  if (!raw || typeof raw !== "object") return NO_PINGS;
  const r = raw as Record<string, unknown>;
  const roleId = typeof r.role_id === "string" && SNOWFLAKE.test(r.role_id) ? r.role_id : null;
  const userIds = Array.isArray(r.user_ids)
    ? [...new Set(r.user_ids.filter((id): id is string => typeof id === "string" && SNOWFLAKE.test(id)))].slice(0, 10)
    : [];
  return { roleId, userIds };
}

/** Read at send time; a failed read (or an older database) pings nobody, and the post still goes. */
export async function readReviewerPings(api: QuestApi): Promise<ReviewerPings> {
  try {
    return reviewerPingsFrom(await api.call<unknown>("shift_quest_reviewer_pings"));
  } catch {
    return NO_PINGS;
  }
}

/** What /settings needs from shift_quest_daily_state: the switch and the student's choice. */
export interface DailySetting {
  /** settings.reminders_enabled: off pauses every daily DM. */
  enabled: boolean;
  /** On unless the student turned it off. */
  dm: boolean;
  /** The Bangkok hour it goes out, or null when the database says something else. */
  hour: number | null;
}

/** shift_quest_daily_state's answer (or shift_quest_daily_set's) as a DailySetting; null for staff or a bad shape. */
export function dailySettingFrom(raw: unknown): DailySetting | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.dm !== "boolean") return null;
  const hour = Number(r.hour);
  return { enabled: r.enabled === true, dm: r.dm, hour: Number.isInteger(hour) && hour >= 0 && hour <= 23 ? hour : null };
}

/**
 * The /settings line's facts for one person, or null when there is no line:
 * staff (the database sends staff nothing), a database without the daily DM,
 * or a read that failed. A failed read never fails /settings.
 */
export async function readDailySetting(api: QuestApi, userId: string, roles: readonly string[]): Promise<DailySetting | null> {
  if (roles.length) return null;
  try {
    return dailySettingFrom(await api.call<unknown>("shift_quest_daily_state", userId));
  } catch {
    return null;
  }
}
