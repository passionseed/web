import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";

import { safeServerError } from "@/lib/security/route-guards";
import { checkAnswer } from "@/lib/shift-high/teams";
import { answerStatus, boardTeamFor, submitAnswer } from "@/lib/supabase/shift-high-teams";
import { guardBoard, readJson } from "@/lib/whiteboard/route-guard";
import { createServiceRoleClient } from "@/utils/supabase/server";

type Params = { params: Promise<{ id: string }> };

/**
 * SHIFT High station answers from a team's whiteboard (PS-343). Only members of the team
 * whose board this is may see its status or send an answer; everyone else gets `team: null`.
 */
export async function GET(_request: Request, { params }: Params) {
  const { id } = await params;
  const guard = await guardBoard(id, "view");
  if (!guard.ok) return guard.response;
  try {
    const team = await boardTeamFor(createServiceRoleClient(), id, guard.viewer.id);
    return NextResponse.json({ team }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return safeServerError("Failed to load the team", error);
  }
}

/** Sends the lassoed elements as the team's answer for its current station. */
export async function POST(request: Request, { params }: Params) {
  const { id } = await params;
  const guard = await guardBoard(id, "edit");
  if (!guard.ok) return guard.response;
  const body = (await readJson(request)) as { elements?: unknown } | undefined;
  const answer = checkAnswer(body?.elements);
  if (!answer.ok) return NextResponse.json({ error: answer.error }, { status: 422 });
  try {
    const db = createServiceRoleClient();
    const team = await boardTeamFor(db, id, guard.viewer.id);
    if (!team) return NextResponse.json({ error: "ส่งได้เฉพาะคนในทีมของบอร์ดนี้" }, { status: 403 });
    const submission = await submitAnswer(db, { teamId: team.teamId, userId: guard.viewer.id, boardId: id, elements: answer.elements });
    revalidatePath("/shift-high/team");
    revalidatePath("/shift-high/mentor/teams");
    return NextResponse.json({ team: { ...team, latest: answerStatus(submission) } }, { status: 201 });
  } catch (error) {
    return safeServerError("Failed to send the answer", error);
  }
}
