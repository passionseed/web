import "server-only";

import { QuestDbError, QuestError, type QuestApi } from "@/bot/src/quests/api";
import { encountersFrom, type EncounterState } from "@/lib/shift-island/encounter";

/**
 * The island page's read of P'Seed's encounter (20261130160000_shift_quest_encounter):
 * the viewer's own waiting encounters and the team's unopened chests. Soft:
 * before the migration, on a refusal or a database error, nothing shows, and
 * the failure is logged once per process as a code, never the Discord id.
 */

let logged = false;

function failureCode(error: unknown): string {
  if (error instanceof QuestError) return `sq:${error.code}`;
  if (error instanceof QuestDbError) return `SQLSTATE ${error.sqlstate}`;
  return error instanceof Error ? error.name : "unknown";
}

/** Test seam: forget what was logged. */
export function resetEncounterLogs(): void {
  logged = false;
}

/** shift_quest_encounters for a ready viewer, or null. */
export async function encounterOf(api: QuestApi, actor: string): Promise<EncounterState | null> {
  try {
    const state = encountersFrom(await api.call<unknown>("shift_quest_encounters", actor));
    if (!state && !logged) {
      logged = true;
      console.error("[shift-island] encounter read failed: malformed");
    }
    return state;
  } catch (error) {
    if (!logged) {
      logged = true;
      console.error(`[shift-island] encounter read failed: ${failureCode(error)}`);
    }
    return null;
  }
}
