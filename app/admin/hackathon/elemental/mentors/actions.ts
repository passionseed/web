"use server";

import { revalidatePath } from "next/cache";

import { requireAdmin } from "@/lib/admin/requireAdmin";
import { setElementalMentorApproved } from "@/lib/supabase/elemental-mentor-admin";

export type MentorAdminResult = { ok: true } | { ok: false; error: string };

const PATH = "/admin/hackathon/elemental/mentors";

function isId(id: unknown): id is string {
  return typeof id === "string" && /^[0-9a-f-]{36}$/i.test(id);
}

/** Approve a mentor (teams then see their open hours) or take the approval back. */
export async function setMentorApproval(id: string, approved: boolean): Promise<MentorAdminResult> {
  await requireAdmin();
  if (!isId(id) || typeof approved !== "boolean") return { ok: false, error: "Bad request" };
  try {
    const found = await setElementalMentorApproved(id, approved);
    if (!found) return { ok: false, error: "Not on the Elemental mentor list" };
  } catch (error) {
    console.error("[admin mentors] approval failed", error instanceof Error ? error.message : "error");
    return { ok: false, error: "Did not save. Try again." };
  }
  revalidatePath(PATH);
  return { ok: true };
}
