"use server";

import { revalidatePath } from "next/cache";

import { cleanNoteBody, parseNoteKind, parseOnsiteScore, teamNotesHref } from "@/lib/hackathon/elemental/team-notes";
import { addTeamNote, resolveTeamNotesViewer, setOnsiteScore } from "@/lib/supabase/elemental-team-notes";
import { createClient } from "@/utils/supabase/server";

/**
 * Staff-only writes for the team notes page. A note carries the kind its
 * writer picked (memo: staff only; team: the team reads it). The quick scale
 * posts the same 0-100 score as the exact field. Each action checks access again
 * on the server (a form post can come from anywhere): only the staff view may
 * write. Anything else, or bad input, is ignored without saying why.
 */
async function staffFor(teamId: string) {
  const {
    data: { user },
  } = await (await createClient()).auth.getUser();
  const found = await resolveTeamNotesViewer(user, teamId);
  return found?.viewer.role === "staff" ? found.viewer : null;
}

export async function addTeamNoteAction(formData: FormData): Promise<void> {
  const teamId = String(formData.get("teamId") ?? "");
  const body = cleanNoteBody(formData.get("body"));
  // The writer must pick who reads it; no kind, no note.
  const kind = parseNoteKind(formData.get("kind"));
  if (!body || !kind) return;
  const staff = await staffFor(teamId);
  if (!staff) return;
  await addTeamNote(teamId, staff, body, kind);
  revalidatePath(teamNotesHref(teamId));
}

export async function setOnsiteScoreAction(formData: FormData): Promise<void> {
  const teamId = String(formData.get("teamId") ?? "");
  const score = parseOnsiteScore(formData.get("score"));
  if (score === null) return;
  const staff = await staffFor(teamId);
  if (!staff) return;
  await setOnsiteScore(teamId, staff.userId, score);
  revalidatePath(teamNotesHref(teamId));
}
