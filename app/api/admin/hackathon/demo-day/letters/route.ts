import { NextResponse } from "next/server";

import { isAdminRequest } from "@/lib/admin/isAdminRequest";
import { lettersCsv } from "@/lib/supabase/elemental-demo-day-rsvp";

export const dynamic = "force-dynamic";

/** GET: the invitation letters staff need to write (school, full Thai name, team, plot). Admin only. */
export async function GET() {
  if (!(await isAdminRequest())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    return new NextResponse(await lettersCsv(), {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="demo-day-letters-${new Date().toISOString().slice(0, 10)}.csv"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("[admin demo day] letters export failed", error instanceof Error ? error.message : "error");
    return NextResponse.json({ error: "Export failed" }, { status: 500 });
  }
}
