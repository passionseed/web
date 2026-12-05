import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";

import { INVITE_CODE_RE, elementalPriceBaht } from "./registration";

/**
 * Joining, starting and leaving a team after signing up, from a person's own
 * page (Angpao, 2026-11-27: "make it able to join and leave team like when we
 * do the next decade there will be team code"). The team code is the first
 * 8 characters of the code in the team's invite link, so it needs nothing new
 * in the database.
 *
 * Shared by the page and the API route, so both apply the same rules.
 */

/** The sign-up that is changing teams, as the rules need it. */
export type TeamChanger = {
  status: "pending" | "review" | "paid" | "cancelled";
  memberCount: number;
  amountBaht: number;
  teamId: string | null;
  /** Signed up on a friend's buddy pass: its price belongs to the pass, not to a team. */
  onBuddyPass: boolean;
};

/** Team changes are open until ELEMENTAL.teamChangeClosesAt (Angpao, 2026-11-28). */
export function teamChangeOpen(now: Date = new Date()): boolean {
  return now.getTime() <= new Date(ELEMENTAL.teamChangeClosesAt).getTime();
}

/**
 * How much of an invite code makes the team code. 8 hex characters is 4.3
 * billion codes: short enough to read to a friend, and with a few hundred
 * teams two of them sharing a code is a one in a hundred thousand chance
 * (then that code finds no team, and the invite link still works).
 */
export const TEAM_CODE_LENGTH = 8;
const TEAM_CODE_RE = new RegExp(`^[0-9a-f]{${TEAM_CODE_LENGTH}}$`);

/**
 * The team code from what a person typed or pasted: the 8-character code
 * (spaces and dashes are fine, any case), a whole invite code, or a whole
 * invite link with ?team=. Returns 8 or 12 characters.
 */
export function parseTeamCode(raw: string): string | null {
  const text = raw.trim();
  const fromLink = /[?&]team=([0-9a-fA-F]{12})(?![0-9a-fA-F])/.exec(text)?.[1];
  const code = (fromLink ?? text.replace(/[\s-]/g, "")).toLowerCase();
  return TEAM_CODE_RE.test(code) || INVITE_CODE_RE.test(code) ? code : null;
}

/** A team's code as shown and read aloud: "0123 4567". */
export function formatTeamCode(inviteCode: string): string {
  return inviteCode.slice(0, TEAM_CODE_LENGTH).replace(/(.{4})(?=.)/g, "$1 ");
}

export type TeamChangeError =
  | "closed"
  | "cancelled"
  | "in_team"
  | "not_in_team"
  | "same_team"
  | "team_not_found"
  | "team_full"
  | "not_starter"
  | "member_not_found";

/** Why this sign-up can't join that team, or null when it can. */
export function joinTeamError(
  reg: TeamChanger,
  team: { id: string; spotsLeft: number } | null,
): TeamChangeError | null {
  if (reg.status === "cancelled") return "cancelled";
  // One team at a time: leave the old one first, so nobody changes teams by accident.
  if (reg.teamId) return "in_team";
  if (!team) return "team_not_found";
  if (team.spotsLeft < reg.memberCount) return "team_full";
  return null;
}

/**
 * Why this sign-up can't move from its team to that one, or null when it can.
 * A move is a leave and a join in one step, asked for from a team's invite
 * link by someone already in another team (Big, 2026-11-28: joining a team
 * "when u alr reg as 199 alone or 149" didn't work).
 */
export function switchTeamError(
  reg: TeamChanger,
  team: { id: string; spotsLeft: number } | null,
): TeamChangeError | null {
  if (reg.status === "cancelled") return "cancelled";
  if (!reg.teamId) return "not_in_team";
  if (!team) return "team_not_found";
  if (team.id === reg.teamId) return "same_team";
  if (team.spotsLeft < reg.memberCount) return "team_full";
  return null;
}

/** Why this sign-up can't start a team, or null when it can. */
export function createTeamError(reg: TeamChanger): TeamChangeError | null {
  if (reg.status === "cancelled") return "cancelled";
  return reg.teamId ? "in_team" : null;
}

/** Why this sign-up can't leave its team, or null when it can. */
export function leaveTeamError(reg: TeamChanger): TeamChangeError | null {
  if (reg.status === "cancelled") return "cancelled";
  return reg.teamId ? null : "not_in_team";
}

/**
 * Why the person who started a team can't take that sign-up out of it, or null
 * when they can (Angpao, 2026-12-01: the starter can remove someone, who then
 * comes alone). Only from the starter's own page, only someone else on the same
 * team, and never a cancelled sign-up.
 */
export function removeMemberError(
  starter: TeamChanger & { id: string; isTeamStarter: boolean },
  member: { id: string; teamId: string | null; status: TeamChanger["status"] } | null,
): TeamChangeError | null {
  if (starter.status === "cancelled") return "cancelled";
  if (!starter.teamId) return "not_in_team";
  if (!starter.isTeamStarter) return "not_starter";
  if (!member || member.id === starter.id || member.teamId !== starter.teamId || member.status === "cancelled") return "member_not_found";
  return null;
}

/**
 * What the sign-up costs after the change.
 * - Money already sent stays as it is: a paid sign-up, or one whose slip is
 *   being checked, keeps its amount (no refund and nothing more to pay). One
 *   that paid the solo price keeps its buddy pass in a team, so the ฿50 it
 *   paid over the group price comes back as ฿50 off for a friend
 *   (lib/hackathon/elemental/buddy-pass.ts).
 * - A friend on a buddy pass keeps the pass's price.
 * - A sign-up that hasn't paid yet gets the price of where it now stands:
 *   the group price in a team, the solo price alone, as at sign-up.
 */
export function amountAfterTeamChange(reg: TeamChanger, inTeam: boolean): number {
  if (reg.status !== "pending" || reg.onBuddyPass) return reg.amountBaht;
  return elementalPriceBaht(reg.memberCount, inTeam);
}
