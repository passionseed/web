import { NextRequest, NextResponse } from "next/server";

import { loadOwnerMentorId } from "@/lib/hackathon/elemental/owner-mentor-store";
import { OWNER_SESSION_COOKIE, readOwnerToken } from "@/lib/hackathon/elemental/owner-session";
import { updateMentorBookingStatus } from "@/lib/hackathon/mentor-booking-actions";
import { findMentorById } from "@/lib/hackathon/mentor-db";
import { isTrustedAdminRequest } from "@/lib/security/request-origin";
import { safeServerError } from "@/lib/security/route-guards";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function bookingErrorText(code: number | undefined): string {
  if (code === 404) return "ไม่พบนัดนี้";
  if (code === 400) return "นัดนี้เปลี่ยนจากหน้านี้ไม่ได้ ทักทีมงาน";
  return "บันทึกไม่สำเร็จ ลองอีกครั้ง";
}

/**
 * POST /api/hackathon/elemental/owner-mentor/booking
 * Body: { id, status: "confirmed" | "cancelled" }
 *
 * A problem owner accepts or declines a team's booking from their owner page,
 * the same action a mentor takes on the mentor dashboard: accepting assigns
 * the team's Discord voice room and emails the team. Only pending bookings
 * can be declined here; a confirmed one needs the team (ทีมงาน) to move it.
 */
export async function POST(request: NextRequest) {
  if (!isTrustedAdminRequest(request)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const owner = readOwnerToken("session", request.cookies.get(OWNER_SESSION_COOKIE)?.value);
  if (!owner) return NextResponse.json({ error: "เข้าสู่ระบบใหม่อีกครั้ง" }, { status: 401 });

  const body = (await request.json().catch(() => null)) as { id?: unknown; status?: unknown } | null;
  const id = body?.id;
  const status = body?.status;
  if (typeof id !== "string" || !UUID.test(id) || (status !== "confirmed" && status !== "cancelled")) {
    return NextResponse.json({ error: "คำขอไม่ถูกต้อง" }, { status: 400 });
  }

  try {
    const mentorId = await loadOwnerMentorId(owner.org);
    const mentor = mentorId ? await findMentorById(mentorId) : null;
    if (!mentor) return NextResponse.json({ error: "ไม่พบนัดนี้" }, { status: 404 });

    // No reason is asked for, so the shared action refuses to cancel a confirmed booking.
    const result = await updateMentorBookingStatus(mentor, id, status);
    if (!result.booking) {
      return NextResponse.json({ error: bookingErrorText(result.code) }, { status: result.code ?? 500 });
    }
    return NextResponse.json({ status: result.booking.status, room: result.booking.discord_room });
  } catch (error) {
    return safeServerError("บันทึกไม่สำเร็จ ลองอีกครั้ง", error);
  }
}
