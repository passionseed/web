"use server";

/**
 * Today's line (20261130100000_shift_quest_island_daily): one private journal
 * line, counted toward the roots by the existing Bangkok-day rules, then the
 * team's gift for the day when it is the first one (shift_quest_day_gift: one
 * per project per Bangkok day). The line is saved first; the gift is a second
 * call that can never fail it, as a quest submit's gift (actions.ts). A gift
 * never changes the tree's stage. Logs carry codes only, never the line.
 */

import { QuestDbError, QuestError } from "@/bot/src/quests/api";
import { readMyTree } from "@/bot/src/quests/island/tree";
import { REFLECT } from "@/components/shift/island/copy";
import { dayGiftFrom } from "@/lib/shift-island/daily";
import { questApi } from "@/lib/supabase/shift-quests/db";
import type { IslandActionResult, MyTree } from "@/lib/supabase/shift-quests/types";
import { reflectSchema } from "@/lib/supabase/shift-quests/validate";

import { errorName, withReadyViewer } from "./gate";

export interface DailyLineResult {
  /** The day's gift for the team's tree, with the tree to draw it on; both null when there is none. */
  gift: { id: string; options: string[] } | null;
  tree: MyTree | null;
}

const NO_GIFT: DailyLineResult = { gift: null, tree: null };

function failureCode(error: unknown): string {
  if (error instanceof QuestError) return `sq:${error.code}`;
  if (error instanceof QuestDbError) return `SQLSTATE ${error.sqlstate}`;
  return errorName(error);
}

/** Saves today's line under the caller's own quest (when given), then asks for the day's gift. */
export async function writeDailyLine(input: {
  learned: string;
  instanceId?: string | null;
}): Promise<IslandActionResult<DailyLineResult>> {
  return withReadyViewer("writeDailyLine", reflectSchema, input, async ({ actor }, v) => {
    const api = questApi();
    await api.call("shift_quest_progress_add", actor, REFLECT.changed, v.learned, null, v.stuck, null, "private", v.instanceId);
    try {
      const gift = dayGiftFrom(await api.call<unknown>("shift_quest_day_gift", actor));
      if (!gift) return NO_GIFT;
      const tree = await readMyTree(api, actor, "[shift-island]");
      return tree ? { gift, tree } : NO_GIFT;
    } catch (error) {
      // Before the migration the function is missing: the line is saved, there is just no gift.
      console.error(`[shift-island] writeDailyLine: day gift skipped (${failureCode(error)})`);
      return NO_GIFT;
    }
  });
}
