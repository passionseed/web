"use server";

import { revalidatePath } from "next/cache";

import { offlineConsentSchema, type OfflineConsentInput } from "@/lib/hackathon/elemental/research";
import { requireAdmin } from "@/lib/security/route-guards";
import { clearOfflineParentConsent, recordOfflineParentConsent } from "@/lib/supabase/hackathon-research";

export type OfflineConsentResult = { ok: true } | { ok: false; error: string };

const PAGE = "/admin/hackathon/before-start";
const SYSTEM_ERROR = "Couldn't save. Reload the page and try again.";

async function staffUserId(): Promise<string | null> {
  const guard = await requireAdmin();
  return guard.ok ? guard.value.userId : null;
}

/**
 * Staff record a parent's sign-off that came by LINE or on paper, for a
 * student whose parent never answered the email. It unlocks the team's
 * hand-in and is never a research yes (research.ts, researchCounts).
 */
export async function markParentConsentOffline(input: OfflineConsentInput): Promise<OfflineConsentResult> {
  const staff = await staffUserId();
  if (!staff) return { ok: false, error: "Admins only." };
  const parsed = offlineConsentSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Check the note and how it came in." };
  }
  try {
    const saved = await recordOfflineParentConsent({ ...parsed.data, staffUserId: staff });
    if (!saved) {
      return {
        ok: false,
        error: "Not saved: the parent has answered on the link since, or it's already recorded. Reload to see.",
      };
    }
    console.info(`[admin/before-start] offline parent sign-off recorded for member ${parsed.data.memberId} by ${staff}`);
    revalidatePath(PAGE);
    return { ok: true };
  } catch (error) {
    console.error("[admin/before-start] offline parent sign-off failed:", error instanceof Error ? error.message : error);
    return { ok: false, error: SYSTEM_ERROR };
  }
}

/** Undo: recorded by mistake, or the parent took it back. The team's hand-in locks again. */
export async function undoParentConsentOffline(memberId: string): Promise<OfflineConsentResult> {
  const staff = await staffUserId();
  if (!staff) return { ok: false, error: "Admins only." };
  const id = offlineConsentSchema.shape.memberId.safeParse(memberId);
  if (!id.success) return { ok: false, error: SYSTEM_ERROR };
  try {
    const cleared = await clearOfflineParentConsent(id.data);
    if (!cleared) return { ok: false, error: "Already undone. Reload to see." };
    console.info(`[admin/before-start] offline parent sign-off undone for member ${id.data} by ${staff}`);
    revalidatePath(PAGE);
    return { ok: true };
  } catch (error) {
    console.error("[admin/before-start] offline parent sign-off undo failed:", error instanceof Error ? error.message : error);
    return { ok: false, error: SYSTEM_ERROR };
  }
}
