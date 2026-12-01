import "server-only";

import { after } from "next/server";

import { QuestDbError, QuestError, type QuestApi } from "@/bot/src/quests/api";
import { adminOpensFrom, dailyFrom, type AdminIslandOpens, type IslandDaily, type OpenSource } from "@/lib/shift-island/daily";

/**
 * The island page's reads and writes for 20261130100000_shift_quest_island_daily.
 * Every one is soft: before the migration (the function is missing), on a
 * refusal or a database error, the page works as it did and the failure is
 * logged once per process as a code, never student text or the Discord id.
 */

const logged = new Set<string>();

function failureCode(error: unknown): string {
  if (error instanceof QuestError) return `sq:${error.code}`;
  if (error instanceof QuestDbError) return `SQLSTATE ${error.sqlstate}`;
  return error instanceof Error ? error.name : "unknown";
}

function logOnce(what: string, code: string): void {
  if (logged.has(what)) return;
  logged.add(what);
  console.error(`[shift-island] ${what} failed: ${code}`);
}

/** Test seam: forget what was logged. */
export function resetDailyLogs(): void {
  logged.clear();
}

/**
 * Records today's open for a ready viewer (shift_quest_island_open), after the
 * response is sent (next/server after), so the page never waits on it and a
 * failure never shows. Outside a request (tests, scripts) it runs at once.
 * Idempotent per Bangkok day in the database.
 */
export function recordIslandOpen(api: QuestApi, actor: string, src: OpenSource | null): void {
  const run = async () => {
    try {
      await api.call("shift_quest_island_open", actor, src);
    } catch (error) {
      logOnce("island open", failureCode(error));
    }
  };
  try {
    after(run);
  } catch {
    void run();
  }
}

/** shift_quest_island_daily for a ready viewer: the daily line state and the lanterns' turnout, or null. */
export async function dailyOf(api: QuestApi, actor: string): Promise<IslandDaily | null> {
  try {
    const daily = dailyFrom(await api.call<unknown>("shift_quest_island_daily", actor));
    if (!daily) logOnce("daily read", "malformed");
    return daily;
  } catch (error) {
    logOnce("daily read", failureCode(error));
    return null;
  }
}

/** Admins only (the database checks again): the last 7 days' opens and daily lines, or null. */
export async function adminOpensOf(api: QuestApi, actor: string): Promise<AdminIslandOpens | null> {
  try {
    const opens = adminOpensFrom(await api.call<unknown>("shift_quest_admin_island_opens", actor, null, null));
    if (!opens) logOnce("admin opens read", "malformed");
    return opens;
  } catch (error) {
    logOnce("admin opens read", failureCode(error));
    return null;
  }
}
