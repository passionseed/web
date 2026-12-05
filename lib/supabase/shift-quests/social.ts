import "server-only";

import { QuestDbError, QuestError, type QuestApi } from "@/bot/src/quests/api";
import { socialFrom, type SocialState } from "@/lib/shift-island/social";

import { questApi } from "./db";

export type { SocialState } from "@/lib/shift-island/social";

/**
 * The island's reads and writes for 20261130120000_shift_quest_social. The
 * database holds every rule (who is a student, the peer check's rules, who
 * may mark a submission seen); this module only checks the shapes and never
 * throws: before the migration (SQLSTATE 42883) or on any failure the island
 * shows nothing extra and the review page still opens.
 */

/** Logged once per process and cause: before the migration every page load would hit it. */
const logged = new Set<string>();

function failureCode(error: unknown): string {
  if (error instanceof QuestError) return `sq:${error.code}`;
  if (error instanceof QuestDbError) return `SQLSTATE ${error.sqlstate}`;
  return error instanceof Error ? error.name : "unknown";
}

function logOnce(what: string, error: unknown): void {
  const code = failureCode(error);
  const key = `${what} ${code}`;
  if (logged.has(key)) return;
  logged.add(key);
  console.error(`[shift-island] ${what} failed: ${code}`);
}

/** shift_quest_social for a ready viewer, or null (older database, a refusal, any failure). */
export async function socialOf(api: QuestApi, actor: string): Promise<SocialState | null> {
  try {
    return socialFrom(await api.call<unknown>("shift_quest_social", actor));
  } catch (error) {
    logOnce("social read", error);
    return null;
  }
}

/**
 * The web review page was opened by this staff member: the database records
 * the first open of a pending submission (not by a conflicted reviewer) and
 * tells the student, without a name. Returns whether it marked; never throws.
 */
export async function markReviewSeen(actor: string, submissionId: string): Promise<boolean> {
  try {
    return (await questApi().call<boolean>("shift_quest_review_seen", actor, submissionId)) === true;
  } catch (error) {
    logOnce("review seen mark", error);
    return false;
  }
}
