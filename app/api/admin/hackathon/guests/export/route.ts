import { NextResponse } from "next/server";

import { guestsToTagCsv } from "@/lib/hackathon/elemental/demo-day-guests";
import { GuestsNotSetUpError, listGuestsForAdmin } from "@/lib/supabase/elemental-demo-day-guests";
import { createClient } from "@/utils/supabase/server";

// Reads Supabase on every request, never at build time.
export const dynamic = "force-dynamic";

async function isAdmin(): Promise<boolean> {
  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();
  if (error || !user) return false;
  const { data } = await supabase.from("user_roles").select("role").eq("user_id", user.id).eq("role", "admin").limit(1);
  return Boolean(data?.length);
}

/**
 * GET: the Demo Day name-tag CSV (name, organisation, tag_type, no_photo), one row per tag.
 * Admin only. /api/ routes skip the proxy's login gate, so the check is here.
 */
export async function GET() {
  if (!(await isAdmin())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const csv = guestsToTagCsv(await listGuestsForAdmin());
    return new NextResponse(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="demo-day-name-tags-${new Date().toISOString().slice(0, 10)}.csv"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    if (error instanceof GuestsNotSetUpError) return NextResponse.json({ error: "Not set up yet" }, { status: 503 });
    console.error("[admin demo day guests] export failed", error instanceof Error ? error.message : "error");
    return NextResponse.json({ error: "Export failed" }, { status: 500 });
  }
}
