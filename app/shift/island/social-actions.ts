"use server";

/**
 * The daily fact DM's switch on /shift/island (20261130120000_shift_quest_social).
 * The founder's decision (2026-11-29, "A"): on by default, one tap off. The
 * database holds the rule (students only, off drops a queued DM, audited);
 * this action re-derives the caller from the session through the shared gate
 * (./gate.ts) and refreshes the page so the settings line shows the new state.
 */

import { z } from "zod";

import { dailyStateFrom, type DailyState } from "@/lib/shift-island/social";
import { questApi } from "@/lib/supabase/shift-quests/db";
import type { IslandActionResult } from "@/lib/supabase/shift-quests/types";

import { withReadyViewer } from "./gate";

const setDailyDmSchema = z.object({ on: z.boolean() });

export async function setDailyDm(on: boolean): Promise<IslandActionResult<DailyState | null>> {
  return withReadyViewer("setDailyDm", setDailyDmSchema, { on }, async ({ actor }, v) =>
    dailyStateFrom(await questApi().call<unknown>("shift_quest_daily_set", actor, v.on)),
  );
}
