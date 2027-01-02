import { NextResponse } from "next/server";

import { type BoardElement, canvasFocusId, canvasToAdd } from "@/lib/shift-high/stopCanvas";
import { stopTrialOn, TRIAL_STOP } from "@/lib/shift-high/stopTrial";
import { teamForUser } from "@/lib/supabase/shift-high-teams";
import { getViewer, loadBoard, patchBoard, roleFor } from "@/lib/supabase/whiteboards";
import { type PatchBoard, stampAuthor } from "@/lib/whiteboard/core";
import { createServiceRoleClient } from "@/utils/supabase/server";

const go = (path: string) => new NextResponse(null, { status: 303, headers: { Location: path } });

/**
 * Shows the new pieces to teammates who already have the board open, the way an editor's browser does
 * after its own save. Best effort: without it they see the pieces on their next reload.
 */
async function tellOpenBoards(boardId: string, elements: BoardElement[]): Promise<void> {
  const client = createServiceRoleClient();
  const channel = client.channel(`whiteboard:${boardId}`, { config: { private: true } });
  const sent = [
    await channel.send({ type: "broadcast", event: "scene", payload: { elements } }),
    await channel.send({ type: "broadcast", event: "saved", payload: { ids: elements.map((el) => el.id) } }),
  ];
  if (sent.some((result) => result !== "ok")) console.warn("Stop trial: open boards were not told", sent);
  await client.removeChannel(channel);
}

/** Opens the team's board, first adding the stop's optional canvas when that was the button. */
export async function POST(request: Request) {
  if (!stopTrialOn()) return new NextResponse(null, { status: 404 });
  const viewer = await getViewer();
  if (!viewer) return go("/shift-high/stop-trial");
  const team = await teamForUser(createServiceRoleClient(), viewer.id);
  const boardId = team?.whiteboardId;
  if (!boardId) return go("/shift-high/stop-trial");
  const role = await roleFor(boardId, viewer);
  const board = role && role !== "viewer" ? await loadBoard(boardId, viewer, role) : null;
  if (!board) return go("/shift-high/stop-trial");

  // The board itself is the place to work: only asking for the canvas adds anything to it.
  if ((await request.formData()).get("canvas") !== "1") return go(`/whiteboard/${boardId}`);
  const added = canvasToAdd(board.elements as BoardElement[], TRIAL_STOP);
  if (added.length > 0) {
    const elements = stampAuthor(added, viewer.id);
    await patchBoard(boardId, { elements } as PatchBoard);
    await tellOpenBoards(boardId, elements);
  }
  return go(`/whiteboard/${boardId}?focus=${canvasFocusId(TRIAL_STOP)}`);
}
