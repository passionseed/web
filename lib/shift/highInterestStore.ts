import type { SupabaseClient } from "@supabase/supabase-js";

import type { ShiftHighInterest } from "@/lib/shift/highInterest";

/**
 * Server-only reads and writes for shift_high_interest. Callers pass the
 * service-role client: the table has RLS on and no policies.
 */

export interface ShiftHighInterestRow {
  id: string;
  full_name: string;
  team_name: string;
  phone: string;
  line_id: string;
  reason: string;
  created_at: string;
}

const UNIQUE_VIOLATION = "23505";

/**
 * One row per submission. The form sends its own id, so the same submission
 * arriving twice (double tap, retry on a weak connection) stays one row.
 */
export async function saveShiftHighInterest(
  supabase: SupabaseClient,
  interest: ShiftHighInterest,
): Promise<void> {
  const { error } = await supabase.from("shift_high_interest").insert({
    ...(interest.id ? { id: interest.id } : {}),
    full_name: interest.fullName,
    team_name: interest.teamName,
    phone: interest.phone,
    line_id: interest.lineId,
    reason: interest.reason,
  });
  if (!error || error.code === UNIQUE_VIOLATION) return;
  // Postgres puts the failing row in the error details: keep only the code.
  throw new Error(`shift_high_interest insert failed (${error.code || "unknown"})`);
}

/** Newest first, with the total across all rows. */
export async function listShiftHighInterest(
  supabase: SupabaseClient,
): Promise<{ rows: ShiftHighInterestRow[]; total: number }> {
  const { data, error, count } = await supabase
    .from("shift_high_interest")
    .select("id, full_name, team_name, phone, line_id, reason, created_at", { count: "exact" })
    .order("created_at", { ascending: false });
  if (error) throw error;
  const rows = (data ?? []) as ShiftHighInterestRow[];
  return { rows, total: count ?? rows.length };
}
