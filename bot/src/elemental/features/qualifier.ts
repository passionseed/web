import { ApplicationCommandOptionType, ButtonStyle, ComponentType, type ChatInputCommandInteraction } from "discord.js";

import { ElementalError } from "../api";
import { channelPort, isLive, type ChannelInfo, type GuildChannelPort, type TeamJson } from "../channels";
import { notify, say, type ComponentOrModal, type ElCtx, type ElementalFeature, type ElementalRuntime } from "../context";
import { JUDGE } from "../copy/judgeRooms";
import { QUAL } from "../copy/qualifier";
import { ROOM } from "../copy/teamRoom";
import { cid, isSnowflake, isUuid } from "../ids";
import { canUsePanel } from "../teamRoom";

/**
 * Qualifying pitch slots (Big, 2026-12-08). The timetable (5-minute slots in
 * the judge rooms, breaks included) is loaded by staff into
 * elemental_qualifier_slots; this feature never invents a time.
 *
 * - /el qualifier-post [plot] (Host): posts each live team's slot in its own
 *   channel, pinging its students, with two buttons. Run again, it edits the
 *   posts already there (no new ping) and posts only the missing ones. With
 *   plot, only that team: try it on one team first.
 * - el|qmove: a private list of free slots (24 earliest) plus "append after
 *   the last team". el|qpick|<team uuid> moves the team in one SQL
 *   transaction (elemental_bot_qualifier_move), frees its old slot, edits the
 *   post, tells the team channel (no ping) and the judge rooms' chat.
 * - el|qout: asks to confirm "not going onsite"; el|qoutyes|<team uuid> frees
 *   the slot (elemental_bot_qualifier_optout). The team is still judged on its
 *   video (Big, 2026-12-08). Moving again later undoes it.
 * - Every POLL_MS: 5 minutes before a team's slot, one reminder in its channel
 *   pinging its students, "go and wait in ⏳ Waiting N". Only teams whose
 *   slot post was sent are reminded, so nothing reaches a team before the Host
 *   runs /el qualifier-post.
 *
 * Only the team's own members, Host and Safety may press (canUsePanel). Every
 * answer is private. Logs carry counts and codes only.
 */

export const BOARD_FN = "elemental_bot_qualifier_board";
export const MOVE_FN = "elemental_bot_qualifier_move";
export const OPTOUT_FN = "elemental_bot_qualifier_optout";
export const SET_POST_FN = "elemental_bot_qualifier_set_post";
export const MARK_FN = "elemental_bot_qualifier_mark_reminded";

export const ACTIONS = { move: "qmove", pick: "qpick", out: "qout", outYes: "qoutyes" } as const;
export const APPEND = "append";
export const PICK_MAX = 24;
export const REMIND_BEFORE_MS = 5 * 60_000;
/** A reminder this late after the slot started is no longer sent. */
export const REMIND_LATE_MS = 2 * 60_000;
export const POLL_MS = 60_000;
/** An hour after the last slot starts, the buttons stop moving teams. */
export const OVER_AFTER_MS = 60 * 60_000;
export const PING_MAX = 25;
const SUB = "qualifier-post";
const OPT_PLOT = "plot";
const BKK_OFFSET_MS = 7 * 3_600_000;
const DAYS = ["อา.", "จ.", "อ.", "พ.", "พฤ.", "ศ.", "ส."];
const MONTHS = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."];

export interface BoardSlot {
  slot_id: string;
  room: number;
  starts_at: string;
  is_break: boolean;
  team_id: string | null;
  reminded_at: string | null;
  project_name: string | null;
  plot: number | null;
  channel_id: string | null;
}

export interface BoardTeam {
  team_id: string;
  project_name: string;
  plot: number | null;
  channel_id: string | null;
  optout_at: string | null;
  post_channel_id: string | null;
  post_message_id: string | null;
}

export interface Board {
  slots: BoardSlot[];
  teams: BoardTeam[];
}

// ---------------------------------------------------------------------------
// Pure helpers
// ---------------------------------------------------------------------------

function bkk(iso: string): Date {
  return new Date(Date.parse(iso) + BKK_OFFSET_MS);
}

/** "19:05", Bangkok wall clock (no daylight saving). */
export function clock(iso: string): string {
  const d = bkk(iso);
  return `${String(d.getUTCHours()).padStart(2, "0")}:${String(d.getUTCMinutes()).padStart(2, "0")}`;
}

/** "อ. 8 ธ.ค.", Bangkok date. */
export function thaiDay(iso: string): string {
  const d = bkk(iso);
  return `${DAYS[d.getUTCDay()]} ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`;
}

const asArray = (v: unknown): Record<string, unknown>[] => (Array.isArray(v) ? (v as Record<string, unknown>[]) : []);
const s = (v: unknown): string | null => (typeof v === "string" && v ? v : null);
const n = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);

/** The board jsonb, tolerant: a malformed row is left out. */
export function normalizeBoard(raw: unknown): Board {
  const o = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const slots: BoardSlot[] = [];
  for (const r of asArray(o.slots)) {
    const id = s(r.slot_id);
    const room = n(r.room);
    const starts = s(r.starts_at);
    if (!isUuid(id) || room === null || !starts || Number.isNaN(Date.parse(starts))) continue;
    slots.push({
      slot_id: id,
      room,
      starts_at: starts,
      is_break: r.is_break === true,
      team_id: isUuid(r.team_id) ? (r.team_id as string) : null,
      reminded_at: s(r.reminded_at),
      project_name: s(r.project_name),
      plot: n(r.plot),
      channel_id: isSnowflake(r.channel_id) ? (r.channel_id as string) : null,
    });
  }
  const teams: BoardTeam[] = [];
  for (const r of asArray(o.teams)) {
    if (!isUuid(r.team_id)) continue;
    teams.push({
      team_id: r.team_id as string,
      project_name: s(r.project_name) ?? "",
      plot: n(r.plot),
      channel_id: isSnowflake(r.channel_id) ? (r.channel_id as string) : null,
      optout_at: s(r.optout_at),
      post_channel_id: isSnowflake(r.post_channel_id) ? (r.post_channel_id as string) : null,
      post_message_id: isSnowflake(r.post_message_id) ? (r.post_message_id as string) : null,
    });
  }
  return { slots, teams };
}

export function slotOf(board: Board, teamId: string): BoardSlot | null {
  return board.slots.find((x) => x.team_id === teamId && !x.is_break) ?? null;
}

/** Whether any team slot exists (the timetable was loaded). */
export function hasTimetable(board: Board): boolean {
  return board.slots.some((x) => !x.is_break);
}

/** An hour after the last slot started. */
export function isOver(board: Board, now: number): boolean {
  const starts = board.slots.filter((x) => !x.is_break).map((x) => Date.parse(x.starts_at));
  return starts.length > 0 && now > Math.max(...starts) + OVER_AFTER_MS;
}

/** Free slots a team may still take (more than a minute away), earliest first, then by room. */
export function freeSlots(board: Board, now: number): BoardSlot[] {
  return board.slots
    .filter((x) => !x.is_break && !x.team_id && Date.parse(x.starts_at) > now + 60_000)
    .sort((a, b) => Date.parse(a.starts_at) - Date.parse(b.starts_at) || a.room - b.room);
}

/** Room number → voice channel id, by the judge rooms' names. */
export function roomIds(channels: readonly ChannelInfo[], name: (room: number) => string, max = 10): Map<number, string> {
  const out = new Map<number, string>();
  for (let room = 1; room <= max; room += 1) {
    const c = channels.find((x) => x.kind === "voice" && x.name === name(room));
    if (c) out.set(room, c.id);
  }
  return out;
}

/** The slot post's text and buttons for one team. */
export function postPayload(board: Board, teamId: string, waiting: ReadonlyMap<number, string>): { content: string; components: unknown[] } {
  const team = board.teams.find((t) => t.team_id === teamId);
  const slot = slotOf(board, teamId);
  const content = slot
    ? QUAL.post({ day: thaiDay(slot.starts_at), clock: clock(slot.starts_at), room: slot.room, waitingId: waiting.get(slot.room) ?? null })
    : team?.optout_at
      ? QUAL.postOptedOut
      : QUAL.postNoSlot;
  const buttons: unknown[] = [
    { type: ComponentType.Button, custom_id: cid(ACTIONS.move), label: QUAL.moveButton, emoji: { name: "🕒" }, style: ButtonStyle.Primary },
  ];
  if (slot || !team?.optout_at) {
    buttons.push({ type: ComponentType.Button, custom_id: cid(ACTIONS.out), label: QUAL.outButton, emoji: { name: "🏠" }, style: ButtonStyle.Secondary });
  }
  return { content, components: [{ type: ComponentType.ActionRow, components: buttons }] };
}

export interface DueReminder {
  slot: BoardSlot;
  channelId: string;
}

/**
 * Slots to remind now: a team in it, not reminded, starting within
 * REMIND_BEFORE_MS (and not more than REMIND_LATE_MS ago), whose team got its
 * slot post and has not said it is not going onsite.
 */
export function remindersDue(board: Board, now: number): DueReminder[] {
  const due: DueReminder[] = [];
  for (const slot of board.slots) {
    if (slot.is_break || !slot.team_id || slot.reminded_at) continue;
    const until = Date.parse(slot.starts_at) - now;
    if (until > REMIND_BEFORE_MS || until < -REMIND_LATE_MS) continue;
    const team = board.teams.find((t) => t.team_id === slot.team_id);
    if (!team || !team.post_message_id || team.optout_at) continue;
    const channelId = team.post_channel_id ?? team.channel_id;
    if (!channelId) continue;
    due.push({ slot, channelId });
  }
  return due;
}

/** The pings line: the team's students, real ids only, at most PING_MAX. */
export function pingsOf(memberIds: readonly string[] | null | undefined): string[] {
  return [...new Set((memberIds ?? []).filter(isSnowflake))].slice(0, PING_MAX);
}

// ---------------------------------------------------------------------------
// Database and Discord
// ---------------------------------------------------------------------------

type Api = ElCtx["api"];

export async function loadBoard(api: Api, guildId: string): Promise<Board> {
  return normalizeBoard(await api.call<unknown>(BOARD_FN, guildId));
}

async function memberIds(api: Api, guildId: string, teamId: string): Promise<string[]> {
  const team = await api.call<TeamJson | null>("elemental_bot_team_get", guildId, teamId).catch(() => null);
  return pingsOf(team?.member_ids);
}

function logCode(error: unknown): string {
  const e = error as { code?: unknown; status?: number; name?: string };
  return typeof e?.code === "string" || typeof e?.code === "number" ? String(e.code) : String(e?.status ?? e?.name ?? "error");
}

async function rooms(port: GuildChannelPort): Promise<{ waiting: Map<number, string>; judge: Map<number, string> }> {
  const channels = await port.list().catch(() => [] as ChannelInfo[]);
  return { waiting: roomIds(channels, JUDGE.waitingRoomName), judge: roomIds(channels, JUDGE.judgeRoomName) };
}

/** Posts a team's slot post (pinging its students) and remembers it. */
async function sendPost(api: Api, port: GuildChannelPort, guildId: string, board: Board, team: BoardTeam, waiting: Map<number, string>): Promise<void> {
  const payload = postPayload(board, team.team_id, waiting);
  const users = await memberIds(api, guildId, team.team_id);
  const content = users.length ? `${users.map((id) => `<@${id}>`).join(" ")}\n${payload.content}` : payload.content;
  const sent = await port.send(team.channel_id as string, {
    content,
    components: payload.components as never,
    allowedMentions: users.length ? { parse: [], users } : { parse: [] },
  });
  await api.call<boolean>(SET_POST_FN, guildId, team.team_id, team.channel_id, sent.id);
}

/** Edits a team's slot post to its current state; posts it again if it was deleted. Never throws. */
async function refreshPost(api: Api, port: GuildChannelPort, guildId: string, teamId: string): Promise<void> {
  try {
    const board = await loadBoard(api, guildId);
    const team = board.teams.find((t) => t.team_id === teamId);
    if (!team || !team.channel_id) return;
    const { waiting } = await rooms(port);
    if (team.post_channel_id && team.post_message_id && port.editMessage) {
      try {
        const payload = postPayload(board, teamId, waiting);
        await port.editMessage(team.post_channel_id, team.post_message_id, { content: payload.content, components: payload.components });
        return;
      } catch (error) {
        if (logCode(error) !== "10008") throw error;
      }
    }
    await sendPost(api, port, guildId, board, team, waiting);
  } catch (error) {
    console.warn(`[elemental] qualifier post not refreshed (${logCode(error)})`);
  }
}

async function line(port: GuildChannelPort, channelId: string | null | undefined, content: string): Promise<void> {
  if (!channelId) return;
  await port.send(channelId, { content, allowedMentions: { parse: [] } }).catch((error: unknown) => {
    console.warn(`[elemental] qualifier line not posted (${logCode(error)})`);
  });
}

type LiveTeam = TeamJson & { slot: number };

/** The team whose channel this is, when this person may press its buttons; otherwise the refusal is said. */
async function pressingTeam(i: ComponentOrModal, ctx: ElCtx): Promise<LiveTeam | null> {
  const team = ctx.channelId ? await ctx.api.call<TeamJson | null>("elemental_bot_team_get", ctx.guildId, null, null, ctx.channelId) : null;
  if (!team || !isLive(team.status) || team.channel_id !== ctx.channelId) {
    await notify(i, QUAL.stale);
    return null;
  }
  if (!canUsePanel(ctx, team)) {
    await notify(i, ROOM.notYourTeam);
    return null;
  }
  return team as LiveTeam;
}

// ---------------------------------------------------------------------------
// Handlers
// ---------------------------------------------------------------------------

async function runMoveAsk(i: ComponentOrModal, ctx: ElCtx): Promise<void> {
  const team = await pressingTeam(i, ctx);
  if (!team) return;
  const board = await loadBoard(ctx.api, ctx.guildId);
  const now = Date.now();
  if (!hasTimetable(board)) return say(i, { content: QUAL.notSet });
  if (isOver(board, now)) return say(i, { content: QUAL.over });
  const current = slotOf(board, team.team_id);
  const options = [
    ...freeSlots(board, now)
      .slice(0, PICK_MAX)
      .map((x) => ({ label: QUAL.slotOption(clock(x.starts_at), x.room), value: x.slot_id })),
    { label: QUAL.appendOption, value: APPEND },
  ];
  await say(i, {
    content: QUAL.pickPrompt(current ? QUAL.slotOption(clock(current.starts_at), current.room) : null),
    components: [
      {
        type: ComponentType.ActionRow,
        components: [{ type: ComponentType.StringSelect, custom_id: cid(ACTIONS.pick, team.team_id), placeholder: QUAL.pickPlaceholder, options }],
      },
    ],
  });
}

const MOVE_REFUSALS: Record<string, string> = {
  slot_taken: QUAL.taken,
  slot_past: QUAL.past,
  slot_not_found: QUAL.stale,
  team_not_found: QUAL.stale,
  qualifier_not_set: QUAL.notSet,
};

async function runPick(i: ComponentOrModal, ctx: ElCtx, args: string[]): Promise<void> {
  const [teamId] = args;
  const picked = "values" in i && Array.isArray(i.values) ? i.values[0] : null;
  if (!isUuid(teamId) || !(picked === APPEND || isUuid(picked))) return say(i, { content: QUAL.stale, components: [] });
  const team = await pressingTeam(i, ctx);
  if (!team) return;
  if (team.team_id !== teamId) return say(i, { content: QUAL.stale, components: [] });
  const before = await loadBoard(ctx.api, ctx.guildId);
  if (isOver(before, Date.now())) return say(i, { content: QUAL.over, components: [] });
  const old = slotOf(before, teamId);
  const name = before.teams.find((t) => t.team_id === teamId)?.project_name || team.project_name;

  let moved: { slot_id: string; room: number; starts_at: string; changed: boolean };
  try {
    moved = await ctx.api.call(MOVE_FN, ctx.guildId, ctx.userId, teamId, picked === APPEND ? null : picked);
  } catch (error) {
    const refusal = error instanceof ElementalError ? MOVE_REFUSALS[error.code] : undefined;
    if (!refusal) throw error;
    return say(i, { content: refusal, components: [] });
  }
  if (!moved?.changed) return say(i, { content: QUAL.sameSlot, components: [] });

  const port = channelPort(ctx.rt, ctx.guildId);
  const { waiting, judge } = await rooms(port);
  const at = clock(moved.starts_at);
  await say(i, { content: QUAL.moved(at, moved.room, waiting.get(moved.room) ?? null), components: [] });
  await refreshPost(ctx.api, port, ctx.guildId, teamId);
  await line(port, team.channel_id, QUAL.movedBy(ctx.userId, at, moved.room, waiting.get(moved.room) ?? null));
  if (old) await line(port, judge.get(old.room), QUAL.judgeOut(clock(old.starts_at), name, team.slot));
  await line(port, judge.get(moved.room), QUAL.judgeIn(at, name, team.slot));
}

async function runOutAsk(i: ComponentOrModal, ctx: ElCtx): Promise<void> {
  const team = await pressingTeam(i, ctx);
  if (!team) return;
  const current = slotOf(await loadBoard(ctx.api, ctx.guildId), team.team_id);
  await say(i, {
    content: QUAL.outConfirm(current ? clock(current.starts_at) : null),
    components: [
      {
        type: ComponentType.ActionRow,
        components: [{ type: ComponentType.Button, custom_id: cid(ACTIONS.outYes, team.team_id), label: QUAL.outConfirmButton, style: ButtonStyle.Danger }],
      },
    ],
  });
}

async function runOutYes(i: ComponentOrModal, ctx: ElCtx, args: string[]): Promise<void> {
  const [teamId] = args;
  if (!isUuid(teamId)) return say(i, { content: QUAL.stale, components: [] });
  const team = await pressingTeam(i, ctx);
  if (!team) return;
  if (team.team_id !== teamId) return say(i, { content: QUAL.stale, components: [] });
  const name = (await loadBoard(ctx.api, ctx.guildId)).teams.find((t) => t.team_id === teamId)?.project_name || team.project_name;
  const freed = await ctx.api.call<{ room: number; starts_at: string } | null>(OPTOUT_FN, ctx.guildId, ctx.userId, teamId);
  const port = channelPort(ctx.rt, ctx.guildId);
  await say(i, { content: QUAL.outDone, components: [] });
  await refreshPost(ctx.api, port, ctx.guildId, teamId);
  await line(port, team.channel_id, QUAL.outBy(ctx.userId));
  if (freed && typeof freed.room === "number" && typeof freed.starts_at === "string") {
    const { judge } = await rooms(port);
    await line(port, judge.get(freed.room), QUAL.judgeOptOut(clock(freed.starts_at), name, team.slot));
  }
}

async function runPost(i: ChatInputCommandInteraction, ctx: ElCtx): Promise<void> {
  const board = await loadBoard(ctx.api, ctx.guildId);
  if (!hasTimetable(board)) return say(i, QUAL.noBoard);
  const only = i.options.getInteger(OPT_PLOT);
  const teams = only === null ? board.teams : board.teams.filter((t) => t.plot === only);
  if (only !== null && teams.length === 0) return say(i, QUAL.noSuchPlot);
  const port = channelPort(ctx.rt, ctx.guildId);
  const { waiting } = await rooms(port);
  const counts = { posted: 0, updated: 0, failed: 0, skipped: 0 };
  let done = 0;
  for (const team of teams) {
    done += 1;
    if (!team.channel_id) {
      counts.skipped += 1;
      continue;
    }
    try {
      if (team.post_channel_id && team.post_message_id && port.editMessage) {
        try {
          const payload = postPayload(board, team.team_id, waiting);
          await port.editMessage(team.post_channel_id, team.post_message_id, { content: payload.content, components: payload.components });
          counts.updated += 1;
          continue;
        } catch (error) {
          if (logCode(error) !== "10008") throw error;
        }
      }
      await sendPost(ctx.api, port, ctx.guildId, board, team, waiting);
      counts.posted += 1;
    } catch (error) {
      counts.failed += 1;
      console.warn(`[elemental] qualifier post failed (${logCode(error)})`);
    }
    if (done % 20 === 0) await say(i, `${QUAL.posted(counts)} (${done}/${teams.length})`).catch(() => undefined);
  }
  console.log(`[elemental] qualifier posts: ${counts.posted} new, ${counts.updated} updated, ${counts.failed} failed`);
  await say(i, QUAL.posted(counts));
}

// ---------------------------------------------------------------------------
// Reminders
// ---------------------------------------------------------------------------

export interface ReminderPorts {
  board(guildId: string): Promise<Board>;
  members(guildId: string, teamId: string): Promise<string[]>;
  waiting(guildId: string): Promise<ReadonlyMap<number, string>>;
  send(guildId: string, channelId: string, body: { content: string; allowedMentions: { parse: never[]; users?: string[] } }): Promise<void>;
  mark(guildId: string, slotIds: string[]): Promise<number>;
}

/** One pass over the guilds. Never throws. Returns how many reminders were sent. */
export async function sendReminders(ports: ReminderPorts, guildIds: readonly string[], sent: Set<string>, now: number = Date.now()): Promise<number> {
  let count = 0;
  for (const guildId of guildIds) {
    let due: DueReminder[];
    try {
      due = remindersDue(await ports.board(guildId), now);
    } catch (error) {
      // A guild with no settings row raises here every minute: quiet unless it is something else.
      if (!(error instanceof ElementalError)) console.warn(`[elemental] qualifier reminders: board not read (${logCode(error)})`);
      continue;
    }
    if (!due.length) continue;
    const waiting = await ports.waiting(guildId).catch(() => new Map<number, string>());
    for (const { slot, channelId } of due) {
      const key = `${slot.slot_id}|${slot.team_id}`;
      if (!sent.has(key)) {
        const users = await ports.members(guildId, slot.team_id as string).catch(() => [] as string[]);
        try {
          await ports.send(guildId, channelId, {
            content: QUAL.reminder({
              pings: users.map((id) => `<@${id}>`).join(" "),
              clock: clock(slot.starts_at),
              room: slot.room,
              waitingId: waiting.get(slot.room) ?? null,
            }),
            allowedMentions: users.length ? { parse: [], users } : { parse: [] },
          });
        } catch (error) {
          console.warn(`[elemental] qualifier reminder failed (${logCode(error)})`);
          continue;
        }
        sent.add(key);
        count += 1;
      }
      await ports.mark(guildId, [slot.slot_id]).catch((error: unknown) => {
        console.warn(`[elemental] qualifier reminder: mark failed (${logCode(error)}), kept in memory`);
      });
    }
  }
  if (count) console.log(`[elemental] qualifier reminders: ${count} sent`);
  return count;
}

function reminderPorts(rt: ElementalRuntime): ReminderPorts {
  return {
    board: (guildId) => loadBoard(rt.api, guildId),
    members: (guildId, teamId) => memberIds(rt.api, guildId, teamId),
    waiting: async (guildId) => (await rooms(channelPort(rt, guildId))).waiting,
    send: async (guildId, channelId, body) => {
      await channelPort(rt, guildId).send(channelId, body as never);
    },
    mark: async (guildId, slotIds) => Number(await rt.api.call<number>(MARK_FN, guildId, slotIds)) || 0,
  };
}

export const feature: ElementalFeature = {
  name: "qualifier",
  staffSubcommands: [
    {
      type: ApplicationCommandOptionType.Subcommand,
      name: SUB,
      description: QUAL.postDescription,
      options: [{ type: ApplicationCommandOptionType.Integer, name: OPT_PLOT, description: QUAL.optPlot, required: false, min_value: 1, max_value: 999 }],
    },
  ],
  // Host only: an empty gate lets the Host alone through.
  commandHandlers: { [`el ${SUB}`]: { ack: "ephemeral", gate: [], run: runPost } },
  actions: {
    // No staff gate: students press these. pressingTeam checks the team, Host and Safety.
    [ACTIONS.move]: { ack: "ephemeral", run: runMoveAsk },
    [ACTIONS.pick]: { ack: "update", run: runPick },
    [ACTIONS.out]: { ack: "ephemeral", run: runOutAsk },
    [ACTIONS.outYes]: { ack: "update", run: runOutYes },
  },
  start(rt) {
    const ports = reminderPorts(rt);
    const sent = new Set<string>();
    let running = false;
    const run = () => {
      if (running) return;
      running = true;
      sendReminders(ports, rt.env.guildIds, sent)
        .catch(() => undefined)
        .finally(() => (running = false));
    };
    const timer = setInterval(run, POLL_MS);
    timer.unref?.();
    return () => clearInterval(timer);
  },
};
