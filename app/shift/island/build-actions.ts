"use server";

/**
 * Build on the team's plot (migration 20261130110000_shift_quest_plot_builds):
 * place one earned piece, or take back the last one placed today. Each action
 * re-derives who is asking from the session (./gate.ts; the client never sends
 * an actor), calls exactly one shift_quest_* function, and answers with the
 * builds as the database now has them. The database enforces every rule
 * (earned pieces, spots, levels, the season, same-day undo); refusals come
 * back as Thai text. The page only shows these controls when it read builds.
 */

import { buildStateFrom, type BuildState } from "@/lib/shift-island/builds";
import { placePieceSchema, undoPieceSchema } from "@/lib/supabase/shift-quests/builds";
import { questApi } from "@/lib/supabase/shift-quests/db";
import type { IslandActionResult } from "@/lib/supabase/shift-quests/types";

import { withReadyViewer } from "./gate";

type BuildResult = IslandActionResult<{ builds: BuildState }>;

/** The builds JSON did not have the shape the database returns. Logged by class name only. */
class BuildShapeError extends Error {
  constructor() {
    super("malformed builds");
    this.name = "BuildShapeError";
  }
}

async function buildCall(fn: string, ...args: unknown[]): Promise<{ builds: BuildState }> {
  const builds = buildStateFrom(await questApi().call<unknown>(fn, ...args));
  if (!builds) throw new BuildShapeError();
  return { builds };
}

/** Place one earned piece: a new piece in the next free spot, or the next level of one the plot has. */
export async function placePiece(piece: string): Promise<BuildResult> {
  return withReadyViewer("placePiece", placePieceSchema, { piece }, ({ actor }, v) =>
    buildCall("shift_quest_build_place", actor, v.piece),
  );
}

/** Take back the caller's own last placement, the same day. */
export async function undoPiece(): Promise<BuildResult> {
  return withReadyViewer("undoPiece", undoPieceSchema, {}, ({ actor }) => buildCall("shift_quest_build_undo", actor));
}
