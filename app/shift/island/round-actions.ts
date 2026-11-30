"use server";

/**
 * The peer update round (20261130140000_shift_quest_update_round): book a seat
 * at the open night's round, or give it back before the round time. Each
 * action re-derives who is asking from the session (./gate.ts; the client
 * never sends an actor), calls exactly one shift_quest_* function and answers
 * with the round state as the database now has it (totals only, never who).
 * The database holds every rule (students only, consent, which night is open,
 * the round time); refusals come back as Thai text.
 */

import { updateRoundFrom, type UpdateRoundState } from "@/lib/shift-island/updateRound";
import { questApi } from "@/lib/supabase/shift-quests/db";
import type { IslandActionResult } from "@/lib/supabase/shift-quests/types";
import { roundDaySchema } from "@/lib/supabase/shift-quests/updateRound";

import { withReadyViewer } from "./gate";

type RoundResult = IslandActionResult<{ round: UpdateRoundState | null }>;

/** The state JSON did not have the shape the database returns. Logged by class name only. */
class RoundShapeError extends Error {
  constructor() {
    super("malformed round state");
    this.name = "RoundShapeError";
  }
}

async function roundCall(fn: string, actor: string, day: string): Promise<{ round: UpdateRoundState | null }> {
  const raw = await questApi().call<unknown>(fn, actor, day);
  if (raw == null) return { round: null };
  const round = updateRoundFrom(raw);
  if (!round) throw new RoundShapeError();
  return { round };
}

/** Book the caller's seat at the round on `day` (tonight before its time, else tomorrow). */
export async function bookRound(input: { day: string }): Promise<RoundResult> {
  return withReadyViewer("bookRound", roundDaySchema, input, ({ actor }, v) => roundCall("shift_quest_update_book", actor, v.day));
}

/** Give the caller's seat at the round on `day` back, before its round time. */
export async function cancelRound(input: { day: string }): Promise<RoundResult> {
  return withReadyViewer("cancelRound", roundDaySchema, input, ({ actor }, v) => roundCall("shift_quest_update_cancel", actor, v.day));
}
