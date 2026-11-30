import "server-only";

import { QuestDbError, QuestError, type QuestApi } from "@/bot/src/quests/api";
import { togetherFrom, type TogetherState } from "@/lib/shift-island/together";

/**
 * The island page's read of time together in voice
 * (20261130150000_shift_quest_voice_together). Soft: before the migration, on
 * a refusal or a database error, nothing shows, and the failure is logged once
 * per process as a code, never student text or the Discord id.
 */

let logged = false;

function failureCode(error: unknown): string {
  if (error instanceof QuestError) return `sq:${error.code}`;
  if (error instanceof QuestDbError) return `SQLSTATE ${error.sqlstate}`;
  return error instanceof Error ? error.name : "unknown";
}

/** Test seam: forget what was logged. */
export function resetTogetherLogs(): void {
  logged = false;
}

/** shift_quest_together for a ready viewer, or null. */
export async function togetherOf(api: QuestApi, actor: string): Promise<TogetherState | null> {
  try {
    const state = togetherFrom(await api.call<unknown>("shift_quest_together", actor));
    if (!state && !logged) {
      logged = true;
      console.error("[shift-island] together read failed: malformed");
    }
    return state;
  } catch (error) {
    if (!logged) {
      logged = true;
      console.error(`[shift-island] together read failed: ${failureCode(error)}`);
    }
    return null;
  }
}
