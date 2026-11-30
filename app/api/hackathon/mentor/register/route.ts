import { NextResponse } from "next/server";

/**
 * POST /api/hackathon/mentor/register
 * Closed on 30 Nov 2026 (Big): it no longer creates accounts. Mentors and
 * problem owners register at /hackathon/elemental/owner instead. Existing
 * mentor logins keep working through /api/hackathon/mentor/login.
 */
export function POST() {
  return NextResponse.json(
    {
      error: "สมัคร Mentor ที่หน้านี้ปิดแล้ว ลงทะเบียนที่ passionseed.org/hackathon/elemental/owner",
      register_at: "/hackathon/elemental/owner",
    },
    { status: 410 }
  );
}
