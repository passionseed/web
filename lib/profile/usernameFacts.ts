import { createAdminClient } from "@/utils/supabase/admin";

import type { LoadUsernameFacts } from "./portfolio";

/**
 * Server only. Signed-out visitors cannot read profiles, so the public
 * portfolio reads these two columns with the admin client. They decide what to
 * show and are never returned to the page. Any failure means "cannot tell",
 * which hides the username.
 */
export const loadUsernameFacts: LoadUsernameFacts = async (userId) => {
  try {
    const { data, error } = await createAdminClient()
      .from("profiles")
      .select("email, is_onboarded")
      .eq("id", userId)
      .maybeSingle();
    if (error) throw error;
    return data;
  } catch (error) {
    console.error("[portfolio] could not check the username:", error);
    return null;
  }
};
