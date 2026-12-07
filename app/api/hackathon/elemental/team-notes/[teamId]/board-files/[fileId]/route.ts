import { NextResponse } from "next/server";

import { safeServerError } from "@/lib/security/route-guards";
import { ELEMENTAL_EVENT_EDITION } from "@/lib/supabase/elemental";
import { teamBoardId } from "@/lib/supabase/elemental-mentor-board";
import { islandTeamFor, resolveTeamNotesViewer } from "@/lib/supabase/elemental-team-notes";
import { loadFile } from "@/lib/supabase/whiteboards";
import { FILE_ID, parseDataUrl } from "@/lib/whiteboard/images";
import { createClient } from "@/utils/supabase/server";

type Params = { params: Promise<{ teamId: string; fileId: string }> };

/**
 * GET /api/hackathon/elemental/team-notes/<web team id>/board-files/<file id>
 *
 * One image from a team's board, for the view-only board on that team's notes
 * page. Staff only (the notes page's check: Host, Safety, Helper, Mentor or a
 * site admin); a student, even of this team, gets 404. The same headers as
 * the booked mentor's image route.
 */
export async function GET(_req: Request, { params }: Params) {
  const { teamId, fileId } = await params;
  const notFound = () => NextResponse.json({ error: "Not found" }, { status: 404, headers: { "Cache-Control": "no-store" } });
  if (!FILE_ID.test(fileId)) return notFound();
  try {
    const {
      data: { user },
    } = await (await createClient()).auth.getUser();
    const found = await resolveTeamNotesViewer(user, teamId);
    if (found?.viewer.role !== "staff") return notFound();
    const island = await islandTeamFor(teamId);
    const boardId = island ? await teamBoardId(ELEMENTAL_EVENT_EDITION, island.id) : null;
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
