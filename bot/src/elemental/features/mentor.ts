import {
  ComponentType,
  DiscordAPIError,
  Routes,
  type APIActionRowComponent,
  type APIComponentInMessageActionRow,
  type APISelectMenuOption,
  type ChatInputCommandInteraction,
} from "discord.js";

import {
  MENTOR_DOOR_PATH,
  mentorRates,
  nudgeDay,
  parseMentorDoor,
  parseMentorTotals,
  parseSlotKey,
  slotKey,
  type MentorDoor,
  type MentorDoorSlot,
} from "../../../../lib/elemental/core/mentor";
import { ElementalDbError, ElementalError, type ElementalApi } from "../api";
import { notify, say, type ComponentOrModal, type ElCtx, type ElementalFeature, type ElementalRuntime } from "../context";
import { MENTOR, MENTOR_STAFF } from "../copy/mentor";
import { cid, isSnowflake, isUuid } from "../ids";
import { realSleep, withRetry } from "../queue";
import { createOwnerQaPoller } from "./ownerqa";

/**
 * The mentor door (HAC-104). Goal: every team talks to a mentor at least
 * twice between Sun 6 and Wed 9 Dec.
 *
 * - /mentor in a team channel (members only): how many accepted talks the
 *   team has, its talks still to come, and up to two menus of open times,
 *   the team's element owner(s) first, then every other approved mentor. A
 *   pick books the time for the TEAM (elemental_bot_mentor_book; the rules
 *   live in SQL) and says so in the team channel. The talk happens with the
 *   whole team in a group voice room: never a DM, never 1:1.
 * - Every minute, for each guild: the team channel posts that are due
 *   (elemental_bot_mentor_updates): the mentor accepted, the mentor can't
 *   make it, and a reminder 1 hour before an accepted talk. On 7 and 8 Dec
 *   from 18:00 Bangkok, teams with fewer than 2 accepted talks get one nudge
 *   pointing to /mentor. Each post is claimed in elemental_posts before it is
 *   sent (no lease: a crash between send and mark never posts twice).
 * - /el totals gets the staff numbers (mentorTotalsText; staff.ts).
 * - The problem owners' group Q&A posts run beside it (features/ownerqa.ts),
 *   started and stopped with this feature so registry.ts stays untouched.
 *
 * Never a DM. Logs carry codes only, never names, ids of people or text.
 */

export const MENTOR_COMMAND = "mentor";
export const ACTIONS = { book: "mbook" } as const;
export const FN = {
  door: "elemental_bot_mentor_door",
  book: "elemental_bot_mentor_book",
  updates: "elemental_bot_mentor_updates",
  nudge: "elemental_bot_mentor_nudge_targets",
  totals: "elemental_bot_mentor_totals",
} as const;

/** Discord's caps: options per select menu. */
export const MENU_OPTIONS = 25;
/** How often the team channel posts are looked for. */
export const POLL_MS = 60_000;
const DISCORD_ATTEMPTS = 3;

/** The site, as canvas links use it (features/canvas.ts CANVAS_SITE). */
export const DOOR_URL = `https://passionseed.org${MENTOR_DOOR_PATH}`;

type Row = APIActionRowComponent<APIComponentInMessageActionRow>;

function codeOf(error: unknown): string {
  if (error instanceof ElementalError) return `el:${error.code}`;
  if (error instanceof ElementalDbError) return `SQLSTATE ${error.sqlstate}`;
  if (error instanceof DiscordAPIError) return `discord ${error.code} (${error.status})`;
  return (error as Error)?.name ?? "error";
}

// ---------------------------------------------------------------------------
// The door: /mentor
// ---------------------------------------------------------------------------

/**
 * Up to MENU_OPTIONS slots, spread over mentors: each mentor's earliest
 * times first, round by round, then in time order. So one mentor with many
 * hours never fills the whole menu.
 */
export function spreadSlots(slots: readonly MentorDoorSlot[], max = MENU_OPTIONS): MentorDoorSlot[] {
  const byMentor = new Map<string, MentorDoorSlot[]>();
  for (const s of [...slots].sort((a, b) => a.slot.localeCompare(b.slot))) {
    const list = byMentor.get(s.mentorId) ?? [];
    list.push(s);
    byMentor.set(s.mentorId, list);
  }
  const queues = [...byMentor.values()];
  const picked: MentorDoorSlot[] = [];
  for (let round = 0; picked.length < max && queues.some((q) => q.length > round); round += 1) {
    for (const q of queues) {
      if (picked.length >= max) break;
      if (q[round]) picked.push(q[round]);
    }
  }
  return picked.sort((a, b) => a.slot.localeCompare(b.slot) || a.mentorId.localeCompare(b.mentorId));
}

function menu(door: MentorDoor, slots: MentorDoorSlot[], placeholder: string, which: "owner" | "other"): Row {
  const names = new Map(door.mentors.map((m) => [m.mentorId, m]));
  const options: APISelectMenuOption[] = slots.map((s) => {
    const m = names.get(s.mentorId);
    const description = MENTOR.optionDescription(m?.title ?? "", m?.org ?? "");
    return {
      label: MENTOR.option(s.slot, m?.name ?? ""),
      value: slotKey(s.mentorId, s.slot),
      ...(description ? { description } : {}),
    };
  });
  return {
    type: ComponentType.ActionRow,
    components: [
      {
        type: ComponentType.StringSelect,
        custom_id: cid(ACTIONS.book, which),
        placeholder: placeholder.slice(0, 150),
        min_values: 1,
        max_values: 1,
        options,
      },
    ],
  };
}

/** The door's private message: the count, the team's talks, the menus. Exported for tests. */
export function doorView(door: MentorDoor): { content: string; components: Row[] } {
  const lines = [MENTOR.head, MENTOR.count(door.confirmed)];
  if (door.bookings.length) {
    lines.push("", MENTOR.upcomingHead, ...door.bookings.map((b) => MENTOR.upcoming(b.slot, b.mentorName, b.status, b.room)));
  }
  const components: Row[] = [];
  lines.push("");
  if (!door.canBook) {
    lines.push(MENTOR.atLimit(door.openLimit));
  } else if (!door.slots.length) {
    lines.push(MENTOR.none);
  } else {
    const owners = door.slots.filter((s) => s.owner);
    const others = door.slots.filter((s) => !s.owner);
    if (owners.length) components.push(menu(door, spreadSlots(owners), MENTOR.ownerMenu(door.team.element, owners.length), "owner"));
    if (others.length) components.push(menu(door, spreadSlots(others), MENTOR.otherMenu(others.length), "other"));
    lines.push(MENTOR.how);
  }
  lines.push(MENTOR.web(DOOR_URL));
  return { content: lines.join("\n").slice(0, 2000), components };
}

function refusalText(error: unknown): string | null {
  if (!(error instanceof ElementalError)) return null;
  return (MENTOR.errors as Record<string, string>)[error.code] ?? null;
}

async function runDoor(i: ChatInputCommandInteraction, ctx: ElCtx): Promise<void> {
  if (!ctx.channelId) return notify(i, MENTOR.notTeamChannel);
  let raw: unknown;
  try {
    raw = await ctx.api.call<unknown>(FN.door, ctx.guildId, ctx.channelId, ctx.userId);
  } catch (error) {
    const text = refusalText(error);
    if (text) return notify(i, text);
    throw error;
  }
  const door = parseMentorDoor(raw);
  if (!door) throw new ElementalError("failed", undefined, FN.door);
  await say(i, doorView(door));
}

interface Booked {
  booking_id?: unknown;
  mentor_name?: unknown;
  slot?: unknown;
  already?: unknown;
}

/** Posts one line in a channel; true when Discord took it. Never throws. */
async function post(rt: ElementalRuntime, channelId: string, content: string, sleep = realSleep): Promise<string | null> {
  try {
    const sent = (await withRetry(
      () => rt.client.rest.post(Routes.channelMessages(channelId), { body: { content, allowed_mentions: { parse: [] } } }),
      { maxAttempts: DISCORD_ATTEMPTS, sleep }
    )) as { id?: unknown } | null;
    return isSnowflake(sent?.id) ? sent.id : "";
  } catch (error) {
    console.error(`[elemental] mentor: post failed (${codeOf(error)})`);
    return null;
  }
}

async function onBook(i: ComponentOrModal, ctx: ElCtx): Promise<void> {
  if (!i.isStringSelectMenu()) return;
  const picked = parseSlotKey(i.values[0]);
  if (!picked || !ctx.channelId) return notify(i, MENTOR.errors.bad_slot);
  let booked: Booked;
  try {
    booked = await ctx.api.call<Booked>(FN.book, ctx.guildId, ctx.channelId, ctx.userId, picked.mentorId, picked.slot);
  } catch (error) {
    const text = refusalText(error);
    if (text) return notify(i, text);
    throw error;
  }
  if (!booked || !isUuid(booked.booking_id)) throw new ElementalError("failed", undefined, FN.book);
  const name = typeof booked.mentor_name === "string" ? booked.mentor_name : "";
  const slot = typeof booked.slot === "string" ? booked.slot : picked.slot;
  if (booked.already === true) return say(i, { content: MENTOR.already(slot, name), components: [] });
  // The booker's answer first, then the line the whole team sees.
  await say(i, { content: MENTOR.booked(slot, name), components: [] });
  await post(ctx.rt, ctx.channelId, MENTOR.bookedPost(ctx.userId, slot, name));
}

// ---------------------------------------------------------------------------
// Team channel posts: accepted, declined, the 1-hour reminder, the nudge
// ---------------------------------------------------------------------------

export interface MentorUpdate {
  kind: "yes" | "no" | "remind";
  booking_id: string;
  channel_id: string;
  slot: string;
  mentor_name: string;
  room: number | null;
}

/** The post for one update row. Exported for tests. */
export function updateText(u: MentorUpdate): string {
  if (u.kind === "yes") return MENTOR.yesPost(u.slot, u.mentor_name, u.room);
  if (u.kind === "no") return MENTOR.noPost(u.slot, u.mentor_name);
  return MENTOR.remindPost(u.slot, u.mentor_name, u.room);
}

function asUpdate(row: Record<string, unknown>): MentorUpdate | null {
  const kind = row.kind;
  if ((kind !== "yes" && kind !== "no" && kind !== "remind") || !isUuid(row.booking_id) || !isSnowflake(row.channel_id)) return null;
  const slot = row.slot instanceof Date ? row.slot.toISOString() : typeof row.slot === "string" ? row.slot : null;
  if (!slot) return null;
  const room = typeof row.room === "number" && Number.isInteger(row.room) && row.room > 0 ? row.room : null;
  return { kind, booking_id: row.booking_id, channel_id: row.channel_id, slot, mentor_name: String(row.mentor_name ?? ""), room };
}

async function claimAndPost(
  rt: ElementalRuntime,
  guildId: string,
  kind: string,
  key: string,
  channelId: string,
  content: string,
  sleep: (ms: number) => Promise<void>
): Promise<boolean> {
  const api: ElementalApi = rt.api;
  const claimed = await api.call<boolean>("elemental_bot_post_claim", guildId, kind, key, null);
  if (!claimed) return false;
  const messageId = await post(rt, channelId, content, sleep);
  try {
    await api.call("elemental_bot_post_mark", guildId, kind, key, messageId === null ? "failed" : "sent", messageId || null);
  } catch (error) {
    console.error(`[elemental] mentor: ${kind} not marked (${codeOf(error)})`);
  }
  return messageId !== null;
}

/** One guild's due posts. Returns how many were sent. */
export async function postUpdates(rt: ElementalRuntime, guildId: string, sleep = realSleep): Promise<number> {
  const rows = await rt.api.rows<Record<string, unknown>>(FN.updates, guildId);
  let sent = 0;
  for (const row of rows) {
    const u = asUpdate(row);
    if (!u) continue;
    if (await claimAndPost(rt, guildId, `mentor_${u.kind}`, u.booking_id, u.channel_id, updateText(u), sleep)) sent += 1;
  }
  return sent;
}

/** The 7 and 8 Dec nudge, once per team per day, from 18:00 Bangkok. Returns how many were sent. */
export async function postNudges(rt: ElementalRuntime, guildId: string, now: number, sleep = realSleep): Promise<number> {
  const day = nudgeDay(now);
  if (!day) return 0;
  const rows = await rt.api.rows<{ team_id?: unknown; channel_id?: unknown; confirmed?: unknown }>(FN.nudge, guildId);
  let sent = 0;
  for (const r of rows) {
    if (!isUuid(r.team_id) || !isSnowflake(r.channel_id)) continue;
    const confirmed = typeof r.confirmed === "number" ? r.confirmed : 0;
    if (await claimAndPost(rt, guildId, "mentor_nudge", `${day}|${r.team_id}`, r.channel_id, MENTOR.nudgePost(confirmed), sleep)) sent += 1;
  }
  return sent;
}

/** Postgres "undefined function": the mentor door migration isn't applied yet. */
const MISSING_FUNCTION = "42883";
/** While the migration is missing, the poller rests this long between tries (and logs once each time). */
export const MISSING_BACKOFF_MS = 30 * 60_000;

/** One pass over every guild. A guild that fails is logged and skipped. Returns false when the SQL isn't there yet. */
export async function pollOnce(rt: ElementalRuntime, now: number = Date.now(), sleep = realSleep): Promise<boolean> {
  if (!rt.connected()) return true;
  for (const guildId of rt.env.guildIds) {
    try {
      const settings = await rt.settings.get(guildId);
      if (!settings) continue;
      await postUpdates(rt, guildId, sleep);
      await postNudges(rt, guildId, now, sleep);
    } catch (error) {
      console.error(`[elemental] mentor: poll failed (${codeOf(error)})`);
      if (error instanceof ElementalDbError && error.sqlstate === MISSING_FUNCTION) return false;
    }
  }
  return true;
}

// ---------------------------------------------------------------------------
// Staff numbers for /el totals
// ---------------------------------------------------------------------------

/** The mentor lines under /el totals; a short note when the numbers can't be read. */
export async function mentorTotalsText(api: ElementalApi, guildId: string): Promise<string> {
  try {
    const t = parseMentorTotals(await api.call<unknown>(FN.totals, guildId));
    if (!t) return MENTOR_STAFF.unavailable;
    const rates = mentorRates(t);
    return [
      MENTOR_STAFF.head,
      MENTOR_STAFF.line({ confirmed: t.confirmed, perTeam: rates.perTeam, twoPlus: t.twoPlus, teams: t.teams, sharePct: rates.sharePct }),
      MENTOR_STAFF.spread(t),
      MENTOR_STAFF.pipeline({ pending: t.pending, cancelled: t.cancelled, cancelPct: rates.cancelPct, mentors: t.mentors, openSlots: t.openSlots }),
    ].join("\n");
  } catch (error) {
    console.error(`[elemental] mentor: totals failed (${codeOf(error)})`);
    return MENTOR_STAFF.unavailable;
  }
}

export const feature: ElementalFeature = {
  name: "mentor",
  commands: [{ name: MENTOR_COMMAND, description: MENTOR.description.slice(0, 100) }],
  commandHandlers: {
    [MENTOR_COMMAND]: { ack: "ephemeral", run: runDoor },
  },
  actions: {
    [ACTIONS.book]: { ack: "update", run: (i, ctx) => onBook(i, ctx) },
  },
  start(rt) {
    let running: Promise<void> | null = null;
    let restUntil = 0;
    const timer = setInterval(() => {
      if (running || Date.now() < restUntil) return;
      running = pollOnce(rt)
        .then((ready) => {
          if (!ready) restUntil = Date.now() + MISSING_BACKOFF_MS;
        })
        .finally(() => {
          running = null;
        });
    }, POLL_MS);
    timer.unref?.();
    const ownerQa = createOwnerQaPoller(rt);
    ownerQa.start();
    return async () => {
      clearInterval(timer);
      await running;
      await ownerQa.stop();
    };
  },
};
