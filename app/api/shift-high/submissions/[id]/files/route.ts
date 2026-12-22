import { NextResponse } from "next/server";

import { safeServerError } from "@/lib/security/route-guards";
import { answerFileIds } from "@/lib/shift-high/teams";
import { getShiftHighViewer } from "@/lib/shift-high/viewer";
import { getSubmission } from "@/lib/supabase/shift-high-teams";
import { loadFiles } from "@/lib/supabase/whiteboards";
import { createServiceRoleClient } from "@/utils/supabase/server";

type Params = { params: Promise<{ id: string }> };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * The pictures in one SHIFT High answer, for the mentor who reviews it (PS-343). Mentors may
 * not be members of the team's board, so this serves only the images the answer itself shows.
 */
export async function GET(_request: Request, { params }: Params) {
  const { id } = await params;
  if (!UUID.test(id)) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const viewer = await getShiftHighViewer();
  if (!viewer) return NextResponse.json({ error: "Sign in first" }, { status: 401 });
  if (!viewer.isMentor) return NextResponse.json({ error: "Mentors only" }, { status: 403 });
  try {
    const submission = await getSubmission(createServiceRoleClient(), id);
    if (!submission) return NextResponse.json({ error: "Not found" }, { status: 404 });
    const ids = answerFileIds(submission.elements);
    const files = submission.whiteboardId && ids.length ? await loadFiles(submission.whiteboardId, ids) : [];
    return NextResponse.json({ files }, { headers: { "Cache-Control": "private, max-age=300" } });
  } catch (error) {
    return safeServerError("Failed to load the answer's pictures", error);
  }
}
