"use server";

import { revalidatePath } from "next/cache";

import { requireAdmin } from "@/lib/admin/requireAdmin";
import { amountAfterTeamChange, teamChangeOpen } from "@/lib/hackathon/elemental/team-change";
import { unteamOnIsland } from "@/lib/supabase/elemental-team-roster";
import { getTeamMemberForRemoval, setRegistrationTeam } from "@/lib/supabase/hackathon-event-registrations";
import { closeOpenReportsAbout, setReportStatus } from "@/lib/supabase/hackathon-member-reports";

export type TeamAdminResult = { ok: true; message: string } | { ok: false; error: string };

const PATH = "/admin/hackathon/elemental/teams";

function isId(id: unknown): id is string {
  return typeof id === "string" && /^[0-9a-f-]{36}$/i.test(id);
}

/**
 * Staff take a sign-up out of its team (Big, 2026-12-06), at any time, also
 * after web team changes close. Same as the team starter's "เอาออก": they
 * stay signed up and come alone, money already sent stays, an unpaid sign-up
 * gets the solo price. Then the island: off the island team, so the bot's
 * channel sweep takes away the team room and board. Open reports about them
 * on that team are closed as "removed". `teamId` is the team the page showed,
 * so a stale page never takes someone out of a team they've already left.
 */
export async function takeOutOfTeam(registrationId: string, teamId: string): Promise<TeamAdminResult> {
  const admin = await requireAdmin();
  if (!isId(registrationId) || !isId(teamId)) return { ok: false, error: "Bad request" };
  const member = await getTeamMemberForRemoval(registrationId);
  if (!member || member.status === "cancelled") return { ok: false, error: "Sign-up not found" };
  if (member.teamId !== teamId) return { ok: false, error: "They're no longer on this team. Refresh the page." };

  await setRegistrationTeam(member.id, null, amountAfterTeamChange(member, false));
  let island: Awaited<ReturnType<typeof unteamOnIsland>> | "failed";
  try {
    island = await unteamOnIsland(member.id, admin.id);
  } catch (error) {
    console.error("[admin teams] island step failed", error instanceof Error ? error.message : "error");
    island = "failed";
  }
  await closeOpenReportsAbout(member.id, teamId, admin.id).catch((error: unknown) => {
    console.error("[admin teams] closing reports failed", error instanceof Error ? error.message : "error");
  });
  revalidatePath(PATH);
  return { ok: true, message: islandMessage(island) };
}

function islandMessage(island: "done" | "none" | "not_set_up" | "failed"): string {
  if (island === "done") return "Taken out. The bot removes their team room and board access on its next channel sweep.";
  if (island === "none") return "Taken out. They weren't on the island team yet, so there's nothing to change in Discord.";
  const sync = teamChangeOpen()
    ? "The bot's web team sync takes them off the island team within 30 minutes."
    : "The island still has them on the team: ask Big to apply migration 20261206190000, or take them off in Discord.";
  return island === "failed" ? `Taken out on the web, but the island step failed. ${sync}` : `Taken out on the web. ${sync}`;
}

/** No action needed: the report is kept, marked dismissed. */
export async function dismissReport(id: string): Promise<TeamAdminResult> {
  const admin = await requireAdmin();
  if (!isId(id)) return { ok: false, error: "Bad request" };
  await setReportStatus(id, "dismissed", admin.id);
  revalidatePath(PATH);
  return { ok: true, message: "Dismissed." };
}

/** Back to open (a mistaken click). Refused when the same person has another open report about the same teammate. */
export async function reopenReport(id: string): Promise<TeamAdminResult> {
  const admin = await requireAdmin();
  if (!isId(id)) return { ok: false, error: "Bad request" };
  try {
    await setReportStatus(id, "open", admin.id);
  } catch {
    return { ok: false, error: "Couldn't reopen: there may be another open report from the same student about the same teammate." };
  }
  revalidatePath(PATH);
  return { ok: true, message: "Reopened." };
}
