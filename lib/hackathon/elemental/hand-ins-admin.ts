import { memberReady, type BeforeStartAdminReg } from "./before-start-admin";
import { teamKey } from "./research";

/**
 * The staff view of the hand-ins (/admin/hackathon/hand-ins): every team's
 * submitted work, newest first, then the paid teams still without one and
 * whether they can hand in yet.
 */

/** One row of hackathon_event_handins, with the submitter's name looked up. */
export type AdminHandIn = {
  id: string;
  /** Shown in the public gallery (/hackathon/elemental/gallery). */
  isPublished: boolean;
  teamKey: string;
  teamId: string | null;
  projectName: string;
  videoUrl: string;
  description: string;
  prototypeUrl: string | null;
  submittedAt: string;
  updatedAt: string;
  /** Full name or username of the account that saved it last, or null when gone. */
  submittedBy: string | null;
};

export type HandInRow = AdminHandIn & {
  team: string;
  /** The Discord /handin clip for the same team, when there is one. */
  botClipUrl: string | null;
};

export type MissingTeamRow = {
  key: string;
  team: string;
  members: string[];
  /** Someone in the team still owes the questionnaire or a parent's yes, so the web hand-in is locked. */
  locked: boolean;
  /** The team handed in a clip through the Discord bot only. */
  botClipUrl: string | null;
};

export type HandInsSummary = {
  counts: { teams: number; handedIn: number; missing: number; missingLocked: number; botOnly: number };
  handIns: HandInRow[];
  missing: MissingTeamRow[];
};

type Team = { name: string; members: string[]; locked: boolean };

function teamName(reg: BeforeStartAdminReg): string {
  return reg.teamName?.trim() || reg.members.map((m) => m.name).filter(Boolean).join(", ") || "no team name";
}

/**
 * Groups paid sign-ups into teams (same key as the hand-in table) and splits
 * them into handed in and not yet. A hand-in whose team has no paid sign-up
 * still shows, under the team key, so nothing submitted is ever hidden.
 * `botClips` maps hackathon team id to elemental_teams.handin_url.
 */
export function summarizeHandIns(
  regs: readonly BeforeStartAdminReg[],
  handIns: readonly AdminHandIn[],
  botClips: ReadonlyMap<string, string> = new Map(),
): HandInsSummary {
  const teams = new Map<string, Team>();
  for (const reg of regs) {
    const key = teamKey(reg.teamId, reg.id);
    const team = teams.get(key) ?? { name: teamName(reg), members: [], locked: false };
    for (const m of reg.members) {
      if (m.name) team.members.push(m.name);
      if (!memberReady(reg, m)) team.locked = true;
    }
    teams.set(key, team);
  }

  const handedInKeys = new Set(handIns.map((h) => h.teamKey));
  const rows: HandInRow[] = [...handIns]
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .map((h) => ({
      ...h,
      team: teams.get(h.teamKey)?.name ?? "team not in paid sign-ups",
      botClipUrl: h.teamId ? (botClips.get(h.teamId) ?? null) : null,
    }));

  const missing: MissingTeamRow[] = [...teams.entries()]
    .filter(([key]) => !handedInKeys.has(key))
    .map(([key, t]) => ({ key, team: t.name, members: t.members, locked: t.locked, botClipUrl: botClips.get(key) ?? null }))
    .sort((a, b) => Number(a.locked) - Number(b.locked) || a.team.localeCompare(b.team, "th"));

  return {
    counts: {
      teams: teams.size,
      handedIn: rows.filter((r) => teams.has(r.teamKey)).length,
      missing: missing.length,
      missingLocked: missing.filter((m) => m.locked).length,
      botOnly: missing.filter((m) => m.botClipUrl).length,
    },
    handIns: rows,
    missing,
  };
}
