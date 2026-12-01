import "server-only";

import { z } from "zod";

import { QuestDbError, QuestError, type QuestApi } from "@/bot/src/quests/api";
import { updateRoundFrom, type UpdateRoundState } from "@/lib/shift-island/updateRound";

/**
 * The island page's read of the peer update round
 * (20261130140000_shift_quest_update_round). Soft: before the migration (the
 * function is missing), on a refusal or a database error, the page works as it
 * did (the today sheet is the daily line) and the failure is logged once per
 * process as a code, never student text or the Discord id.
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
export function resetUpdateRoundLogs(): void {
  logged.clear();
}

/** shift_quest_update_round for a ready viewer, or null (no round to show, before the migration, or a failed read). */
export async function updateRoundOf(api: QuestApi, actor: string): Promise<UpdateRoundState | null> {
  try {
    const raw = await api.call<unknown>("shift_quest_update_round", actor);
    // null is a real answer: no round tonight and none bookable.
    if (raw == null) return null;
    const state = updateRoundFrom(raw);
    if (!state) logOnce("update round read", "malformed");
    return state;
  } catch (error) {
    logOnce("update round read", failureCode(error));
    return null;
  }
}

/** bookRound and cancelRound take the night (YYYY-MM-DD, Bangkok); the database checks it is the open one. */
export const roundDaySchema = z.object({ day: z.string().regex(/^\d{4}-\d{2}-\d{2}$/) });
