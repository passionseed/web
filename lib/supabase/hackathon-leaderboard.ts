import "server-only";

import { teamDisplayName } from "@/lib/hackathon/elemental/team-name";
import { createAdminClient } from "@/utils/supabase/admin";
import { isMissingColumn } from "@/lib/supabase/missing-column";
import { elementalCountingEndsAt } from "@/lib/hackathon/elemental/link-views-shared";
import {
  buildBoard,
  rankBoard,
  type BoardEntry,
  type BoardRegistrationRow,
  type BoardTeamRow,
  type BoardView,
  type LeaderboardPayload,
  type PublicBoardEntry,
} from "@/lib/hackathon/elemental/team-style-board";
import type { BoardPhase } from "@/lib/hackathon/elemental/team-style-phase";
import { lobbyPaidOnly, lobbyState, lobbyTeams, openingAt, type LobbyPayload } from "@/lib/hackathon/elemental/lobby";

/**
 * The Elemental team board's numbers (service role; rules in
 * lib/hackathon/elemental/team-style-board.ts). Reads every share-link view
 * and every sign-up of the event up to sign-up close, so the result is kept
 * for MEMO_MS per server instance; the API adds a short CDN cache on top.
 *
 * Before the 20261128120000 migration is applied there are no board names,
 * so nothing is listed; the page still works.
 */

const PAGE = 1000;
const MEMO_MS = 15_000;

type Page<T> = PromiseLike<{ data: T[] | null; error: unknown }>;

/** Every row of a query, PAGE at a time (Supabase returns at most 1000 per request). */
async function allRows<T>(page: (from: number, to: number) => Page<T>): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await page(from, from + PAGE - 1);
    if (error) throw error;
    out.push(...(data ?? []));
    if (!data || data.length < PAGE) return out;
  }
}

/** Run with the newer columns; if they don't exist yet, run again without them. */
async function withColumnFallback<T>(run: (full: boolean) => Promise<T>): Promise<T> {
  try {
    return await run(true);
  } catch (error) {
    if (!isMissingColumn(error)) throw error;
    return run(false);
  }
}

type TeamDbRow = { id: string; name?: string | null; board_name?: string | null; board_name_set_at?: string | null; name_style?: unknown; leaderboard_hidden?: boolean | null };
type RegDbRow = {
  id: string;
  team_id: string | null;
  status: string;
  member_count: number | null;
  source: string | null;
  created_at: string;
  slip_path: string | null;
  board_name?: string | null;
  board_name_set_at?: string | null;
  name_style?: unknown;
  leaderboard_hidden?: boolean | null;
  hackathon_event_registration_members: { school: string | null }[] | null;
};

async function loadTeams(eventSlug: string): Promise<BoardTeamRow[]> {
  const db = createAdminClient();
  const rows = await withColumnFallback((full) =>
    allRows<TeamDbRow>((from, to) =>
      db
        .from("hackathon_event_teams")
        .select(full ? "id, name, board_name, board_name_set_at, name_style, leaderboard_hidden" : "id")
        .eq("event_slug", eventSlug)
        .order("id")
        .range(from, to) as unknown as Page<TeamDbRow>,
    ),
  );
  return rows.map((t) => ({
    id: t.id,
    boardName: teamDisplayName(t.board_name, t.name),
    nameSetAt: t.board_name_set_at ?? null,
    style: t.name_style ?? null,
    hidden: Boolean(t.leaderboard_hidden),
  }));
}

async function loadRegistrations(eventSlug: string, endsAt: string): Promise<BoardRegistrationRow[]> {
  const db = createAdminClient();
  const base = "id, team_id, status, member_count, source, created_at, slip_path, hackathon_event_registration_members(school)";
  const rows = await withColumnFallback((full) =>
    allRows<RegDbRow>((from, to) =>
      db
        .from("hackathon_event_registrations")
        .select(full ? `${base}, board_name, board_name_set_at, name_style, leaderboard_hidden` : base)
        .eq("event_slug", eventSlug)
        .neq("status", "cancelled")
        .lte("created_at", endsAt)
        .order("id")
        .range(from, to) as unknown as Page<RegDbRow>,
    ),
  );
  return rows.map((r) => ({
    id: r.id,
    teamId: r.team_id,
    boardName: r.board_name ?? null,
    nameSetAt: r.board_name_set_at ?? null,
    status: r.status,
    memberCount: r.member_count ?? 1,
    source: r.source,
    createdAt: r.created_at,
    slipPath: r.slip_path ?? null,
    style: r.name_style ?? null,
    hidden: Boolean(r.leaderboard_hidden),
    schools: (r.hackathon_event_registration_members ?? []).map((m) => m.school ?? "").filter(Boolean),
  }));
}

async function loadViews(eventSlug: string, endsAt: string): Promise<BoardView[]> {
  const db = createAdminClient();
  const rows = await allRows<{ source: string; ip_hash: string }>((from, to) =>
    db
      .from("hackathon_link_views")
      .select("source, ip_hash")
      .eq("event_slug", eventSlug)
      .like("source", "share-%")
      .lte("created_at", endsAt)
      .order("id")
      .range(from, to) as unknown as Page<{ source: string; ip_hash: string }>,
  );
  return rows.map((v) => ({ source: v.source, ipHash: v.ip_hash }));
}

/**
 * The Instagram Story proofs staff approved (lib/hackathon/elemental/story-proof.ts):
 * a team with one shows its whole style. Never throws: before the
 * 20261128130000 and 20261201232000 migrations (or on any error) there are
 * none, so the board only shows what devices unlock.
 */
async function loadStoryProofs(eventSlug: string): Promise<{ registrationId: string; revokedAt: string | null; approvedAt: string | null }[]> {
  try {
    const db = createAdminClient();
    const rows = await allRows<{ registration_id: string; approved_at: string }>((from, to) =>
      db
        .from("hackathon_story_proofs")
        .select("registration_id, approved_at")
        .eq("event_slug", eventSlug)
        .is("revoked_at", null)
        .not("approved_at", "is", null)
        .order("registration_id")
        .range(from, to) as unknown as Page<{ registration_id: string; approved_at: string }>,
    );
    return rows.map((r) => ({ registrationId: r.registration_id, revokedAt: null, approvedAt: r.approved_at }));
  } catch (error) {
    console.error("[elemental leaderboard] no story proofs", error);
    return [];
  }
}

const memo = new Map<string, { at: number; entries: Promise<BoardEntry[]> }>();

/** Every team's numbers, hidden and unnamed ones included, counted up to sign-up close. Kept for MEMO_MS. */
export async function loadBoardEntries(eventSlug: string): Promise<BoardEntry[]> {
  const hit = memo.get(eventSlug);
  if (hit && Date.now() - hit.at < MEMO_MS) return hit.entries;
  const endsAt = elementalCountingEndsAt();
  const iso = endsAt.toISOString();
  const entries = Promise.all([loadTeams(eventSlug), loadRegistrations(eventSlug, iso), loadViews(eventSlug, iso), loadStoryProofs(eventSlug)]).then(
    ([teams, registrations, views, storyProofs]) => buildBoard({ teams, registrations, views, endsAt, storyProofs }),
  );
  memo.set(eventSlug, { at: Date.now(), entries });
  entries.catch(() => memo.delete(eventSlug));
  return entries;
}

/** Forget the kept numbers, after a save or a hide on this instance. */
export function forgetBoard(eventSlug: string): void {
  memo.delete(eventSlug);
}

/** The public board, ranked. */
export async function loadLeaderboard(eventSlug: string): Promise<PublicBoardEntry[]> {
  return rankBoard(await loadBoardEntries(eventSlug));
}

/** The board page's and API's answer for a phase (team-style-phase.ts). Never throws: a failed load is "unavailable". */
export async function leaderboardPayload(eventSlug: string, phase: BoardPhase): Promise<LeaderboardPayload> {
  const updatedAt = new Date().toISOString();
  const countedUntil = elementalCountingEndsAt().toISOString();
  if (phase === "soon") return { state: "soon", teams: [], updatedAt, countedUntil };
  try {
    return { state: phase, teams: await loadLeaderboard(eventSlug), updatedAt, countedUntil };
  } catch (error) {
    console.error("[elemental leaderboard] failed to load", error);
    return { state: "unavailable", teams: [], updatedAt, countedUntil };
  }
}

/**
 * The waiting room's answer (lib/hackathon/elemental/lobby.ts): every team
 * with a board name that isn't hidden, newest first, and the head count.
 * Never throws: a failed load is "unavailable". Uses the same kept numbers as the board.
 */
export async function lobbyPayload(eventSlug: string, now: Date = new Date(), opts: { delayMinutes?: number } = {}): Promise<LobbyPayload> {
  const state = lobbyState(process.env, now);
  const base = { openingAt: openingAt().toISOString(), now: now.toISOString() };
  if (state === "soon") return { state, teams: [], people: 0, ...base };
  try {
    const { teams, people } = lobbyTeams(await loadBoardEntries(eventSlug), { paidOnly: lobbyPaidOnly(now), delayMinutes: opts.delayMinutes, now });
    return { state, teams, people, ...base };
  } catch (error) {
    console.error("[elemental lobby] failed to load", error);
    return { state: "unavailable", teams: [], people: 0, ...base };
  }
}
