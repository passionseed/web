import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * SHIFT High enrolment status per student, set by staff (supabase/migrations/20261221140000_shift_high_enrollments.sql).
 * Service role only; callers check for an admin first.
 */

export const ENROLLMENT_STATUSES = ["paid", "free_contest", "free_promo", "unpaid"] as const;
export type EnrollmentStatus = (typeof ENROLLMENT_STATUSES)[number];

export const ENROLLMENT_LABELS: Record<EnrollmentStatus, string> = {
  paid: "จ่ายแล้ว",
  free_contest: "ฟรี (ชนะประกวด)",
  free_promo: "ฟรี (คลิปโปรโมต)",
  unpaid: "ยังไม่จ่าย",
};

export function isEnrollmentStatus(value: unknown): value is EnrollmentStatus {
  return typeof value === "string" && (ENROLLMENT_STATUSES as readonly string[]).includes(value);
}

const MISSING = new Set(["42P01", "PGRST205"]);

/** Statuses for these students; an empty map while the table is missing. */
export async function enrollmentsFor(client: SupabaseClient, userIds: string[]): Promise<Map<string, EnrollmentStatus>> {
  if (userIds.length === 0) return new Map();
  const { data, error } = await client.from("shift_high_enrollments").select("user_id, status").in("user_id", userIds);
  if (error && MISSING.has(error.code ?? "")) return new Map();
  if (error) throw error;
  return new Map((data ?? []).map((r) => [r.user_id as string, r.status as EnrollmentStatus]));
}

/** False while the table is missing (migration not applied yet). */
export async function setEnrollment(
  client: SupabaseClient,
  input: { userId: string; status: EnrollmentStatus; updatedBy: string },
): Promise<boolean> {
  const { error } = await client.from("shift_high_enrollments").upsert(
    { user_id: input.userId, status: input.status, updated_by: input.updatedBy, updated_at: new Date().toISOString() },
    { onConflict: "user_id" },
  );
  if (error && MISSING.has(error.code ?? "")) return false;
  if (error) throw error;
  return true;
}

/** How many students are marked unpaid; 0 while the table is missing. */
export async function countUnpaid(client: SupabaseClient): Promise<number> {
  const { count, error } = await client.from("shift_high_enrollments").select("user_id", { count: "exact", head: true }).eq("status", "unpaid");
  if (error && MISSING.has(error.code ?? "")) return 0;
  if (error) throw error;
  return count ?? 0;
}
