import { NextResponse } from "next/server";

import { requireAdmin } from "@/lib/admin/requireAdmin";
import { scoresCsv } from "@/lib/hackathon/elemental/final-score";
import { loadStaffScores, parseExpected } from "@/lib/hackathon/elemental/final-score-staff";

export const dynamic = "force-dynamic";

/** GET: team, element, mean, judge count, sorted by mean (ties keep their order by name). */
export async function GET(request: Request) {
  await requireAdmin();
  const data = await loadStaffScores(parseExpected(new URL(request.url).searchParams.get("expected")));
  if (data.status !== "ok") return NextResponse.json({ error: data.status }, { status: 503 });
  // The BOM makes Excel read the Thai team names as UTF-8.
  return new NextResponse(`\uFEFF${scoresCsv(data.teams)}`, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="elemental-final-scores.csv"',
      "Cache-Control": "no-store",
    },
  });
}
