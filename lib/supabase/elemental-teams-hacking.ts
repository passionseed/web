import "server-only";

import { createAdminClient } from "@/utils/supabase/admin";

/**
 * How many island teams are live (status active) in this edition: the
 * landing page's "N ทีมกำลังแข่งอยู่ตอนนี้" once sign-up has closed. A count
 * only, no names. Null on any error (or without a database, as in CI), so the
 * page falls back to "ปิดรับสมัครแล้ว".
 */
export async function countTeamsHacking(edition: string): Promise<number | null> {
  try {
    const { count, error } = await createAdminClient()
      .from("elemental_teams")
      .select("id", { count: "exact", head: true })
      .eq("edition", edition)
      .eq("status", "active");
    if (error) throw error;
    return count ?? null;
  } catch (error) {
    console.error("[elemental landing] teams hacking count", error instanceof Error ? error.message : error);
    return null;
  }
}
