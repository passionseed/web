import { countDevices } from "./link-views";
import { shareCode, shareSource } from "./share";
import { paidAt } from "./share-rules";
import { proofUnlocks, type StoryProofRow } from "./story-proof";
import { clampStyle, readStyle, type TeamNameStyle } from "./team-style";

/**
 * The public team board (/hackathon/elemental/leaderboard). Big, 2026-12-02:
 * the board no longer counts paid seats or devices. A team is ranked once
 * staff approve an Instagram Story proof from any member, in the order the
 * proofs were approved (first approved is #1). Named teams without one are
 * listed under the ranked ones, unranked. Pure; the database side is
 * lib/supabase/hackathon-leaderboard.ts.
 *
 * devices and paid are still worked out for the share pages and staff views;
 * the public board never shows or ranks by them.
 *
 * - A team's numbers are the sums over every member's own link
 *   (?src=share-<shareCode(registration id)>). A sign-up without a team is a
 *   one-person team.
 * - Only what happened up to sign-up close counts: views by then, and paid
 *   sign-ups whose slip came in by then (paidAt). So the final board really
 *   is final.
 * - Students are mostly minors: a team is listed only under a board name a
 *   member typed (never the sign-up's "ทีม<nickname>" default), with its
 *   schools. Never a person's name, nickname or contact.
 */

export type BoardTeamRow = {
  id: string;
  boardName: string | null;
  style: unknown;
  hidden: boolean;
  /** When the board name was first set (renames keep it): the lobby lists teams in the order they arrived. */
  nameSetAt?: string | null;
};

export type BoardRegistrationRow = {
  id: string;
  teamId: string | null;
  /** Without a team: the board name it set. */
  boardName: string | null;
  status: string;
  memberCount: number;
  /** The link this sign-up came through. */
  source: string | null;
  createdAt: string;
  /** The slip's storage path: its file name holds the upload time (paidAt). */
  slipPath: string | null;
  style: unknown;
  hidden: boolean;
  schools: string[];
  /** Without a team: when its board name was first set. */
  nameSetAt?: string | null;
};

export type BoardView = { source: string; ipHash: string; createdAt?: string };

/** One team's numbers, before hiding and ranking. */
export type BoardEntry = {
  /** Public and stable: "t" + the team id's first 10 hex, or "s" + the solo sign-up's share code. */
  key: string;
  /** The team id, or the registration id of a sign-up without a team. Server only. */
  id: string;
  solo: boolean;
  /** Null until a member sets one; such a team is never listed. */
  name: string | null;
  /** Clamped to what a staff-approved Story proof unlocks. */
  style: TeamNameStyle;
  schools: string[];
  devices: number;
  paid: number;
  hidden: boolean;
  /** When staff first approved a live Instagram Story proof from any member; null without one. Ranks the board. */
  storyProofAt?: string | null;
  /** People signed up in the team (a group sign-up counts each member). The lobby's head count. */
  people?: number;
  /** Of those, the ones whose own sign-up is paid (not the friends their links brought in). */
  paidPeople?: number;
  /** When the board name was first set, or null. */
  nameSetAt?: string | null;
};

/** A row as the public page and API show it. */
export type PublicBoardEntry = Pick<BoardEntry, "key" | "solo" | "style" | "schools"> & {
  name: string;
  /** Null: named but no approved Story proof yet (listed under the ranked teams). */
  rank: number | null;
};

export function boardKey(r: { teamId: string | null; registrationId: string }): string {
  return r.teamId ? `t${r.teamId.replace(/-/g, "").slice(0, 10).toLowerCase()}` : `s${shareCode(r.registrationId)}`;
}

/** "โรงเรียนเตรียมอุดมศึกษา " → "เตรียมอุดมศึกษา". Free text from the sign-up form, so it is trimmed and capped. */
export function tidySchool(raw: string): string {
  return raw
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^(โรงเรียน|รร\.?)\s*/, "")
    .slice(0, 60)
    .trim();
}

/** Distinct schools, most members first, then in the order they were seen. */
export function teamSchools(raw: string[]): string[] {
  const counts = new Map<string, { name: string; n: number; first: number }>();
  raw.forEach((s, i) => {
    const name = tidySchool(s);
    if (!name) return;
    const key = name.toLowerCase().replace(/[\s.]/g, "");
    const seen = counts.get(key);
    if (seen) seen.n += 1;
    else counts.set(key, { name, n: 1, first: i });
  });
  return [...counts.values()].sort((a, b) => b.n - a.n || a.first - b.first).map((c) => c.name);
}

const before = (iso: string | undefined, endsAt: Date) => !iso || new Date(iso).getTime() <= endsAt.getTime();

/** A paid seat that counts: paid, and its slip came in by close (not just signed up by then). */
export function countsAsPaid(r: Pick<BoardRegistrationRow, "status" | "createdAt" | "slipPath">, endsAt: Date): boolean {
  return r.status === "paid" && before(paidAt({ slipPath: r.slipPath, createdAt: r.createdAt }), endsAt);
}

/** Every team's numbers, hidden and unnamed ones and ones without devices included (the pay page needs them too). */
export function buildBoard(input: {
  teams: BoardTeamRow[];
  registrations: BoardRegistrationRow[];
  views: BoardView[];
  /** Counting stops here (elementalCountingEndsAt()). */
  endsAt: Date;
  /** Instagram Story proofs: one staff approved, from any member, shows every part of the team's style and ranks the team. */
  storyProofs?: readonly Pick<StoryProofRow, "registrationId" | "revokedAt" | "approvedAt">[];
}): BoardEntry[] {
  const proofs = input.storyProofs ?? [];
  /** The earliest live approval among these sign-ups, or null. */
  const firstProof = (ids: string[]): string | null => {
    const set = new Set(ids);
    const times = proofs.filter((p) => set.has(p.registrationId) && proofUnlocks(p) && p.approvedAt).map((p) => p.approvedAt as string);
    return times.length ? times.reduce((a, b) => (new Date(b).getTime() < new Date(a).getTime() ? b : a)) : null;
  };
  const viewsBySource = new Map<string, { ipHash: string }[]>();
  for (const v of input.views) {
    if (!before(v.createdAt, input.endsAt)) continue;
    const list = viewsBySource.get(v.source) ?? [];
    list.push({ ipHash: v.ipHash });
    viewsBySource.set(v.source, list);
  }
  const paidBySource = new Map<string, number>();
  for (const r of input.registrations) {
    if (!r.source || !countsAsPaid(r, input.endsAt)) continue;
    paidBySource.set(r.source, (paidBySource.get(r.source) ?? 0) + Math.max(1, r.memberCount));
  }
  const linkNumbers = (registrationId: string) => {
    const source = shareSource(shareCode(registrationId));
    const views = viewsBySource.get(source);
    return { devices: views ? countDevices(views) : 0, paid: paidBySource.get(source) ?? 0 };
  };

  const teams = new Map(input.teams.map((t) => [t.id, t]));
  const grouped = new Map<string, { team: BoardTeamRow; regs: BoardRegistrationRow[] }>();
  const out: BoardEntry[] = [];

  for (const r of input.registrations) {
    if (r.status === "cancelled") continue;
    const team = r.teamId ? teams.get(r.teamId) : undefined;
    if (team) {
      const g = grouped.get(team.id) ?? { team, regs: [] };
      g.regs.push(r);
      grouped.set(team.id, g);
      continue;
    }
    const { devices, paid } = linkNumbers(r.id);
    const storyProofAt = firstProof([r.id]);
    out.push({
      key: boardKey({ teamId: null, registrationId: r.id }),
      id: r.id,
      solo: true,
      name: r.boardName?.trim() || null,
      style: clampStyle(readStyle(r.style), devices, storyProofAt !== null),
      schools: teamSchools(r.schools),
      devices,
      paid,
      hidden: r.hidden,
      storyProofAt,
      people: Math.max(1, r.memberCount),
      paidPeople: r.status === "paid" ? Math.max(1, r.memberCount) : 0,
      nameSetAt: r.nameSetAt ?? null,
    });
  }

  for (const { team, regs } of grouped.values()) {
    let devices = 0;
    let paid = 0;
    for (const r of regs) {
      const n = linkNumbers(r.id);
      devices += n.devices;
      paid += n.paid;
    }
    const storyProofAt = firstProof(regs.map((r) => r.id));
    out.push({
      key: boardKey({ teamId: team.id, registrationId: regs[0].id }),
      id: team.id,
      solo: false,
      name: team.boardName?.trim() || null,
      style: clampStyle(readStyle(team.style), devices, storyProofAt !== null),
      schools: teamSchools(regs.flatMap((r) => r.schools)),
      devices,
      paid,
      hidden: team.hidden,
      storyProofAt,
      people: regs.reduce((n, r) => n + Math.max(1, r.memberCount), 0),
      paidPeople: regs.reduce((n, r) => n + (r.status === "paid" ? Math.max(1, r.memberCount) : 0), 0),
      nameSetAt: team.nameSetAt ?? null,
    });
  }
  return out;
}

/** Why a team isn't on the public board, or null when it is. */
export function offBoardReason(e: Pick<BoardEntry, "name" | "hidden">): "name" | "hidden" | null {
  if (e.hidden) return "hidden";
  if (!e.name) return "name";
  return null;
}

/** Earlier first; a missing time sorts last, and two missing times are level. */
function byTime(a: string | null | undefined, b: string | null | undefined): number {
  if (!a || !b) return Number(!a) - Number(!b);
  return new Date(a).getTime() - new Date(b).getTime();
}

/**
 * The public board: every named team that isn't hidden. Teams with an
 * approved Story proof come first, ranked 1, 2, 3 in the order staff
 * approved them; the rest follow unranked (rank null), in the order they
 * set their name.
 */
export function rankBoard(entries: BoardEntry[]): PublicBoardEntry[] {
  const shown = entries
    .filter((e): e is BoardEntry & { name: string } => offBoardReason(e) === null)
    .sort(
      (a, b) =>
        byTime(a.storyProofAt, b.storyProofAt) ||
        byTime(a.nameSetAt, b.nameSetAt) ||
        a.name.localeCompare(b.name, "th") ||
        a.key.localeCompare(b.key),
    );
  return shown.map((e, i) => ({
    key: e.key,
    solo: e.solo,
    name: e.name,
    style: e.style,
    schools: e.schools,
    rank: e.storyProofAt ? i + 1 : null,
  }));
}

/** What the board page renders and GET /api/hackathon/elemental/leaderboard returns. */
export type LeaderboardPayload = {
  /**
   * soon: sharing hasn't opened. live: open, numbers move. final: sign-up has
   * closed and the standings are frozen. unavailable: the numbers failed to load.
   */
  state: "soon" | "live" | "final" | "unavailable";
  teams: PublicBoardEntry[];
  updatedAt: string;
  /** When counting stops (sign-up close), for the final label. */
  countedUntil: string;
};

export { BOARD_POLL_MS, BOARD_YOU_KEY, type BoardYou } from "./team-style-phase";
