import { NextResponse } from "next/server";

import { demoDayIcs } from "@/lib/hackathon/elemental/demo-day-calendar";

/**
 * GET /api/hackathon/elemental/demo-day/ics
 * Demo Day as an .ics file, for calendars other than Google. Public: the date and
 * place are on the guest page.
 */
export function GET() {
  return new NextResponse(demoDayIcs(), {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": 'attachment; filename="elemental-demo-day.ics"',
      "Cache-Control": "no-store",
    },
  });
}
