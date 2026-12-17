import { buildTeamFrame } from "../../../lib/elemental/board/frame";
import type { ElementalRuntime, ElementalSettings } from "./context";
import { interviewButtonOn } from "./env";
import { addInterviewButton, canvasUrl, syncCanvasPin } from "./features/canvas";
import { pseedIcon } from "./pseedIcon";
import { roleId } from "./roles";
import { memberRolesPort } from "./staffcheck";

/**
 * Each live team's private whiteboard (lib/elemental/board/contract.ts), kept
 * in step with its team channel. syncTeamChannel calls syncTeamBoard after
 * every channel sync, with the students it let into the channel, so the board
 * and the channel always let in the same people:
 *
 * - the team's students (in the server, with Paid) edit, from the first one;
 * - Host and Safety edit (they remove notes); Helper and Mentor view. While
 *   the team has one student, every staff role only views: no adult writes
 *   to a student who is alone (channels.ts STAFF_MIN_STUDENTS);
 * - nobody else: never Judge, never problem owners without a staff role.
 *
 * The board is made the first time (elemental_bot_board_ensure), with its
 * evidence frame linked as the team's canvas, so /tester notes land with no
 * /canvas link. When a link is made, 'canvas.linked' is emitted and the
 * team's pending notes are written (features/staff.ts).
 *
 * Never throws: a board that cannot be synced must not hold up the channel.
 * Logs carry codes and counts only.
 */

export const BOARD_ENSURE_FN = "elemental_bot_board_ensure";
export const BOARD_ACCESS_FN = "elemental_bot_board_access";
export const STAFF_IDS_FN = "elemental_bot_staff_ids";
export const BOARD_CLOSE_FN = "elemental_bot_board_close_dead";
/** How long a guild's staff roles are reused before they are read again. */
export const STAFF_TTL_MS = 5 * 60_000;

export interface EnsureReply {
  needs_frame: boolean;
  owner_id?: string;
  board_id?: string;
  frame_id: string;
  label: string;
  slot?: number;
  edition?: string;
  created: boolean;
  renamed: boolean;
  linked: boolean;
}

export interface AccessReply {
  editors: number;
  viewers: number;
  removed: number;
  unlinked: number;
}

export interface StaffAccess {
  /** Host or Safety. */
  edit: string[];
  /** Helper or Mentor (and not Host or Safety). */
  view: string[];
}

export type BoardOutcome =
  | { ok: true; boardId: string; created: boolean; linked: boolean; access: AccessReply; skipped?: true }
  | { ok: false; reason: string };

/**
 * The 5-minute channel audit used to call elemental_bot_board_ensure and
 * elemental_bot_board_access for every team every run, even when nothing had
 * changed (20k+ calls each in one workshop, part of the 2026-12-05 overload).
 * The audit now skips both while the board is known and the editors and
 * viewers it would set are the ones the last successful sync set. A failure,
 * anyone not yet signed in with Discord, or BOARD_RESYNC_MS passing makes the
 * next audit call again; a restart starts empty. Event-driven syncs always call.
 */
export const BOARD_RESYNC_MS = 30 * 60_000;

interface Synced {
  at: number;
  lists: string;
  outcome: Extract<BoardOutcome, { ok: true }>;
}

const SYNCED = new WeakMap<ElementalRuntime, Map<string, Synced>>();

function syncedFor(rt: ElementalRuntime): Map<string, Synced> {
  let cache = SYNCED.get(rt);
  if (!cache) SYNCED.set(rt, (cache = new Map()));
  return cache;
}

/** Order-free fingerprint of who edits and who views. */
function listsKey(editors: readonly string[], viewers: readonly string[]): string {
  return `${[...new Set(editors)].sort().join(",")}|${[...new Set(viewers)].sort().join(",")}`;
}

/** Tests and anything that changes boards behind the bot's back can drop what the audit remembers. */
export function forgetBoardSyncs(rt: ElementalRuntime): void {
  SYNCED.delete(rt);
}

function code(error: unknown): string {
  const e = error as { code?: unknown; status?: unknown; name?: unknown } | null;
  return String(e?.code ?? e?.status ?? e?.name ?? "error");
}

/** Sorts staff by role, the way team channels let them in. */
export function staffAccess(settings: ElementalSettings, roles: readonly (readonly [string, readonly string[] | null])[]): StaffAccess {
  const id = (key: "host" | "safety" | "helper" | "mentor") => roleId(settings, key);
  const editRoles = [id("host"), id("safety")].filter((r): r is string => Boolean(r));
  const viewRoles = [id("helper"), id("mentor")].filter((r): r is string => Boolean(r));
  const out: StaffAccess = { edit: [], view: [] };
  for (const [discordId, held] of roles) {
    if (!held) continue;
    if (held.some((r) => editRoles.includes(r))) out.edit.push(discordId);
    else if (held.some((r) => viewRoles.includes(r))) out.view.push(discordId);
  }
  return out;
}

const STAFF_CACHE = new WeakMap<ElementalRuntime, Map<string, { at: number; access: StaffAccess }>>();

/** The guild's staff (is_staff members) sorted by their roles now, reused for STAFF_TTL_MS. */
export async function guildStaffAccess(rt: ElementalRuntime, guildId: string, settings: ElementalSettings, now = Date.now()): Promise<StaffAccess> {
  let cache = STAFF_CACHE.get(rt);
  if (!cache) STAFF_CACHE.set(rt, (cache = new Map()));
  const hit = cache.get(guildId);
  if (hit && now - hit.at < STAFF_TTL_MS) return hit.access;
  const rows = await rt.api.rows<Record<string, string>>(STAFF_IDS_FN, guildId);
  const ids = rows.map((r) => Object.values(r)[0]).filter((v): v is string => typeof v === "string");
  const port = memberRolesPort(rt, guildId);
  const roles = await Promise.all(ids.map(async (id) => [id, await port.roles(id)] as const));
  const access = staffAccess(settings, roles);
  cache.set(guildId, { at: now, access });
  return access;
}

/** Tests and a staff role change can drop the cache. */
export function forgetStaffAccess(rt: ElementalRuntime): void {
  STAFF_CACHE.delete(rt);
}

export interface BoardTeam {
  team_id: string;
  slot?: number | null;
  /** The team channel, where the board's link is pinned once it is linked. */
  channel_id?: string | null;
}

/**
 * Boards of teams that are no longer live (archived): everyone but the board
 * owner is taken off, in SQL. Run once per audit. Never throws.
 */
export async function closeDeadBoards(rt: ElementalRuntime, guildId: string): Promise<number> {
  if (rt.env?.teamBoards === false) return 0;
  try {
    return (await rt.api.call<number>(BOARD_CLOSE_FN, guildId)) ?? 0;
  } catch (error) {
    console.error(`[elemental] closed team boards not cleared (${code(error)})`);
    return 0;
  }
}

/** Who edits and who views the board, given the channel's students and the guild's staff. */
async function accessLists(rt: ElementalRuntime, guildId: string, settings: ElementalSettings, students: readonly string[]) {
  const staff = await guildStaffAccess(rt, guildId, settings);
  // channels.ts STAFF_MIN_STUDENTS (not imported: channels.ts imports this file).
  const solo = students.length < 2;
  const editors = solo ? [...students] : [...students, ...staff.edit];
  const viewers = solo ? [...staff.edit, ...staff.view] : [...staff.view];
  return { editors, viewers };
}

/**
 * Makes (first time) or keeps team's board, then sets who is on it. Access is
 * set even when making or keeping the board fails, so access never fails open.
 * `students` are the channel's students (classifyMembers' students).
 * `audit: true` (the periodic audit only) may skip both calls when nothing
 * changed since the last successful sync (BOARD_RESYNC_MS).
 */
export async function syncTeamBoard(
  rt: ElementalRuntime,
  guildId: string,
  settings: ElementalSettings,
  team: BoardTeam,
  students: readonly string[],
  opts: { audit?: boolean; now?: number } = {},
): Promise<BoardOutcome> {
  if (rt.env?.teamBoards === false) return { ok: false, reason: "off" };
  const now = opts.now ?? Date.now();
  const cacheKey = `${guildId}:${team.team_id}`;
  const synced = syncedFor(rt);
  // Worked out before any board call so the audit can compare; a failure here is
  // raised again below, where it is reported as access not set.
  const lists = await accessLists(rt, guildId, settings, students).catch(() => null);
  if (opts.audit && lists) {
    const hit = synced.get(cacheKey);
    if (hit && now - hit.at < BOARD_RESYNC_MS && hit.lists === listsKey(lists.editors, lists.viewers)) {
      return { ...hit.outcome, skipped: true };
    }
  }
  const outcome = await syncBoardNow(rt, guildId, settings, team, students, lists);
  // Remember only a clean success: anyone not yet signed in with Discord must be
  // picked up by the next audit, so those teams are always called.
  if (outcome.ok && lists && outcome.access.unlinked === 0) {
    synced.set(cacheKey, { at: now, lists: listsKey(lists.editors, lists.viewers), outcome });
  } else {
    synced.delete(cacheKey);
  }
  return outcome;
}

async function syncBoardNow(
  rt: ElementalRuntime,
  guildId: string,
  settings: ElementalSettings,
  team: BoardTeam,
  students: readonly string[],
  lists: { editors: string[]; viewers: string[] } | null,
): Promise<BoardOutcome> {
  // Make or keep the board first; a failure here (a deleted frame, a slow query) must never
  // stop access from being set below, so someone who left still loses the board.
  let ensure: EnsureReply | null = null;
  let ensureError: string | null = null;
  try {
    ensure = await rt.api.call<EnsureReply>(BOARD_ENSURE_FN, guildId, team.team_id, null);
    if (ensure.needs_frame) {
      if (!ensure.owner_id) throw Object.assign(new Error("no board owner"), { code: "no_board_owner" });
      const frame = buildTeamFrame({ teamId: team.team_id, label: ensure.label, ownerId: ensure.owner_id });
      ensure = await rt.api.call<EnsureReply>(BOARD_ENSURE_FN, guildId, team.team_id, JSON.stringify(frame));
    }
  } catch (error) {
    ensureError = code(error);
    console.error(`[elemental] team board not kept (${ensureError})`);
  }

  let access: AccessReply;
  try {
    const { editors, viewers } = lists ?? (await accessLists(rt, guildId, settings, students));
    access = await rt.api.call<AccessReply>(BOARD_ACCESS_FN, guildId, team.team_id, editors, viewers);
    if (access.unlinked) console.warn(`[elemental] team board: ${access.unlinked} person(s) not signed in to PassionSeed with Discord yet`);
  } catch (error) {
    const reason = code(error);
    // board_not_found: nothing to protect yet (the board was never made).
    if (reason !== "board_not_found") console.error(`[elemental] team board access not set (${reason})`);
    return { ok: false, reason: ensureError ?? reason };
  }
  if (ensureError || !ensure?.board_id) return { ok: false, reason: ensureError ?? "no_board" };

  try {
    if (ensure.linked) {
      if (team.channel_id) {
        await syncCanvasPin(rt, team.channel_id, {
          url: canvasUrl(ensure.board_id, ensure.frame_id),
          slot: ensure.slot ?? team.slot ?? null,
          linkedBy: null,
          teamBoard: true,
          icon: await pseedIcon(rt, guildId),
          interviewButton: interviewButtonOn(rt.env, guildId),
        });
      }
      await rt.events.emit("canvas.linked", {
        guildId,
        edition: ensure.edition ?? "",
        teamId: team.team_id,
        slot: ensure.slot ?? team.slot ?? null,
        boardId: ensure.board_id,
        frameId: ensure.frame_id,
        replaced: null,
        via: "staff",
      });
    } else if (team.channel_id && interviewButtonOn(rt.env, guildId)) {
      // Pins posted before the interview button: add it once per channel per process.
      await addInterviewButton(rt, team.channel_id);
    }
  } catch (error) {
    console.error(`[elemental] team board link not announced (${code(error)})`);
  }
  return { ok: true, boardId: ensure.board_id, created: ensure.created, linked: ensure.linked, access };
}
