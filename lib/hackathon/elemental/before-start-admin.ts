import { teamKey, type ParentState } from "./research";

/**
 * The staff view of the steps before the hand-in: counts first, then one row
 * per paid student who is still holding up their team, oldest first, with
 * only what staff need to follow up. No answers, no research choices, no
 * parent email.
 */

export type BeforeStartAdminMember = {
  /** First name or nickname only. */
  name: string;
  parent: ParentState;
  /** The emailed link still works. */
  parentLinkLive: boolean;
  parentEmailedAt: string | null;
  /** When the parent declined or withdrew. */
  parentDecidedAt: string | null;
  answered: boolean;
};

export type BeforeStartAdminReg = {
  id: string;
  teamId: string | null;
  teamName: string | null;
  paidAt: string | null;
  /** When the sign-up connected Discord. Until then the student can't see the steps. */
  linkedAt: string | null;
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
  team: string | null;
  name: string;
  steps: PendingStep[];
  /** When the oldest pending step started waiting, and what that moment was. */
  since: string | null;
  sinceLabel: string;
};

export type BeforeStartAdminCounts = {
  students: number;
  ready: number;
  noDiscord: number;
  needQuestionnaire: number;
  needParent: number;
  parentNotSent: number;
  parentWaiting: number;
  parentDeclinedOrWithdrawn: number;
  teams: number;
  teamsLocked: number;
  handIns: number;
};

function parentStep(m: BeforeStartAdminMember): PendingStep | null {
  switch (m.parent) {
    case "not_needed":
    case "agreed":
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

function since(reg: BeforeStartAdminReg, m: BeforeStartAdminMember, parent: PendingStep | null) {
  if ((parent === "parent_declined" || parent === "parent_withdrawn") && m.parentDecidedAt) {
    return { since: m.parentDecidedAt, sinceLabel: parent === "parent_declined" ? "declined" : "withdrew" };
  }
  if (!reg.linkedAt) return { since: reg.paidAt, sinceLabel: "paid" };
  if (!m.answered || parent === "parent_not_sent") return { since: reg.linkedAt, sinceLabel: "Discord connected" };
  if (m.parentEmailedAt) return { since: m.parentEmailedAt, sinceLabel: "parent emailed" };
  return { since: reg.linkedAt, sinceLabel: "Discord connected" };
}

export function summarizeBeforeStart(
  regs: readonly BeforeStartAdminReg[],
  handIns: number,
): { counts: BeforeStartAdminCounts; rows: BeforeStartAdminRow[] } {
  const counts: BeforeStartAdminCounts = {
    students: 0,
    ready: 0,
    noDiscord: 0,
    needQuestionnaire: 0,
    needParent: 0,
    parentNotSent: 0,
    parentWaiting: 0,
    parentDeclinedOrWithdrawn: 0,
    teams: 0,
    teamsLocked: 0,
    handIns,
  };
  const rows: BeforeStartAdminRow[] = [];
  const teams = new Map<string, boolean>();

  for (const reg of regs) {
    const key = teamKey(reg.teamId, reg.id);
    if (!teams.has(key)) teams.set(key, false);
    if (!reg.linkedAt) counts.noDiscord += reg.members.length;

    reg.members.forEach((m, i) => {
      counts.students += 1;
      const parent = parentStep(m);
      if (!m.answered) counts.needQuestionnaire += 1;
      if (parent) {
        counts.needParent += 1;
        if (parent === "parent_not_sent") counts.parentNotSent += 1;
        else if (parent === "parent_declined" || parent === "parent_withdrawn") counts.parentDeclinedOrWithdrawn += 1;
        else counts.parentWaiting += 1;
      }
      if (m.answered && !parent) {
        counts.ready += 1;
        return;
      }
      teams.set(key, true);
      const steps: PendingStep[] = [];
      if (!reg.linkedAt) steps.push("discord");
      if (!m.answered) steps.push("questionnaire");
      if (parent) steps.push(parent);
      rows.push({ key: `${reg.id}:${i}`, team: reg.teamName, name: m.name, steps, ...since(reg, m, parent) });
    });
  }

  counts.teams = teams.size;
  counts.teamsLocked = [...teams.values()].filter(Boolean).length;
  // Oldest first: the longest wait is the first to chase. Unknown times go last.
  rows.sort((a, b) => (a.since ?? "9999").localeCompare(b.since ?? "9999"));
  return { counts, rows };
}
