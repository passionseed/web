import {
  ButtonStyle,
  ComponentType,
  MessageFlags,
  Routes,
  type APIActionRowComponent,
  type APIComponentInMessageActionRow,
  type ButtonInteraction,
} from "discord.js";

import { ElementalDbError, ElementalError } from "../api";
import type { ElementalFeature, ElementalRuntime } from "../context";
import { MENTOR_DM, noteLine, type DmTeam } from "../copy/mentordm";
import { cid, isSnowflake, isUuid, parseCid } from "../ids";
import { realSleep } from "../queue";
import { isElement } from "../roles";
import { classifyDmError } from "./voicedm";

/**
 * DMs to mentors (adults), off unless ELEMENTAL_MENTOR_DM=on.
 *
 * - ask: a new pending talk with a mentor who has mentor_profiles.
 *   discord_user_id gets one DM: team, time, topic note, ✅ ตอบรับ / ❌ ไม่สะดวก.
 *   A click runs elemental_bot_mentor_answer, which checks the clicker is the
 *   booking's mentor and the talk is still pending and to come, then applies
 *   the web's transition (status, discord_room). The DM is edited to show the
 *   outcome without buttons. The team channel lines still come from the
 *   mentor poller (features/mentor.ts, elemental_bot_mentor_updates).
 * - brief: 5 minutes before an accepted talk, one DM: team, element, plot,
 *   voice room, Discord room number, topic note, members as mentions that
 *   never ping, and the mentor-login whiteboard link.
 *
 * Safeguarding: the only recipient is the booking's own mentor; SQL never
 * returns a Discord id that belongs to a student of the edition. Never a
 * student's name, school, contact or registration id. Each DM is claimed in
 * elemental_posts before it is sent (no lease), so restarts never send twice.
 * Logs carry counts and codes only.
 */

export const MENTOR_DM_ACTION = "mdm";
export const FNS = { due: "elemental_bot_mentor_dm_due", answer: "elemental_bot_mentor_answer" } as const;
export const KINDS = { ask: "mentor_dm_ask", brief: "mentor_dm_brief" } as const;
export const SITE = "https://passionseed.org";
export const DOOR_URL = `${SITE}/hackathon/mentor/dashboard`;
export const boardUrl = (bookingId: string) => `${SITE}/hackathon/mentor/team-board/${bookingId}`;
export const POLL_MS = 60_000;
export const DM_GAP_MS = 1_000;
export const PAUSE_MS = 15 * 60_000;
export const MISSING_BACKOFF_MS = 30 * 60_000;
const MISSING_FUNCTION = "42883";
const MAX_CHARS = 2000;

export function mentorDmOn(env: NodeJS.ProcessEnv = process.env): boolean {
  return env.ELEMENTAL_MENTOR_DM?.trim().toLowerCase() === "on";
}

export interface DueDm {
  kind: "ask" | "brief";
  bookingId: string;
  mentorId: string;
  slot: string;
  minutes: number;
  note: string;
  room: number | null;
  team: DmTeam;
  voiceId: string | null;
  members: string[];
}

const posInt = (v: unknown): number | null => (typeof v === "number" && Number.isInteger(v) && v > 0 ? v : null);

/** One row of elemental_bot_mentor_dm_due, checked; null when anything is off. */
export function asDue(row: Record<string, unknown>): DueDm | null {
  const kind = row.kind;
  if ((kind !== "ask" && kind !== "brief") || !isUuid(row.booking_id) || !isSnowflake(row.mentor_discord_id)) return null;
  const slot = row.slot instanceof Date ? row.slot.toISOString() : typeof row.slot === "string" ? row.slot : null;
  if (!slot || Number.isNaN(Date.parse(slot))) return null;
  const teamSlot = typeof row.team_slot === "number" && Number.isInteger(row.team_slot) ? row.team_slot : null;
  const members = (Array.isArray(row.member_ids) ? row.member_ids : []).filter(isSnowflake);
  return {
    kind,
    bookingId: row.booking_id,
    mentorId: row.mentor_discord_id,
    slot,
    minutes: posInt(row.duration_minutes) ?? 30,
    note: noteLine(typeof row.notes === "string" ? row.notes : ""),
    room: posInt(row.room),
    team: {
      slot: teamSlot,
      element: isElement(row.element) ? row.element : null,
      name: typeof row.project_name === "string" ? row.project_name : "",
    },
    voiceId: isSnowflake(row.voice_channel_id) ? row.voice_channel_id : null,
    members,
  };
}

type Row = APIActionRowComponent<APIComponentInMessageActionRow>;

export interface DmBody {
  content: string;
  components: Row[];
  allowed_mentions: { parse: [] };
}

function clip(text: string): string {
  return text.length <= MAX_CHARS ? text : `${text.slice(0, MAX_CHARS - 1)}…`;
}

/** The DM for one due row. Exported for tests. */
export function dmBody(d: DueDm, guildId: string): DmBody {
  if (d.kind === "brief") {
    const content = MENTOR_DM.brief({
      team: d.team,
      slot: d.slot,
      voiceId: d.voiceId,
      room: d.room,
      note: d.note,
      members: d.members,
      boardUrl: boardUrl(d.bookingId),
    });
    return { content: clip(content), components: [], allowed_mentions: { parse: [] } };
  }
  const content = MENTOR_DM.ask({ team: d.team, slot: d.slot, minutes: d.minutes, note: d.note, doorUrl: DOOR_URL });
  return {
    content: clip(content),
    components: [
      {
        type: ComponentType.ActionRow,
        components: [
          { type: ComponentType.Button, style: ButtonStyle.Success, emoji: { name: "✅" }, label: MENTOR_DM.yes, custom_id: cid(MENTOR_DM_ACTION, guildId, d.bookingId, "yes") },
          { type: ComponentType.Button, style: ButtonStyle.Danger, emoji: { name: "❌" }, label: MENTOR_DM.no, custom_id: cid(MENTOR_DM_ACTION, guildId, d.bookingId, "no") },
        ],
      },
    ],
    allowed_mentions: { parse: [] },
  };
}

export interface MentorDmPorts {
  due(guildId: string): Promise<Record<string, unknown>[]>;
  claim(guildId: string, kind: string, key: string): Promise<boolean>;
  mark(guildId: string, kind: string, key: string, status: "sent" | "failed", messageId: string | null): Promise<unknown>;
  /** DMs the user; returns the message id. Throws Discord's error. */
  send(userId: string, body: DmBody): Promise<string | null>;
}

function codeOf(error: unknown): string {
  if (error instanceof ElementalError) return `el:${error.code}`;
  if (error instanceof ElementalDbError) return `SQLSTATE ${error.sqlstate}`;
  const e = error as { code?: unknown; status?: unknown; name?: string } | null;
  return String(e?.code ?? e?.status ?? e?.name ?? "error");
}

export function dmPorts(rt: ElementalRuntime): MentorDmPorts {
  return {
    due: (g) => rt.api.rows<Record<string, unknown>>(FNS.due, g),
    claim: (g, k, key) => rt.api.call<boolean>("elemental_bot_post_claim", g, k, key, null),
    mark: (g, k, key, status, messageId) => rt.api.call("elemental_bot_post_mark", g, k, key, status, messageId),
    async send(userId, body) {
      // The mentor's DM channel, then the message. The recipient is always a mentor's discord_user_id from SQL.
      const channel = (await rt.client.rest.post(Routes.userChannels(), { body: { recipient_id: userId } })) as { id?: unknown };
      if (!isSnowflake(channel?.id)) throw new Error("no DM channel");
      const sent = (await rt.client.rest.post(Routes.channelMessages(channel.id), { body })) as { id?: unknown } | null;
      const id = sent?.id;
      return isSnowflake(id) ? id : null;
    },
  };
}

export interface PassResult {
  sent: number;
  closed: number;
  failed: number;
  paused: boolean;
}

/** One guild's due DMs: claim, send, mark. Stops the pass on a rate limit. */
export async function sendDue(ports: MentorDmPorts, guildId: string, sleep: (ms: number) => Promise<void> = realSleep): Promise<PassResult> {
  const result: PassResult = { sent: 0, closed: 0, failed: 0, paused: false };
  const rows = await ports.due(guildId);
  for (const row of rows) {
    const d = asDue(row);
    if (!d) continue;
    const kind = KINDS[d.kind];
    if (!(await ports.claim(guildId, kind, d.bookingId))) continue;
    let status: "sent" | "failed" = "sent";
    let messageId: string | null = null;
    try {
      messageId = await ports.send(d.mentorId, dmBody(d, guildId));
      result.sent += 1;
    } catch (error) {
      const outcome = classifyDmError(error);
      if (outcome === "closed") {
        // DMs closed: recorded as done, never retried.
        result.closed += 1;
      } else {
        status = "failed";
        result.failed += 1;
        console.warn(`[elemental] mentor DM ${kind} ${outcome} (${codeOf(error)})`);
      }
      if (outcome === "pause") result.paused = true;
    }
    await ports.mark(guildId, kind, d.bookingId, status, messageId).catch((error: unknown) => console.error(`[elemental] mentor DM ${kind} not marked (${codeOf(error)})`));
    if (result.paused) break;
    await sleep(DM_GAP_MS);
  }
  return result;
}

/** One pass over every guild. "missing" when the migration isn't applied; "pause" after a rate limit. */
export async function pollOnce(rt: ElementalRuntime, ports: MentorDmPorts = dmPorts(rt), sleep = realSleep): Promise<"ok" | "missing" | "pause"> {
  if (!rt.connected()) return "ok";
  for (const guildId of rt.env.guildIds) {
    try {
      if (!(await rt.settings.get(guildId))) continue;
      const r = await sendDue(ports, guildId, sleep);
      if (r.sent || r.closed || r.failed) console.log(`[elemental] mentor DMs: sent ${r.sent}, closed ${r.closed}, failed ${r.failed}`);
      if (r.paused) return "pause";
    } catch (error) {
      console.error(`[elemental] mentor DM poll failed (${codeOf(error)})`);
      if (error instanceof ElementalDbError && error.sqlstate === MISSING_FUNCTION) return "missing";
    }
  }
  return "ok";
}

type AnswerResult = "confirmed" | "cancelled" | "not_found" | "not_yours" | "already_confirmed" | "already_cancelled" | "past";

/** The line added under the request for one answer. Exported for tests. */
export function outcomeLine(result: AnswerResult, room: number | null): string {
  if (result === "confirmed") return MENTOR_DM.outcome.confirmed(room);
  if (result === "not_yours") return MENTOR_DM.notYours;
  return MENTOR_DM.outcome[result];
}

const RESULTS = new Set<AnswerResult>(["confirmed", "cancelled", "not_found", "not_yours", "already_confirmed", "already_cancelled", "past"]);

export type DmButton = Pick<ButtonInteraction, "customId" | "user" | "deferUpdate" | "editReply" | "followUp"> & {
  message?: { content?: string } | null;
};

/**
 * A ✅ / ❌ click in a mentor's DM (index.ts routes DM buttons here first).
 * false when the custom id is not this feature's. Never throws.
 */
export async function handleMentorDmButton(rt: Pick<ElementalRuntime, "api" | "env">, i: DmButton): Promise<boolean> {
  const parsed = parseCid(i.customId);
  if (parsed?.action !== MENTOR_DM_ACTION) return false;
  const [guildId, bookingId, answer] = parsed.args;
  if (!guildId || !rt.env.guildIds.includes(guildId) || !isUuid(bookingId) || (answer !== "yes" && answer !== "no")) return true;
  try {
    await i.deferUpdate();
  } catch {
    return true;
  }
  let result: AnswerResult;
  let room: number | null = null;
  try {
    const r = await rt.api.call<{ result?: unknown; room?: unknown } | null>(FNS.answer, guildId, i.user.id, bookingId, answer);
    if (!r || !RESULTS.has(r.result as AnswerResult)) throw new Error("bad answer");
    result = r.result as AnswerResult;
    room = posInt(r.room);
  } catch (error) {
    console.error(`[elemental] mentor DM answer failed (${codeOf(error)})`);
    await i.followUp({ content: MENTOR_DM.busy, flags: MessageFlags.Ephemeral }).catch(() => undefined);
    return true;
  }
  if (result === "not_yours") {
    await i.followUp({ content: MENTOR_DM.notYours, flags: MessageFlags.Ephemeral }).catch(() => undefined);
    return true;
  }
  const base = (i.message?.content ?? "").slice(0, MAX_CHARS - 300);
  await i
    .editReply({ content: clip(`${base}\n\n${outcomeLine(result, room)}`), components: [], allowedMentions: { parse: [] } })
    .catch((error: unknown) => console.error(`[elemental] mentor DM edit failed (${codeOf(error)})`));
  return true;
}

export const feature: ElementalFeature = {
  name: "mentordm",
  start(rt) {
    if (!mentorDmOn()) return;
    const ports = dmPorts(rt);
    let running: Promise<void> | null = null;
    let restUntil = 0;
    const timer = setInterval(() => {
      if (running || Date.now() < restUntil) return;
      running = pollOnce(rt, ports)
        .then((state) => {
          if (state === "missing") restUntil = Date.now() + MISSING_BACKOFF_MS;
          if (state === "pause") restUntil = Date.now() + PAUSE_MS;
        })
        .finally(() => {
          running = null;
        });
    }, POLL_MS);
    timer.unref?.();
    return async () => {
      clearInterval(timer);
      await running;
    };
  },
};
