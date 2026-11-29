import "server-only";

import { z } from "zod";

import { QuestDbError, QuestError, type QuestApi } from "@/bot/src/quests/api";
import { BUILD_PIECES, buildStateFrom, type BuildState, type IslandBuilds } from "@/lib/shift-island/builds";

import type { IslandMapPlot } from "./types";

export type { BuildState } from "@/lib/shift-island/builds";

/**
 * Build what you want on your plot (migration 20261130110000_shift_quest_plot_builds).
 * The database holds every rule: what is earned, the spots, the levels, undo,
 * and which plots another student may see. This module checks the shape it
 * answers and merges the shown pieces into the map. Callers enforce
 * eligibility first (a ready viewer), as for every other island read.
 */

/** Logged once per process: before the migration every page load would hit it. */
let loggedMissing = false;

function failureCode(error: unknown): string {
  if (error instanceof QuestError) return `sq:${error.code}`;
  if (error instanceof QuestDbError) return `SQLSTATE ${error.sqlstate}`;
  return error instanceof Error ? error.name : "unknown";
}

function logFailure(code: string): void {
  if (code === "SQLSTATE 42883") {
    if (loggedMissing) return;
    loggedMissing = true;
  }
  console.error(`[shift-island] builds read failed: ${code}`);
}

/**
 * The viewer's builds and the island's shown pieces (shift_quest_builds).
 * Fails soft: a refusal, a database error (the function missing before the
 * migration, 42883, logged once) or malformed data all give null, and then
 * the island shows no build button and no pieces.
 */
export async function readBuilds(api: QuestApi, actor: string): Promise<BuildState | null> {
  try {
    const state = buildStateFrom(await api.call<unknown>("shift_quest_builds", actor));
    if (!state) logFailure("malformed");
    return state;
  } catch (error) {
    logFailure(failureCode(error));
    return null;
  }
}

/** placePiece: one catalog key. */
export const placePieceSchema = z.object({ piece: z.enum(BUILD_PIECES.map((p) => p.key) as [string, ...string[]]) });

/** undoPiece takes nothing. */
export const undoPieceSchema = z.object({});

/**
 * The map's plots with each shown plot's pieces merged by slot. A plain plot
 * never carries pieces, whatever the read says: the island draws it empty.
 */
export function withBuilds(plots: IslandMapPlot[], island: readonly IslandBuilds[] | null | undefined): IslandMapPlot[] {
  if (!island?.length) return plots;
  const bySlot = new Map(island.map((b) => [b.slot, b.pieces]));
  return plots.map((plot) => {
    const pieces = plot.plain ? undefined : bySlot.get(plot.slot);
    return pieces?.length ? { ...plot, builds: pieces } : plot;
  });
}
