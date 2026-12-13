"use server";

import { revalidatePath } from "next/cache";

import { requireAdmin } from "@/lib/admin/requireAdmin";
import { isFollowUpStatus, parseFollowUpNote } from "@/lib/hackathon/elemental/demo-day-followup";
import { saveDemoDayFollowUp } from "@/lib/supabase/elemental-demo-day-followup";

export type FollowUpSaveResult = { ok: true } | { ok: false; error: string };

const PATH = "/admin/hackathon/elemental/mentoring";

function isId(id: unknown): id is string {
  return typeof id === "string" && /^[0-9a-f-]{36}$/i.test(id);
}

/** Staff record how a follow-up went: a status and a free note. */
export async function saveFollowUp(id: string, status: string, note: string | null): Promise<FollowUpSaveResult> {
  const admin = await requireAdmin();
  const parsed = parseFollowUpNote(note);
  if (!isId(id) || !isFollowUpStatus(status)) return { ok: false, error: "Bad request" };
  if (!parsed.ok) return { ok: false, error: "The note is too long" };
  try {
    const saved = await saveDemoDayFollowUp({ id, status, note: parsed.note, adminId: admin.id });
    if (!saved) return { ok: false, error: "Student not found" };
  } catch (error) {
    console.error("[admin mentoring follow-up] save failed", error instanceof Error ? error.message : "error");
    return { ok: false, error: "Could not save. Try again." };
  }
  revalidatePath(PATH);
  return { ok: true };
}
