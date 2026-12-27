import { NextResponse } from "next/server";

import { getElementalIslandRankPayload } from "@/lib/supabase/elemental-island-rank-board";

export const dynamic = "force-dynamic";

/**
 * The live hackathon ranking as JSON, for the public team board's 60 s poll:
 * ranks, project names and elements only (the island already shows them to
 * everyone). Never a score, a note or a staff name. Kept out of search results.
 */
export async function GET() {
  const payload = await getElementalIslandRankPayload();
  return NextResponse.json(payload, {
    headers: {
      "Cache-Control": payload.state === "live" ? "public, s-maxage=30, stale-while-revalidate=30" : "no-store",
      "X-Robots-Tag": "noindex",
    },
  });
}
