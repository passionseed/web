import { NextResponse } from "next/server";

import { requireAdmin, safeServerError } from "@/lib/security/route-guards";
import { listShiftHighInterest } from "@/lib/shift/highInterestStore";
import { createAdminClient } from "@/utils/supabase/admin";

/** Admin view of SHIFT High interest: every sign-up, newest first, and the total. */
export async function GET() {
  const admin = await requireAdmin();
  if (!admin.ok) return admin.response;

  try {
    const { rows, total } = await listShiftHighInterest(createAdminClient());
    return NextResponse.json({ interest: rows, total });
  } catch (error) {
    return safeServerError("Failed to load SHIFT High interest", error);
  }
}
