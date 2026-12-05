import "server-only";

import type { WorkshopFeedbackInput, WorkshopFeedbackRow } from "@/lib/hackathon/elemental/workshop-feedback";
import { ELEMENTAL_EVENT_EDITION } from "@/lib/supabase/elemental";
import { createAdminClient } from "@/utils/supabase/admin";

/**
 * Elemental workshop feedback (lib/hackathon/elemental/workshop-feedback.ts).
 * Service role, server only; the table has RLS on with no policies.
 * Errors carry only the Postgres error code, never an answer.
 */

const TABLE = "elemental_workshop_feedback";

export class WorkshopFeedbackNotSetUpError extends Error {
  constructor() {
    super(`${TABLE} is not set up yet`);
  }
}

function dbError(error: { code?: string }): Error {
  if (error.code === "42P01" || error.code === "PGRST205") return new WorkshopFeedbackNotSetUpError();
  return new Error(`${TABLE}: ${error.code ?? "error"}`);
}

/** Saves one answer. The same browser sending again updates its row. */
export async function saveWorkshopFeedback(input: WorkshopFeedbackInput): Promise<void> {
  const { error } = await createAdminClient()
    .from(TABLE)
    .upsert(
      {
        edition: ELEMENTAL_EVENT_EDITION,
        workshop: input.workshop,
        response_id: input.responseId,
        overall: input.overall,
        usefulness: input.usefulness,
        pace: input.pace,
        best: input.best,
        improve: input.improve,
        team_name: input.teamName,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "edition,workshop,response_id" },
    );
  if (error) throw dbError(error);
}

/** Every answer for the edition. Callers gate with requireAdmin. */
export async function listWorkshopFeedback(edition: string = ELEMENTAL_EVENT_EDITION): Promise<WorkshopFeedbackRow[]> {
  const { data, error } = await createAdminClient()
    .from(TABLE)
    .select("workshop, overall, usefulness, pace, best, improve, team_name, created_at")
    .eq("edition", edition)
    .order("created_at", { ascending: false })
    .limit(2000);
  if (error) throw dbError(error);
  return (data ?? []).map((r) => ({
    workshop: r.workshop,
    overall: r.overall,
    usefulness: r.usefulness,
    pace: r.pace,
    best: r.best,
    improve: r.improve,
    teamName: r.team_name,
    createdAt: r.created_at,
  }));
}
