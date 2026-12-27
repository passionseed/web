import "server-only";

import { plotLabel } from "@/lib/elemental/board/contract";
import { teamFrameId } from "@/lib/elemental/board/frame";
import { readTeamBoard } from "@/lib/elemental/board/read";
import { elementIndex, isElementKey, type ElementKey } from "@/lib/elemental/core/elements";
import type { TeamBoardRow } from "@/lib/hackathon/elemental/boards-overview";
import { createAdminClient } from "@/utils/supabase/admin";

/**
 * Loads every live Elemental team's whiteboard progress for the staff overview
 * (/admin/hackathon/elemental/boards). Uses the service role: callers must run
 * requireAdmin() first.
 *
 * Privacy: selects only the columns needed for plot labels, team names
 * (loadTeamNames, this staff page only), board elements and tester entry
 * counts. Never reads student names, schools, Discord ids or tester free-text
 * fields.
 */

export type Db = ReturnType<typeof createAdminClient>;
type DbError = { code?: string; message?: string } | null;

export type ElementalBoardsLoadResult =
  | {
      status: "ok";
      edition: string;
      rows: TeamBoardRow[];
      /** True when elemental_boards.team_id does not exist yet (PR #530 migration pending). */
      boardsMigrationPending: boolean;
    }
  | {
      status: "not_set_up";
      edition: string;
      reason: "teams_table" | "board_team_id";
    }
  | {
      status: "failed";
      edition: string;
    };

/** Postgres or PostgREST error for a table or column whose migration is not applied yet. */
export function isMissingSchema(error: DbError): boolean {
  if (!error) return false;
  return (
    ["42P01", "PGRST205", "42703", "PGRST204"].includes(error.code ?? "") ||
    /does not exist|could not find/i.test(error.message ?? "")
  );
}

export function chunk<T>(items: readonly T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    out.push(items.slice(i, i + size));
  }
  return out;
}

type RawTeam = {
  id: string;
  edition: string;
  element: string;
  slot: number | null;
  status: string;
  hackathon_team_id?: string | null;
};

export type LiveTeam = {
  id: string;
  element: ElementKey;
  slot: number;
  /** hackathon_event_teams.id when the team came from a web sign-up (its board name lives there). */
  hackathonTeamId: string | null;
};

/** Live teams with a plot (channel_pending or active, slot set), in element then slot order. */
export async function loadLiveTeams(db: Db, edition: string): Promise<LiveTeam[]> {
  const { data, error } = await db
    .from("elemental_teams")
    .select("id, edition, element, slot, status, hackathon_team_id")
    .eq("edition", edition)
    .in("status", ["channel_pending", "active"])
    .not("slot", "is", null)
    .order("slot", { ascending: true })
    .range(0, 499);
  if (error) throw error;

  const teams: LiveTeam[] = [];
  for (const row of (data ?? []) as RawTeam[]) {
    if (!row || typeof row.id !== "string") continue;
    if (!isElementKey(row.element)) continue;
    if (typeof row.slot !== "number" || !Number.isInteger(row.slot) || row.slot < 1) continue;
    teams.push({
      id: row.id,
      element: row.element,
      slot: row.slot,
      hackathonTeamId: typeof row.hackathon_team_id === "string" ? row.hackathon_team_id : null,
    });
  }
  return teams.sort((a, b) => elementIndex(a.element) - elementIndex(b.element) || a.slot - b.slot);
}

export async function loadTeamBoardsMap(
  db: Db,
  edition: string,
): Promise<{ byTeamId: Map<string, string>; migrationPending: boolean }> {
  const { data, error } = await db
    .from("elemental_boards")
    .select("board_id, team_id")
    .eq("edition", edition)
    .not("team_id", "is", null)
    .range(0, 499);

  if (error) {
    if (isMissingSchema(error)) {
      return { byTeamId: new Map(), migrationPending: true };
    }
    throw error;
  }

  const byTeamId = new Map<string, string>();
  for (const row of (data ?? []) as { board_id: string | null; team_id: string | null }[]) {
    if (typeof row.team_id === "string" && typeof row.board_id === "string") {
      byTeamId.set(row.team_id, row.board_id);
    }
  }
  return { byTeamId, migrationPending: false };
}

/*
 * Board elements, cached in this server instance.
 *
 * Team boards are large (up to about 1 MB of jsonb each, about 9 MB for every
 * Elemental board), and the staff pages read all of them on every view: the
 * standings on each team-notes page alone did. On 2026-12-08, during the
 * qualifier, those reads ran the database out of disk reads and Postgres
 * restarted. So a board's elements are read again only when the board changed:
 * every elements write goes through whiteboard_merge_elements, which sets
 * updated_at. A cached board is trusted for RECHECK_MS without asking, then
 * checked with a cheap `id, updated_at` read, and read in full again after
 * MAX_AGE_MS whatever updated_at says. Rows without updated_at are never cached.
 * Concurrent requests for the same board share one read. Callers must not
 * mutate the arrays: the same array goes to every request.
 */
type CachedBoard = { updatedAt: string; elements: unknown[]; checkedAt: number; loadedAt: number };
const RECHECK_MS = 10_000;
const MAX_AGE_MS = 5 * 60_000;
const MAX_CACHED_BOARDS = 300;
const ELEMENTS_BATCH = 10;
const boardCache = new Map<string, CachedBoard>();
const boardReads = new Map<string, Promise<unknown[] | null>>();

/** Empties the board cache. Tests only. */
export function resetWhiteboardElementsCache(): void {
  boardCache.clear();
  boardReads.clear();
}

function rememberBoard(id: string, updatedAt: unknown, elements: unknown[], now: number): void {
  boardCache.delete(id);
  if (typeof updatedAt !== "string") return;
  boardCache.set(id, { updatedAt, elements, checkedAt: now, loadedAt: now });
  while (boardCache.size > MAX_CACHED_BOARDS) {
    const oldest = boardCache.keys().next().value;
    if (oldest === undefined) break;
    boardCache.delete(oldest);
  }
}

/** Reads these boards' elements in small batches, joining reads already in flight. Null: no such board. */
function readBoards(db: Db, ids: readonly string[], now: number): Map<string, Promise<unknown[] | null>> {
  const out = new Map<string, Promise<unknown[] | null>>();
  const fresh: string[] = [];
  for (const id of ids) {
    const pending = boardReads.get(id);
    if (pending) out.set(id, pending);
    else fresh.push(id);
  }
  for (const batch of chunk(fresh, ELEMENTS_BATCH)) {
    const wanted = new Set(batch);
    const request = Promise.resolve(db.from("whiteboards").select("id, updated_at, elements").in("id", batch)).then(({ data, error }) => {
      if (error) throw error;
      const rows = new Map<string, unknown[]>();
      for (const row of (data ?? []) as { id: string; updated_at?: unknown; elements: unknown }[]) {
        if (typeof row.id !== "string" || !wanted.has(row.id)) continue;
        const elements = Array.isArray(row.elements) ? row.elements : [];
        rememberBoard(row.id, row.updated_at, elements, now);
        rows.set(row.id, elements);
      }
      return rows;
    });
    for (const id of batch) {
      const one = request.then((rows) => rows.get(id) ?? null).finally(() => boardReads.delete(id));
      boardReads.set(id, one);
      out.set(id, one);
    }
  }
  return out;
}

export async function loadWhiteboardElements(db: Db, boardIds: readonly string[]): Promise<Map<string, unknown[]>> {
  const out = new Map<string, unknown[]>();
  const ids = [...new Set(boardIds)];
  if (ids.length === 0) return out;
  const now = Date.now();

  const toCheck = ids.filter((id) => {
    const cached = boardCache.get(id);
    return !cached || now - cached.checkedAt > RECHECK_MS || now - cached.loadedAt > MAX_AGE_MS;
  });
  const toRead: string[] = [];
  if (toCheck.length > 0) {
    const versions = new Map<string, unknown>();
    for (const batch of chunk(toCheck, 200)) {
      const { data, error } = await db.from("whiteboards").select("id, updated_at").in("id", batch);
      if (error) throw error;
      for (const row of (data ?? []) as { id: string; updated_at?: unknown }[]) {
        if (typeof row.id === "string") versions.set(row.id, row.updated_at);
      }
    }
    for (const id of toCheck) {
      if (!versions.has(id)) {
        boardCache.delete(id);
        continue;
      }
      const cached = boardCache.get(id);
      const version = versions.get(id);
      if (cached && typeof version === "string" && cached.updatedAt === version && now - cached.loadedAt <= MAX_AGE_MS) {
        cached.checkedAt = now;
      } else {
        toRead.push(id);
      }
    }
  }

  const reads = readBoards(db, toRead, now);
  const read = new Map(await Promise.all(toRead.map(async (id) => [id, await reads.get(id)!] as const)));
  for (const id of ids) {
    const elements = read.has(id) ? read.get(id) : boardCache.get(id)?.elements;
    if (elements) out.set(id, elements);
  }
  return out;
}

async function loadCountedTesters(db: Db, teamIds: readonly string[]): Promise<Map<string, number>> {
  const counts = new Map<string, number>();
  if (teamIds.length === 0) return counts;
  for (const batch of chunk(teamIds, 100)) {
    const { data, error } = await db
      .from("elemental_tester_entries")
      .select("team_id, counted, removed_at, created_at")
      .in("team_id", batch)
      .is("removed_at", null)
      .range(0, 4999);
    if (error) {
      if (isMissingSchema(error)) return counts;
      throw error;
    }
    for (const row of (data ?? []) as { team_id: string; counted: boolean | null; removed_at: string | null }[]) {
      if (typeof row.team_id !== "string" || row.removed_at !== null || row.counted !== true) continue;
      counts.set(row.team_id, (counts.get(row.team_id) ?? 0) + 1);
    }
  }
  return counts;
}

/**
 * Team names (elemental_teams.project_name, as the team's Discord room shows
 * it) by team id, for this staff page only. Kept out of loadLiveTeams, which
 * the mentor and problem-owner evidence pages share and must never carry
 * names. Empty on any error, so the page falls back to plot labels.
 */
async function loadTeamNames(db: Db, teamIds: readonly string[]): Promise<Map<string, string>> {
  const names = new Map<string, string>();
  try {
    for (const batch of chunk(teamIds, 100)) {
      const { data, error } = await db.from("elemental_teams").select("id, project_name").in("id", batch);
      if (error) throw error;
      for (const row of (data ?? []) as { id: string | null; project_name: string | null }[]) {
        const name = typeof row.project_name === "string" ? row.project_name.trim() : "";
        if (typeof row.id === "string" && name) names.set(row.id, name);
      }
    }
  } catch (error) {
    const code = error && typeof error === "object" && "code" in error ? String((error as { code: unknown }).code) : "unknown";
    console.error(`[admin/hackathon/elemental/boards] team names failed: ${code}`);
  }
  return names;
}

export async function loadElementalTeamBoards(
  edition: string,
  now: Date = new Date(),
): Promise<ElementalBoardsLoadResult> {
  try {
    const db = createAdminClient();
    let teams: LiveTeam[];
    try {
      teams = await loadLiveTeams(db, edition);
    } catch (error) {
      if (isMissingSchema(error as DbError)) {
        return { status: "not_set_up", edition, reason: "teams_table" };
      }
      throw error;
    }

    const teamIds = teams.map((t) => t.id);
    const [{ byTeamId, migrationPending }, testerCounts, names] = await Promise.all([
      loadTeamBoardsMap(db, edition),
      loadCountedTesters(db, teamIds),
      loadTeamNames(db, teamIds),
    ]);

    if (migrationPending && teams.length === 0) {
      return { status: "not_set_up", edition, reason: "board_team_id" };
    }

    const boardIds = [...new Set(teams.map((t) => byTeamId.get(t.id)).filter((id): id is string => Boolean(id)))];
    const elementsByBoard = await loadWhiteboardElements(db, boardIds);
    const nowMs = now.getTime();

    const rows: TeamBoardRow[] = teams.map((team) => {
      const boardId = byTeamId.get(team.id) ?? null;
      const elements = boardId ? (elementsByBoard.get(boardId) ?? []) : [];
      const read = readTeamBoard(elements, undefined, nowMs);
      const countedTesters = testerCounts.get(team.id) ?? 0;

      return {
        teamId: team.id,
        element: team.element,
        slot: team.slot,
        plot: plotLabel(team.element, team.slot),
        teamName: names.get(team.id) ?? null,
        boardId,
        frameId: read.frame?.id ?? null,
        columns: { ...read.columns, test: Math.max(read.columns.test, countedTesters) },
        countedTesters,
        prototypeWritten: read.prototypeWritten,
        changeWritten: read.changeWritten,
        mapArrows: read.mapArrows,
        lastEdited: read.lastEdited,
        editorsLast24h: read.editorsLast24h,
      };
    });

    return {
      status: "ok",
      edition,
      rows,
      boardsMigrationPending: migrationPending,
    };
  } catch (error) {
    const code =
      error && typeof error === "object" && "code" in error && typeof error.code === "string"
        ? error.code
        : error instanceof Error
          ? error.name
          : "unknown";
    console.error(`[admin/hackathon/elemental/boards] load failed: ${code}`);
    return { status: "failed", edition };
  }
}

/**
 * The link to this person's own team board, for the hackathon home: the team
 * board they are a member of (whiteboard_members, kept in step with the team
 * channel by the bot), focused on its frame. Null when they have none yet
 * (teams not made, boards off, not signed in with the Discord the bot knows),
 * or on any error, so the home never breaks because of it.
 */
export async function loadOwnTeamBoardHref(userId: string, edition: string): Promise<string | null> {
  try {
    const db = createAdminClient();
    const { data: mine, error } = await db.from("whiteboard_members").select("whiteboard_id").eq("user_id", userId).range(0, 199);
    if (error) throw error;
    const boardIds = [...new Set((mine ?? []).map((m: { whiteboard_id: string | null }) => m.whiteboard_id).filter((id): id is string => typeof id === "string"))];
    if (boardIds.length === 0) return null;
    const { data: boards, error: boardError } = await db
      .from("elemental_boards")
      .select("board_id, team_id")
      .eq("edition", edition)
      .not("team_id", "is", null)
      .in("board_id", boardIds)
      .limit(1);
    if (boardError) throw boardError;
    const board = (boards ?? [])[0] as { board_id: string; team_id: string } | undefined;
    return board ? `/whiteboard/${board.board_id}?focus=${encodeURIComponent(teamFrameId(board.team_id))}` : null;
  } catch (error) {
    const code = error && typeof error === "object" && "code" in error ? String((error as { code: unknown }).code) : "unknown";
    console.error(`[elemental home] team board link failed: ${code}`);
    return null;
  }
}

/**
 * True when this sign-up's team has a board but the board is on another
 * account: the bot adds the account that holds the student's Discord, and
 * some students signed up (and sign in) with an email account that is not
 * that one. The home then asks them to sign in with Discord. False on no
 * board, or on any error.
 */
export async function teamBoardOnOtherAccount(registrationId: string, edition: string): Promise<boolean> {
  try {
    const db = createAdminClient();
    const { data: rows, error } = await db.from("hackathon_event_registration_members").select("id").eq("registration_id", registrationId).limit(10);
    if (error) throw error;
    const memberIds = (rows ?? []).map((r: { id: string }) => r.id);
    if (memberIds.length === 0) return false;
    const { data: discordRows, error: discordError } = await db
      .from("elemental_members")
      .select("team_id")
      .eq("edition", edition)
      .in("registration_member_id", memberIds)
      .not("team_id", "is", null)
      .limit(1);
    if (discordError) throw discordError;
    const teamId = (discordRows ?? [])[0]?.team_id as string | undefined;
    if (!teamId) return false;
    const { data: boards, error: boardError } = await db.from("elemental_boards").select("board_id").eq("edition", edition).eq("team_id", teamId).limit(1);
    if (boardError) throw boardError;
    return (boards ?? []).length > 0;
  } catch (error) {
    const code = error && typeof error === "object" && "code" in error ? String((error as { code: unknown }).code) : "unknown";
    console.error(`[elemental home] team board account check failed: ${code}`);
    return false;
  }
}

/**
 * One whiteboard read the way the overview reads a team board, for staff to
 * try the page before teams have boards (`?board=<id>` on
 * /admin/hackathon/elemental/boards): its team frame's plot label gives the
 * element and slot. Null when the board is missing or has no team frame.
 */
export async function loadBoardPreviewRow(boardId: string, now: Date = new Date()): Promise<TeamBoardRow | null> {
  const uuid = /^[0-9a-f-]{36}$/i;
  if (!uuid.test(boardId)) return null;
  const db = createAdminClient();
  const elements = (await loadWhiteboardElements(db, [boardId])).get(boardId);
  if (!elements) return null;
  const read = readTeamBoard(elements, undefined, now.getTime());
  const match = read.frame?.label?.match(/^([a-z]+)-(\d{2,3})$/);
  if (!read.frame || !match || !isElementKey(match[1])) return null;
  const teamId = read.frame.teamId;
  const teamName = teamId && uuid.test(teamId) ? ((await loadTeamNames(db, [teamId])).get(teamId) ?? null) : null;
  return {
    teamId: teamId ?? boardId,
    element: match[1],
    slot: Number(match[2]),
    plot: read.frame.label!,
    teamName,
    boardId,
    frameId: read.frame.id,
    columns: read.columns,
    countedTesters: 0,
    prototypeWritten: read.prototypeWritten,
    changeWritten: read.changeWritten,
    mapArrows: read.mapArrows,
    lastEdited: read.lastEdited,
    editorsLast24h: read.editorsLast24h,
  };
}
