"use server";

import { revalidatePath } from "next/cache";

import { cleanNoteBody, parseOnsiteScore, teamNotesHref } from "@/lib/hackathon/elemental/team-notes";
import { addTeamNote, resolveTeamNotesViewer, setOnsiteScore } from "@/lib/supabase/elemental-team-notes";
import { createClient } from "@/utils/supabase/server";

/**
 * Staff-only writes for the team notes page. Each action checks access again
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
  if (!body) return;
  const staff = await staffFor(teamId);
  if (!staff) return;
  await addTeamNote(teamId, staff, body);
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
