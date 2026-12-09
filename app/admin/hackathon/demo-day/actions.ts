"use server";

import { revalidatePath } from "next/cache";

import { requireAdmin } from "@/lib/admin/requireAdmin";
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
