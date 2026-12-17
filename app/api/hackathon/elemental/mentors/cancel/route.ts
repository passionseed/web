import { NextRequest, NextResponse, after } from "next/server";

import { mentorTimeLabel } from "@/lib/elemental/core/mentor";
import { checkRateLimit } from "@/lib/expert-interview/rate-limiter";
import { sendMentorTeamCancelledNotification } from "@/lib/hackathon/line";
import { DOOR_COPY, bookingTeamLabel } from "@/lib/hackathon/elemental/mentor-door";
import { isTrustedAdminRequest } from "@/lib/security/request-origin";
import { cancelTeamTalk, mentorLineId } from "@/lib/supabase/elemental-mentor-door";
import { createClient } from "@/utils/supabase/server";

const CANCELS_PER_USER_PER_HOUR = 20;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * POST /api/hackathon/elemental/mentors/cancel
 * Body: { bookingId }
 *
 * A signed-in paid student cancels one of their own team's talks before it
 * starts. The team comes from the account, never from the request. The mentor
 * is told on LINE after the answer, when they connected it; either way the
 * talk moves to "cancelled" on their dashboard with the reason.
 */
export async function POST(request: NextRequest) {
  if (!isTrustedAdminRequest(request)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: DOOR_COPY.signedOut }, { status: 401 });

  const body = (await request.json().catch(() => null)) as { bookingId?: unknown } | null;
  const bookingId = typeof body?.bookingId === "string" && UUID.test(body.bookingId) ? body.bookingId : null;
  if (!bookingId) return NextResponse.json({ error: DOOR_COPY.cancelGone }, { status: 400 });

  if (!(await checkRateLimit(`elemental-mentor-cancel:${user.id}`, CANCELS_PER_USER_PER_HOUR)).allowed) {
    return NextResponse.json({ error: DOOR_COPY.cancelFailed }, { status: 429 });
  }

  const result = await cancelTeamTalk(user.id, bookingId, bookingTeamLabel);
  if (result.status === "not_found") return NextResponse.json({ error: DOOR_COPY.cancelGone, code: "not_found" }, { status: 404 });
  if (result.status === "started") return NextResponse.json({ error: DOOR_COPY.cancelStarted, code: "started" }, { status: 409 });
  if (result.status === "failed") return NextResponse.json({ error: DOOR_COPY.cancelFailed }, { status: 500 });

  after(async () => {
    try {
      const lineId = await mentorLineId(result.mentorId);
      if (lineId) await sendMentorTeamCancelledNotification(lineId, result.teamLabel, mentorTimeLabel(result.slot));
    } catch (error) {
      console.error(`[mentor door] cancel not sent to the mentor: ${error instanceof Error ? error.name : "error"}`);
    }
  });

  return NextResponse.json({ mentorName: result.mentorName, slot: result.slot });
}
