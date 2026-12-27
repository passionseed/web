import { NextResponse } from "next/server";

import { openingIcs } from "@/lib/hackathon/elemental/opening-calendar";

/**
 * GET /api/hackathon/elemental/opening/ics
 * The opening on Discord as an .ics file, for calendars other than Google.
 * Public: the date is on the landing page; the Discord invite isn't in it.
 */
export function GET() {
  return new NextResponse(openingIcs(), {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": 'attachment; filename="elemental-opening.ics"',
      "Cache-Control": "no-store",
    },
  });
}
