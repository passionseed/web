"use server";

import { revalidatePath } from "next/cache";

import { requireAdmin } from "@/lib/admin/requireAdmin";
import { setGuestCheckedIn } from "@/lib/supabase/elemental-demo-day-guests";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Staff tick or untick a guest on the day. Admin only: checked here, not only by the page. */
export async function toggleGuestCheckedIn(id: string, checkedIn: boolean): Promise<{ ok: boolean }> {
  await requireAdmin();
  if (typeof id !== "string" || !UUID.test(id)) return { ok: false };
  try {
    await setGuestCheckedIn(id, checkedIn === true);
  } catch (error) {
    console.error("[demo day guests] check-in failed", error instanceof Error ? error.message : "error");
    return { ok: false };
  }
  revalidatePath("/admin/hackathon/guests");
  return { ok: true };
}
