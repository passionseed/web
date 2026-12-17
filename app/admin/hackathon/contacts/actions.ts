"use server";

import { revalidatePath } from "next/cache";

import { requireAdmin } from "@/lib/admin/requireAdmin";
import { isContactStatus } from "@/lib/hackathon/elemental/gallery-contact";
import { setContactStatus } from "@/lib/supabase/elemental-gallery-contacts";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Staff mark one request. Admin only: checked here, not only by the page. */
export async function markContact(id: string, status: string): Promise<{ ok: boolean }> {
  await requireAdmin();
  if (typeof id !== "string" || !UUID.test(id) || !isContactStatus(status)) return { ok: false };
  try {
    await setContactStatus(id, status);
  } catch (error) {
    console.error("[gallery contact] status change failed", error instanceof Error ? error.message : "error");
    return { ok: false };
  }
  revalidatePath("/admin/hackathon/contacts");
  return { ok: true };
}
