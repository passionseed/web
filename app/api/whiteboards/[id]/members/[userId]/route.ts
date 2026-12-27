import { NextResponse } from "next/server";

import { safeServerError } from "@/lib/security/route-guards";
import { leaveTeam, memberIds, rotateInvite, teamBoardLock, teamByBoard } from "@/lib/supabase/shift-high-teams";
import { removeMember, setMemberRole, setQuestReviewer } from "@/lib/supabase/whiteboards";
import { memberPatchSchema } from "@/lib/whiteboard/core";
import { guardBoard, readJson } from "@/lib/whiteboard/route-guard";
import { createServiceRoleClient } from "@/utils/supabase/server";

type Params = { params: Promise<{ id: string; userId: string }> };

export async function PATCH(request: Request, { params }: Params) {
  const { id, userId } = await params;
  const guard = await guardBoard(id, "manage");
  if (!guard.ok) return guard.response;
  const parsed = memberPatchSchema.safeParse(await readJson(request));
  if (!parsed.success) return NextResponse.json({ error: "Invalid role" }, { status: 422 });
  try {
    // A SHIFT High teammate stays an editor of the team board while in the team (PS-343).
    if (parsed.data.role && parsed.data.role !== "editor") {
      const locked = await teamBoardLock(createServiceRoleClient(), id, { kind: "member", userId });
      if (locked) return NextResponse.json({ error: locked }, { status: 409 });
    }
    // Owner only (guard "manage"): who may edit, and who may see everyone's quest work.
    if (parsed.data.role) await setMemberRole(id, userId, parsed.data.role);
    if (parsed.data.questReviewer !== undefined) await setQuestReviewer(id, userId, parsed.data.questReviewer);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return safeServerError("Failed to change access", error);
  }
}

export async function DELETE(_request: Request, { params }: Params) {
  const { id, userId } = await params;
  const guard = await guardBoard(id, "manage");
  if (!guard.ok) return guard.response;
  try {
    // On a SHIFT High team board, the owner removing a teammate takes them out of the team as well,
    // so board access keeps following the team and the owner can always remove someone (PS-343).
    const db = createServiceRoleClient();
    const team = await teamByBoard(db, id);
    if (team && userId !== guard.viewer.id) {
      const members = await memberIds(db, team.id);
      if (members.includes(userId)) {
        // Only an owner who is in the team may take someone out of it.
        if (!members.includes(guard.viewer.id)) {
          return NextResponse.json({ error: "เอาคนออกจากทีมได้เฉพาะเจ้าของบอร์ดที่อยู่ในทีม" }, { status: 403 });
        }
        await leaveTeam(db, team.id, userId);
        // A new invite link, so the old one can't bring them straight back.
        await rotateInvite(db, team.id);
      }
    }
    await removeMember(id, userId);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return safeServerError("Failed to remove member", error);
  }
}
