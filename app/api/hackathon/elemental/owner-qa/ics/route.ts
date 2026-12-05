import { NextRequest, NextResponse } from "next/server";

import { qaIcs } from "@/lib/hackathon/elemental/owner-qa-calendar";
import { loadOwnerQa, ownerPageUrl } from "@/lib/hackathon/elemental/owner-qa-store";
import { OWNER_SESSION_COOKIE, readOwnerToken } from "@/lib/hackathon/elemental/owner-session";
import { safeServerError } from "@/lib/security/route-guards";

/**
 * GET /api/hackathon/elemental/owner-qa/ics
 * The logged-in owner's Q&A as an .ics file, for calendars other than
 * Google. 404 until they've picked a session.
 */
export async function GET(request: NextRequest) {
  const owner = readOwnerToken("session", request.cookies.get(OWNER_SESSION_COOKIE)?.value);
  if (!owner) return NextResponse.json({ error: "เข้าสู่ระบบใหม่อีกครั้ง" }, { status: 401 });
  try {
    const session = await loadOwnerQa(owner.org);
    if (!session) return NextResponse.json({ error: "not_found" }, { status: 404 });
    const ics = qaIcs({ org: owner.org, startsAt: session.startsAt, minutes: session.minutes, savedAt: session.savedAt, ownerUrl: ownerPageUrl() });
    return new NextResponse(ics, {
      headers: {
        "Content-Type": "text/calendar; charset=utf-8",
        "Content-Disposition": 'attachment; filename="elemental-qa.ics"',
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    return safeServerError("โหลดไม่สำเร็จ ลองอีกครั้ง", error);
  }
}
