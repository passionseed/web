import { NextResponse } from "next/server";

import { requireAdmin, safeServerError } from "@/lib/security/route-guards";
import { slipSignedUrl } from "@/lib/shift/highInterestStore";
import { createAdminClient } from "@/utils/supabase/admin";

export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** GET ?id=<sign-up id>: redirects an admin to a 10-minute link to that sign-up's latest slip. */
export async function GET(request: Request) {
  const admin = await requireAdmin();
  if (!admin.ok) return admin.response;
  const id = new URL(request.url).searchParams.get("id") ?? "";
  if (!UUID.test(id)) return NextResponse.json({ error: "Invalid id" }, { status: 400 });

  try {
    const supabase = createAdminClient();
    const { data, error } = await supabase.from("shift_high_interest").select("slip_path").eq("id", id).maybeSingle();
    if (error) throw error;
    const path = (data as { slip_path?: string | null } | null)?.slip_path;
    if (!path) return NextResponse.json({ error: "No slip" }, { status: 404 });
    const url = await slipSignedUrl(supabase, path);
    if (!url) return NextResponse.json({ error: "Slip unavailable" }, { status: 502 });
    return NextResponse.redirect(url, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return safeServerError("Failed to open slip", error);
  }
}
