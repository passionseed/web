import { offlineConsentAllowed, parentBlocksHandIn, teamKey, type OfflineConsentVia, type ParentState } from "./research";

/**
 * The staff view of the steps before the hand-in: counts first, then one row
 * per paid student who is still holding up their team, oldest first, with
 * only what staff need to follow up. No answers, no research choices, no
 * parent email.
 */

/** A parent sign-off staff recorded from LINE or paper. */
export type OfflineConsentRecord = {
  at: string;
  via: OfflineConsentVia | null;
  note: string | null;
  /** The staff member's name, or null when their account is gone. */
  by: string | null;
};

export type BeforeStartAdminMember = {
  /** hackathon_event_registration_members.id, for the staff override. */
  id: string;
  /** First name or nickname only. */
  name: string;
  parent: ParentState;
  /** The emailed link still works. */
  parentLinkLive: boolean;
  parentEmailedAt: string | null;
  /** When the parent declined or withdrew. */
  parentDecidedAt: string | null;
  answered: boolean;
  offline: OfflineConsentRecord | null;
};

export type BeforeStartAdminReg = {
  id: string;
  teamId: string | null;
  teamName: string | null;
  paidAt: string | null;
  /** When the sign-up connected Discord. Until then the student can't see the steps. */
  linkedAt: string | null;
  /**
   * A one-person sign-up. In a group nobody can answer the questionnaire for
   * themselves yet (research.ts, soloSignUp), so only the parent step counts;
   * staff unblock a parent who answered by LINE or paper here as for anyone.
   */
  solo: boolean;
  members: BeforeStartAdminMember[];
};

export type PendingStep =
  | "discord"
  | "questionnaire"
  | "parent_not_sent"
  | "parent_waiting"
  | "parent_link_expired"
  | "parent_declined"
  | "parent_withdrawn";

export const PENDING_STEP_LABEL: Record<PendingStep, string> = {
  discord: "Discord not connected (can't see the steps yet)",
  questionnaire: "Questionnaire",
  parent_not_sent: "Parent: no email sent yet",
  parent_waiting: "Parent: emailed, not answered",
  parent_link_expired: "Parent: link expired, needs a new one",
  parent_declined: "Parent: declined",
  parent_withdrawn: "Parent: withdrew",
};

export type BeforeStartAdminRow = {
  key: string;
  memberId: string;
  team: string | null;
  name: string;
  steps: PendingStep[];
  /** The parent hasn't answered on the link, so staff may record a LINE or paper sign-off. */
  canMarkOffline: boolean;
  /** Under 20 with no parent's yes: no certificate until the parent says yes. */
  noCertificate: boolean;
  /** This row keeps the team from handing in (the questionnaire, or a parent's no). A parent who hasn't answered doesn't. */
  blocksHandIn: boolean;
  /** When the oldest pending step started waiting, and what that moment was. */
  since: string | null;
  sinceLabel: string;
};

/** A student whose parent sign-off staff recorded from LINE or paper, still standing. */
export type BeforeStartOfflineRow = OfflineConsentRecord & {
  key: string;
  memberId: string;
  team: string | null;
  name: string;
};

export const OFFLINE_VIA_LABEL: Record<OfflineConsentVia, string> = { line: "LINE", paper: "Paper" };

export type BeforeStartAdminCounts = {
  students: number;
  ready: number;
  noDiscord: number;
  needQuestionnaire: number;
  needParent: number;
  parentNotSent: number;
  parentWaiting: number;
  parentDeclinedOrWithdrawn: number;
  /** Parent sign-offs staff recorded from LINE or paper. */
  parentOffline: number;
  /** Students under 20 with no parent's yes: no certificate until then. */
  noCertificate: number;
  teams: number;
  teamsLocked: number;
  handIns: number;
};

function parentStep(m: BeforeStartAdminMember): PendingStep | null {
  switch (m.parent) {
    case "not_needed":
    case "agreed":
    case "agreed_offline":
      return null;
    case "not_sent":
      return "parent_not_sent";
    case "waiting":
      return m.parentLinkLive ? "parent_waiting" : "parent_link_expired";
    case "declined":
      return "parent_declined";
    case "withdrawn":
      return "parent_withdrawn";
  }
}

/**
 * This member doesn't keep the team from handing in (the same rule as
 * research.ts memberReady): the questionnaire is answered where they owe it
 * and the parent hasn't said no. A parent who hasn't answered doesn't count.
 */
export function memberReady(reg: Pick<BeforeStartAdminReg, "solo">, m: BeforeStartAdminMember): boolean {
  // Since 2026-12-10 17:55 (Angpao) the start questionnaire doesn't lock the hand-in either: only a parent's no does.
  void reg;
  return !parentBlocksHandIn(m.parent);
}

function since(reg: BeforeStartAdminReg, m: BeforeStartAdminMember, parent: PendingStep | null) {
  if ((parent === "parent_declined" || parent === "parent_withdrawn") && m.parentDecidedAt) {
    return { since: m.parentDecidedAt, sinceLabel: parent === "parent_declined" ? "declined" : "withdrew" };
  }
  if (!reg.linkedAt) return { since: reg.paidAt, sinceLabel: "paid" };
  if ((reg.solo && !m.answered) || parent === "parent_not_sent") return { since: reg.linkedAt, sinceLabel: "Discord connected" };
  if (m.parentEmailedAt) return { since: m.parentEmailedAt, sinceLabel: "parent emailed" };
  return { since: reg.linkedAt, sinceLabel: "Discord connected" };
}

export function summarizeBeforeStart(
  regs: readonly BeforeStartAdminReg[],
  handIns: number,
): { counts: BeforeStartAdminCounts; rows: BeforeStartAdminRow[]; offline: BeforeStartOfflineRow[] } {
  const counts: BeforeStartAdminCounts = {
    students: 0,
    ready: 0,
    noDiscord: 0,
    needQuestionnaire: 0,
    needParent: 0,
    parentNotSent: 0,
    parentWaiting: 0,
    parentDeclinedOrWithdrawn: 0,
    parentOffline: 0,
    noCertificate: 0,
    teams: 0,
    teamsLocked: 0,
    handIns,
  };
  const rows: BeforeStartAdminRow[] = [];
  const offline: BeforeStartOfflineRow[] = [];
  const teams = new Map<string, boolean>();

  for (const reg of regs) {
    const key = teamKey(reg.teamId, reg.id);
    if (!teams.has(key)) teams.set(key, false);
    if (!reg.linkedAt) counts.noDiscord += reg.members.length;

    reg.members.forEach((m, i) => {
      counts.students += 1;
      const parent = parentStep(m);
      const rowKey = `${reg.id}:${i}`;
      if (m.parent === "agreed_offline" && m.offline) {
        counts.parentOffline += 1;
        offline.push({ key: rowKey, memberId: m.id, team: reg.teamName, name: m.name, ...m.offline });
      }
      const owesAnswers = reg.solo && !m.answered;
      if (owesAnswers) counts.needQuestionnaire += 1;
      if (parent) {
        counts.needParent += 1;
        if (parent === "parent_not_sent") counts.parentNotSent += 1;
        else if (parent === "parent_declined" || parent === "parent_withdrawn") counts.parentDeclinedOrWithdrawn += 1;
        else counts.parentWaiting += 1;
      }
      if (!owesAnswers && !parent) {
        counts.ready += 1;
        return;
      }
      const blocksHandIn = !memberReady(reg, m);
      if (blocksHandIn) teams.set(key, true);
      if (parent) counts.noCertificate += 1;
      const steps: PendingStep[] = [];
      if (!reg.linkedAt) steps.push("discord");
      if (owesAnswers) steps.push("questionnaire");
      if (parent) steps.push(parent);
      rows.push({
        key: rowKey,
        memberId: m.id,
        team: reg.teamName,
        name: m.name,
        steps,
        canMarkOffline: offlineConsentAllowed(m.parent),
        noCertificate: parent !== null,
        blocksHandIn,
        ...since(reg, m, parent),
      });
    });
  }

  counts.teams = teams.size;
  counts.teamsLocked = [...teams.values()].filter(Boolean).length;
  // Oldest first: the longest wait is the first to chase. Unknown times go last.
  rows.sort((a, b) => (a.since ?? "9999").localeCompare(b.since ?? "9999"));
  // Newest first: the one just recorded is the one to check or undo.
  offline.sort((a, b) => b.at.localeCompare(a.at));
  return { counts, rows, offline };
}
