"use server";

/**
 * P'Seed's encounter on /shift/island (20261130160000_shift_quest_encounter):
 * the chest on the team's plot opens the caller's own oldest waiting
 * encounter. The roll happens in the database (shift_quest_encounter_open),
 * never here and never in the browser; the caller comes from the session
 * (the shared gate), never from the client. Putting the look on the tree is
 * the existing pick (tree-actions.ts pickGift).
 */

import { z } from "zod";

import { encounterOpenFrom, type EncounterOpen } from "@/lib/shift-island/encounter";
import { questApi } from "@/lib/supabase/shift-quests/db";
import type { IslandActionResult } from "@/lib/supabase/shift-quests/types";

import { withReadyViewer } from "./gate";

/** The answer did not have the shape the database returns. Logged by class name only. */
class EncounterShapeError extends Error {
  constructor() {
    super("malformed encounter");
    this.name = "EncounterShapeError";
  }
}

/** Opens the caller's oldest waiting encounter: the look and rarity rolled, or why there is none. */
export async function openEncounter(): Promise<IslandActionResult<EncounterOpen>> {
  return withReadyViewer("openEncounter", z.object({}).strict(), {}, async ({ actor }) => {
    const result = encounterOpenFrom(await questApi().call<unknown>("shift_quest_encounter_open", actor));
    if (!result) throw new EncounterShapeError();
    return result;
  });
}
