import { NextResponse } from "next/server";

import { safeServerError } from "@/lib/security/route-guards";
import { getShiftHighViewer } from "@/lib/shift-high/viewer";
import { teamForUser } from "@/lib/supabase/shift-high-teams";
import { createServiceRoleClient } from "@/utils/supabase/server";

/**
 * The signed-in viewer's SHIFT High team name, for the way in on /shift-high (PS-343). That page
 * is static, so it asks after it loads. Signed out, or in no team: `team: null`.
 */
export async function GET() {
  const viewer = await getShiftHighViewer();
  if (!viewer) return NextResponse.json({ team: null }, { headers: { "Cache-Control": "private, no-store" } });
  try {
    const team = await teamForUser(createServiceRoleClient(), viewer.userId);
    return NextResponse.json({ team: team ? { name: team.name } : null }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    return safeServerError("Failed to load the team", error);
  }
}
