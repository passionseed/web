"use server";

import { revalidatePath } from "next/cache";

import { requireAdmin } from "@/lib/admin/requireAdmin";
import { setHandInPublished } from "@/lib/supabase/hackathon-research";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Staff show or hide one hand-in in the public gallery. */
export async function setGalleryShown(input: { id: string; shown: boolean }): Promise<{ ok: true } | { ok: false; error: string }> {
  await requireAdmin();
  if (typeof input?.id !== "string" || !UUID_RE.test(input.id) || typeof input.shown !== "boolean") {
    return { ok: false, error: "Bad request" };
  }
  try {
    await setHandInPublished(input.id, input.shown);
    revalidatePath("/admin/hackathon/hand-ins");
    revalidatePath("/hackathon/elemental/gallery");
    return { ok: true };
  } catch (error) {
    console.error("[admin/hand-ins] gallery switch failed:", error);
    return { ok: false, error: "Couldn't save. Try again." };
  }
}
