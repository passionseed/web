import { ActionRowBuilder, ButtonBuilder, ButtonStyle, ChannelType } from "discord.js";

import { QuestDbError, QuestError, type QuestApi } from "./api";
import { safePost, type OutboxRender } from "./copy";
import { openToStudents, type Permissioned } from "./campfire";
import { cid } from "./ids";
import { TALK_ANSWERED, TALK_CARD, TALK_KIND, TALK_MISSED } from "./talkCopy";
import type { Row, Tone } from "./view";
import { workroomsPlan, type ChannelLike } from "./handlers/workrooms";

/**
 * "คุยกับพี่" in Discord (20261201220000_shift_quest_talk, Linear HAC-104).
 *
 * A student asks on the island; the database files a help request for the
 * mentors and queues three kinds of post, all through the outbox:
 *
 * - talk_request (staff channel): the card that pings the reviewer role and
 *   the reviewers (read at send time, as review posts), with one button,
 *   "ไปเลย" (custom id tk_go, handlers/talk.ts).
 * - talk_answered (community help channel): a mentor went. It pings the
 *   student, and the teammates only while the team shows its name
 *   (shift_quest_talk_post, read at send time), names the mentor without
 *   pinging them, and links the work room.
 * - talk_missed (community help channel): nobody went within 15 minutes; the
 *   request stays in /review help. Pings only the student.
 *
 * Group voice only: the room is one of the public work rooms ("ทำงานด้วยกัน",
 * handlers/workrooms.ts) every student can see and join, or, while no work
 * room exists, the campfire's voice channel (the coworking channel, open to
 * students: campfire.ts openToStudents). Never a DM, never a 1:1 call.
 */

/** Delivery kinds this file renders. */
export const TALK_KINDS = new Set(["talk_request", "talk_answered", "talk_missed"]);

export const TALK_TONES: Record<string, Tone> = {
  talk_request: "staff",
  talk_answered: "island",
  talk_missed: "island",
};

const SNOWFLAKE = /^\d{15,22}$/;
const ROOM_ID = /^\d{5,25}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** At most this many teammates pinged in one post (a team is far smaller). */
const MAX_TEAM_PINGS = 10;

function snowflakes(value: unknown, max: number): string[] {
  return Array.isArray(value) ? [...new Set(value.filter((id): id is string => typeof id === "string" && SNOWFLAKE.test(id)))].slice(0, max) : [];
}

function kindOf(params: Record<string, unknown>): string {
  return typeof params.kind === "string" && TALK_KIND[params.kind] ? params.kind : "stuck";
}

/** The student's line as a quote, so it reads as their words. */
function quoted(text: unknown, max: number): string {
  const said = safePost(typeof text === "string" ? text : "", max);
  return said ? said.split("\n").map((line) => `> ${line}`).join("\n") : "";
}

/**
 * The words of one talk delivery. memberUserId is the student, peerUserId the
 * mentor who went (talk_answered only). Params pings (talk_request) and
 * team_user_ids (talk_answered) are added at send time. Null for any other kind.
 */
export function renderTalk(
  kind: string,
  params: Record<string, any>,
  memberUserId: string | null,
  peerUserId: string | null
): OutboxRender | null {
  const student = memberUserId && SNOWFLAKE.test(memberUserId) ? memberUserId : null;
  const who = student ? `<@${student}>` : "นักเรียน";
  switch (kind) {
    case "talk_request": {
      const roleId = typeof params.pings?.roleId === "string" && SNOWFLAKE.test(params.pings.roleId) ? params.pings.roleId : null;
      const users = snowflakes(params.pings?.userIds, 10);
      const ping = [...(roleId ? [`<@&${roleId}>`] : []), ...users.map((u) => `<@${u}>`)].join(" ");
      const k = kindOf(params);
      return {
        title: TALK_CARD.title(k),
        body: [`${who} · ${TALK_KIND[k]}`, quoted(params.summary, 600), ping].filter(Boolean).join("\n"),
        note: TALK_CARD.note,
        // Only the mentors: the student is named on a staff card, never pinged there.
        mentionUserIds: users,
        mentionRoleIds: roleId ? [roleId] : [],
      };
    }
    case "talk_answered": {
      // Never without a room in practice (the database records it with the answer); a missing one still says a mentor is waiting.
      const room = typeof params.room_channel_id === "string" && ROOM_ID.test(params.room_channel_id) ? params.room_channel_id : null;
      const team = snowflakes(params.team_user_ids, MAX_TEAM_PINGS).filter((id) => id !== student);
      const pinged = [...(student ? [student] : []), ...team];
      const staff = peerUserId && SNOWFLAKE.test(peerUserId) ? peerUserId : null;
      return {
        title: TALK_ANSWERED.title,
        body: [
          `${pinged.map((id) => `<@${id}>`).join(" ")} ${TALK_ANSWERED.waiting(staff, room)}`.trim(),
          team.length ? TALK_ANSWERED.team : TALK_ANSWERED.bringTeam,
        ].join("\n"),
        note: TALK_ANSWERED.note,
        // The mentor is shown, never pinged: they are on their way already.
        mentionUserIds: pinged,
      };
    }
    case "talk_missed":
      return {
        title: TALK_MISSED.title,
        body: `${who} ${TALK_MISSED.body}`,
        note: TALK_MISSED.note,
        mentionUserIds: student ? [student] : [],
      };
    default:
      return null;
  }
}

/** The staff card's one button: "ไปเลย" for this request. None without a talk id. */
export function talkGoRows(params: Record<string, unknown>): Row[] {
  const id = typeof params.talk_id === "string" && UUID.test(params.talk_id) ? params.talk_id : null;
  if (!id) return [];
  return [new ActionRowBuilder<ButtonBuilder>().addComponents(new ButtonBuilder().setCustomId(cid("tk_go", id)).setLabel(TALK_CARD.go).setStyle(ButtonStyle.Success))];
}

/** https://discord.com/channels/<guild>/<room>, or null when either id is not one. */
export function roomUrl(guildId: string | null | undefined, roomId: string | null | undefined): string | null {
  if (!guildId || !roomId || !ROOM_ID.test(guildId) || !ROOM_ID.test(roomId)) return null;
  return `https://discord.com/channels/${guildId}/${roomId}`;
}

/** A link button to the room, or nothing when there is no address. */
export function roomRows(guildId: string | null | undefined, roomId: string | null | undefined, label: string): Row[] {
  const url = roomUrl(guildId, roomId);
  return url ? [new ActionRowBuilder<ButtonBuilder>().addComponents(new ButtonBuilder().setURL(url).setLabel(label).setStyle(ButtonStyle.Link))] : [];
}

/** A channel post's rows for a talk kind: the "ไปเลย" button on the staff card, the room link on the help post. */
export function talkRows(kind: string, params: Record<string, unknown>, guildId: string | null): Row[] {
  if (kind === "talk_request") return talkGoRows(params);
  if (kind === "talk_answered") return roomRows(guildId, typeof params.room_channel_id === "string" ? params.room_channel_id : null, TALK_ANSWERED.join);
  return [];
}

/**
 * The help post's params plus the teammates to ping, read at send time
 * (shift_quest_talk_post: only while the team shows its name). A failed read
 * pings only the student; a request that is gone fails the post permanently.
 */
export async function talkAnsweredParams(api: QuestApi, params: Record<string, unknown>): Promise<Record<string, unknown>> {
  let read: { team_user_ids?: unknown } | null;
  try {
    read = await api.call<{ team_user_ids?: unknown } | null>("shift_quest_talk_post", params.talk_id ?? null);
  } catch {
    return { ...params, team_user_ids: [] };
  }
  if (!read) throw Object.assign(new Error("talk gone"), { permanent: true });
  return { ...params, team_user_ids: snowflakes(read.team_user_ids, MAX_TEAM_PINGS) };
}

/**
 * A voice channel as the room pick reads it: its id, name, kind, category, how
 * many sit in it now, and (for the campfire fallback) who may see and join it.
 */
export interface RoomLike extends ChannelLike, Permissioned {
  members?: { size: number };
}

/**
 * The work room a mentor goes to: among the rooms under "ทำงานด้วยกัน"
 * (workroomsPlan), the one with the fewest people in it now (the first on a
 * tie), so a team gets an empty room when there is one. Null when no work room
 * exists.
 *
 * TODO(island): when work rooms gain an owner per team (or a "free" flag),
 * prefer the team's own room here.
 */
export function pickWorkRoom(channels: Iterable<RoomLike>): string | null {
  const list = [...channels];
  const plan = workroomsPlan(list);
  let best: { id: string; people: number } | null = null;
  for (const room of plan.rooms) {
    if (!room.id) continue;
    const channel = list.find((c) => c.id === room.id && c.type === ChannelType.GuildVoice);
    const people = channel?.members?.size ?? 0;
    if (!best || people < best.people) best = { id: room.id, people };
  }
  return best?.id ?? null;
}

/** The campfire's voice channel as the fallback reads it: its id (campfire.ts status), the student roles and @everyone's id (the guild's). */
export interface CampfireRoom {
  id: string | null;
  studentRoleIds: string[];
  everyoneId: string;
}

/** Where "ไปเลย" sends the mentor and the team, and whether it is the campfire (no work room yet). */
export interface TalkRoom {
  id: string;
  campfire: boolean;
}

/**
 * The room for a talk: the emptiest work room (pickWorkRoom), else, while no
 * work room exists, the campfire's voice channel, but only when it is a voice
 * channel the bot can see that students can see and join (a public group
 * space, never a locked room). Null when neither is there.
 */
export function pickTalkRoom(channels: Iterable<RoomLike>, campfire: CampfireRoom | null): TalkRoom | null {
  const list = [...channels];
  const work = pickWorkRoom(list);
  if (work) return { id: work, campfire: false };
  const id = campfire?.id;
  if (!campfire || !id || !ROOM_ID.test(id)) return null;
  const channel = list.find((c) => c.id === id);
  if (!channel || (channel.type !== ChannelType.GuildVoice && channel.type !== ChannelType.GuildStageVoice)) return null;
  return openToStudents(channel, campfire.studentRoleIds, campfire.everyoneId) ? { id, campfire: true } : null;
}

/** shift_quest_talk_answer's answer, checked. */
export interface TalkAnswer {
  first: boolean;
  roomId: string;
  answeredBy: string | null;
}

export function talkAnswerFrom(raw: unknown): TalkAnswer | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.first !== "boolean" || typeof r.room_channel_id !== "string" || !ROOM_ID.test(r.room_channel_id)) return null;
  const by = typeof r.answered_by_user_id === "string" && SNOWFLAKE.test(r.answered_by_user_id) ? r.answered_by_user_id : null;
  return { first: r.first, roomId: r.room_channel_id, answeredBy: by };
}

/**
 * The staff card's components with its "ไปเลย" button (by custom id) turned
 * into a disabled "<name> ไปแล้ว", everything else as it was. Works on the
 * message's raw component JSON (Components V2 nests rows in a container).
 */
export function markGone(components: unknown[], customId: string, label: string): unknown[] {
  const walk = (node: unknown): unknown => {
    if (Array.isArray(node)) return node.map(walk);
    if (!node || typeof node !== "object") return node;
    const o = node as Record<string, unknown>;
    if (o.custom_id === customId) return { ...o, label, disabled: true, style: ButtonStyle.Secondary };
    const out: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(o)) out[key] = key === "components" || key === "accessory" ? walk(value) : value;
    return out;
  };
  return components.map(walk);
}

function failureCode(error: unknown): string {
  if (error instanceof QuestDbError) return `SQLSTATE ${error.sqlstate}`;
  if (error instanceof QuestError) return `sq:${error.code}`;
  return "unknown";
}

/**
 * The delivery loop's minute step: marks requests nobody answered within 15
 * minutes (shift_quest_talk_sweep queues the help channel's note). Never
 * throws; a database without the migration (42883) is quiet; any other
 * failure is logged when its reason changes, not every minute.
 */
export function talkStep(api: QuestApi, log: (line: string) => void = console.error): () => Promise<void> {
  let problem: string | null = null;
  return async () => {
    try {
      await api.call<number>("shift_quest_talk_sweep");
      problem = null;
    } catch (error) {
      if (error instanceof QuestDbError && error.sqlstate === "42883") return;
      const reason = failureCode(error);
      if (reason !== problem) log(`[shift-quests] talk sweep skipped this minute: ${reason}`);
      problem = reason;
    }
  };
}
