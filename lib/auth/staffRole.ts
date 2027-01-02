import type { SupabaseClient } from "@supabase/supabase-js";

const STAFF_ROLES = ["admin", "instructor"];

/**
 * Whether the user holds a staff role. Staff are adults who run the product,
 * so the student steps (onboarding, parent consent) do not apply to them.
 * Any failure reads as "no", which keeps those steps.
 */
export async function hasStaffRole(supabase: SupabaseClient, userId: string): Promise<boolean> {
  try {
    const { data, error } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", userId)
      .in("role", STAFF_ROLES)
      .limit(1);
    return !error && Array.isArray(data) && data.length > 0;
  } catch {
    return false;
  }
}
