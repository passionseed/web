import "server-only";

import { createServiceRoleClient } from "@/utils/supabase/server";

/** Shown to a signed-in reader where pageDb() is null, so an empty page is not read as "no team". */
export const NO_TEAM_DATA = "หน้าพรีวิวไม่มีข้อมูลทีม ดูยานของทีมได้ที่ passionseed.org";

/**
 * The service-role client for a page that can still draw without team data, or null where the
 * key is left out on purpose: CSII previews and staging (docs/operations/DEPLOYMENT_SETUP.md).
 * On Vercel production a missing key is a fault, so it still throws.
 */
export function pageDb(): ReturnType<typeof createServiceRoleClient> | null {
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY && process.env.VERCEL_ENV !== "production") return null;
  return createServiceRoleClient();
}
