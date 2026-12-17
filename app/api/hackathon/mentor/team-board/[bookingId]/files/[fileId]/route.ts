import { NextRequest, NextResponse } from "next/server";

import { MENTOR_SESSION_COOKIE, getMentorBySessionToken } from "@/lib/hackathon/mentor-db";
import { safeServerError } from "@/lib/security/route-guards";
import { ELEMENTAL_EVENT_EDITION } from "@/lib/supabase/elemental";
import { bookedBoardId } from "@/lib/supabase/elemental-mentor-board";
import { loadFile } from "@/lib/supabase/whiteboards";
import { FILE_ID, parseDataUrl } from "@/lib/whiteboard/images";

type Params = { params: Promise<{ bookingId: string; fileId: string }> };

/**
 * GET /api/hackathon/mentor/team-board/<booking id>/files/<file id>
 *
 * One image from the board of a team that booked this mentor, for the
 * view-only board on /hackathon/mentor/team-board/<booking id>. Mentor login,
 * and only through the mentor's own booking that is not cancelled. Not cached
 * for long: the booking can be cancelled.
 */
export async function GET(req: NextRequest, { params }: Params) {
  const { bookingId, fileId } = await params;
  const notFound = () => NextResponse.json({ error: "Not found" }, { status: 404, headers: { "Cache-Control": "no-store" } });
  if (!FILE_ID.test(fileId)) return notFound();
  try {
    const token = req.cookies.get(MENTOR_SESSION_COOKIE)?.value;
    const mentor = token ? await getMentorBySessionToken(token) : null;
    if (!mentor) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    const boardId = await bookedBoardId(mentor.id, bookingId, ELEMENTAL_EVENT_EDITION);
    if (!boardId) return notFound();
    const file = await loadFile(boardId, fileId);
    const parsed = file ? parseDataUrl(file.dataURL) : null;
    if (!file || !parsed) return notFound();
    return new Response(new Uint8Array(Buffer.from(parsed.base64, "base64")), {
      headers: {
        "Content-Type": file.mimeType,
        "Cache-Control": "private, max-age=300",
        // An SVG opened on its own must not run anything on our origin.
        "Content-Security-Policy": "default-src 'none'; img-src data:; style-src 'unsafe-inline'; sandbox",
        "X-Content-Type-Options": "nosniff",
        Vary: "Cookie",
      },
    });
  } catch (error) {
    return safeServerError("Failed to load image", error);
  }
}
