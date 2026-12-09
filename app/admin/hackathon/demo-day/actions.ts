"use server";

import { revalidatePath } from "next/cache";

import { requireAdmin } from "@/lib/admin/requireAdmin";
import { saveLetterSettings, uploadLetterAsset } from "@/lib/supabase/elemental-demo-day-letters";
import { findTeamByPlot, inviteTeam, revokeInvite } from "@/lib/supabase/elemental-demo-day-rsvp";

const PATH = "/admin/hackathon/demo-day";

export type InviteResult = { invited: string[]; notFound: string[] } | { error: string };

/** Invite teams by plot label, one or many (one per line or comma), e.g. "fire-88". */
export async function inviteByPlots(_prev: InviteResult | null, formData: FormData): Promise<InviteResult> {
  const admin = await requireAdmin();
  const labels = String(formData.get("plots") ?? "")
    .split(/[\s,]+/)
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean)
    .slice(0, 60);
  if (!labels.length) return { error: "Type at least one plot, like fire-88." };
  const invited: string[] = [];
  const notFound: string[] = [];
  try {
    for (const label of labels) {
      const team = await findTeamByPlot(label);
      if (!team) {
        notFound.push(label);
        continue;
      }
      await inviteTeam(team.id, admin.id);
      invited.push(label);
    }
  } catch (error) {
    console.error("[admin demo day] invite failed", error instanceof Error ? error.message : "error");
    return { error: "Couldn't save. Try again." };
  }
  revalidatePath(PATH);
  return { invited, notFound };
}

export async function revokeTeam(teamId: string): Promise<void> {
  await requireAdmin();
  if (!/^[0-9a-f-]{36}$/i.test(teamId)) return;
  await revokeInvite(teamId);
  revalidatePath(PATH);
}

export type LetterSettingsResult = { ok: true; message: string } | { ok: false; message: string };

/** Who signs and how the letter reads (Angpao, 2026-12-09). */
export async function saveLetterSettingsAction(_prev: LetterSettingsResult | null, formData: FormData): Promise<LetterSettingsResult> {
  const admin = await requireAdmin();
  const get = (k: string) => String(formData.get(k) ?? "");
  try {
    await saveLetterSettings(
      { signerName: get("signerName"), signerTitle: get("signerTitle"), orgName: get("orgName"), orgAddress: get("orgAddress"), contact: get("contact") },
      admin.id,
    );
  } catch (error) {
    console.error("[admin demo day] letter settings failed", error instanceof Error ? error.message : "error");
    return { ok: false, message: "Couldn't save. Try again." };
  }
  revalidatePath(PATH);
  return { ok: true, message: "Saved." };
}

/** The signer's signature or the stamp, as a PNG or JPEG (up to 2 MB). */
export async function uploadLetterAssetAction(_prev: LetterSettingsResult | null, formData: FormData): Promise<LetterSettingsResult> {
  const admin = await requireAdmin();
  const kind = formData.get("kind") === "stamp" ? "stamp" : "signature";
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) return { ok: false, message: "Choose an image first." };
  try {
    const r = await uploadLetterAsset(kind, Buffer.from(await file.arrayBuffer()), admin.id);
    if (r === "too_big") return { ok: false, message: "Too big: up to 2 MB." };
    if (r === "bad_image") return { ok: false, message: "Use a PNG or JPEG." };
  } catch (error) {
    console.error("[admin demo day] asset upload failed", error instanceof Error ? error.message : "error");
    return { ok: false, message: "Couldn't upload. Try again." };
  }
  revalidatePath(PATH);
  return { ok: true, message: kind === "signature" ? "Signature uploaded." : "Stamp uploaded." };
}
