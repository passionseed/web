import { createClient } from "@/utils/supabase/server";

/**
 * For /api/admin routes, which skip the proxy's login gate: true only for a
 * signed-in admin. Same check as requireAdmin, without the redirect.
 */
export async function isAdminRequest(): Promise<boolean> {
  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();
  if (error || !user) return false;
  const { data } = await supabase.from("user_roles").select("role").eq("user_id", user.id).eq("role", "admin").limit(1);
  return Boolean(data?.length);
}
