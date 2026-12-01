/**
 * "คุยกับพี่" in Discord (../talk.ts, 20261201220000_shift_quest_talk):
 *
 * - tk_go: a mentor (app role reviewer or admin) taps "ไปเลย" on the staff
 *   card. The bot picks a work room (or, while none exists, the campfire's
 *   voice channel, a public group space; Island lead's call, 2026-12-01), the
 *   database records who went, when and where (the first tap wins), and the
 *   help channel hears about it through the outbox. The card's button turns
 *   into "<name> ไปแล้ว" so the other mentors see it is taken; the mentor
 *   gets a private link to the room.
 * - /admin talk: the switch, the hours, the last 7 days and who answered the
 *   newest requests and when.
 */
import { MessageFlags, type ChatInputCommandInteraction, type Guild } from "discord.js";

import { QuestDbError } from "../api";
import { requireStaff, type Ctx } from "../context";
import { bkkDate, safe } from "../copy";
import { isUuid } from "../ids";
import { markGone, pickTalkRoom, roomRows, talkAnswerFrom, type RoomLike } from "../talk";
import { TALK_ADMIN as A, TALK_CARD, TALK_GO, TALK_KIND } from "../talkCopy";
import { GateError, show, type View } from "../ui";
import { workroomsPlan, type ChannelLike } from "./workrooms";
import type { HandlerSet } from "./types";

const MENTORS = ["reviewer", "admin"];

/** The voice channels the room pick reads (with who sits in each now, from the voice cache). */
function rooms(guild: Guild): RoomLike[] {
  return [...guild.channels.cache.values()].map((c) => ({
    id: c.id,
    name: c.name,
    type: c.type,
    parentId: "parentId" in c ? c.parentId : null,
    members: "members" in c && c.members && typeof (c.members as { size?: unknown }).size === "number" ? (c.members as { size: number }) : undefined,
    // Who may see and join it: the campfire fallback goes only to a channel students can open.
    permissionsFor: "permissionsFor" in c && typeof c.permissionsFor === "function" ? (role: string) => c.permissionsFor(role) : undefined,
  }));
}

/**
 * What the mentor sees privately after a tap: where to go, and who went first
 * when it was not them. `campfire`: the room is the campfire's channel because
 * no work room exists yet (said only to the mentor who went).
 */
export function goView(guildId: string, answer: { first: boolean; roomId: string; answeredBy: string | null }, campfire = false): View {
  const text = answer.first ? TALK_GO.first(answer.roomId) : TALK_GO.taken(answer.answeredBy, answer.roomId);
  return {
    tone: "staff",
    title: answer.first ? TALK_GO.title : TALK_GO.takenTitle,
    blocks: [{ kind: "text", text: answer.first && campfire ? `${text}\n${TALK_GO.campfire}` : text }],
    rows: roomRows(guildId, answer.roomId, TALK_GO.join),
  };
}

/** shift_quest_admin_talk's answer. */
export interface TalkAdmin {
  enabled: boolean;
  from: string;
  to: string;
  open: boolean;
  week: { asked: number; answered: number; answered_late: number; missed: number; waiting: number; median_minutes: number | string | null };
  recent: {
    asked_at: number;
    kind: string;
    status: string;
    minutes: number | string | null;
    student_user_id: string | null;
    answered_by_user_id: string | null;
  }[];
}

const num = (v: unknown): number => (Number.isFinite(Number(v)) ? Number(v) : 0);
const minutesOf = (v: unknown): number | null => (v == null || !Number.isFinite(Number(v)) ? null : Math.round(Number(v) * 10) / 10);

function bkkTime(unix: number): string {
  return new Date(unix * 1000).toLocaleTimeString("th-TH", { timeZone: "Asia/Bangkok", hour: "2-digit", minute: "2-digit", hour12: false });
}

/** One line of the log: when, what, who asked, who went and how fast. */
export function recentLine(r: TalkAdmin["recent"][number]): string {
  const when = `${bkkDate(new Date(r.asked_at * 1000).toISOString())} ${bkkTime(r.asked_at)}`;
  const student = r.student_user_id ? `<@${r.student_user_id}>` : "-";
  const status = r.status === "answered" ? `${A.status.answered} ${A.answeredBy(r.answered_by_user_id, minutesOf(r.minutes))}` : (A.status[r.status] ?? safe(r.status, 20));
  return `${when} · ${TALK_KIND[r.kind] ?? safe(r.kind, 20)} · ${student} · ${status}`;
}

/** The /admin talk card: the switch and hours, the week, what still needs setting up, the newest requests. */
export function talkAdminView(t: TalkAdmin, warnings: string[] = []): View {
  const week = t.week;
  return {
    tone: "staff",
    title: A.title,
    blocks: [
      { kind: "text", text: t.enabled ? A.on(t.from, t.to, t.open) : A.off(t.from, t.to) },
      {
        kind: "text",
        text: [A.week(num(week.asked), num(week.answered), num(week.answered_late), num(week.missed), num(week.waiting)), A.median(minutesOf(week.median_minutes))].join("\n"),
      },
      ...(warnings.length ? [{ kind: "text" as const, text: warnings.join("\n") }] : []),
      { kind: "divider" },
      { kind: "text", text: [`**${A.recentHead}**`, ...(t.recent.length ? t.recent.map(recentLine) : [A.recentNone])].join("\n") },
      { kind: "subtext", text: A.fine },
    ],
  };
}

/** What still keeps the talk from working end to end, from the status and the guild's channels. */
export function talkWarnings(settings: Record<string, unknown>, channels: Iterable<ChannelLike>): string[] {
  const out: string[] = [];
  if (typeof settings.staff_channel_id !== "string") out.push(A.warnStaff);
  if (typeof settings.help_channel_id !== "string") out.push(A.warnHelp);
  if (settings.reviewer_role_set !== true) out.push(A.warnRole);
  if (!workroomsPlan(channels).rooms.some((r) => r.id)) {
    // No work room: ไปเลย falls back to the campfire's voice channel when one is set (handlers above).
    out.push(typeof settings.coworking_channel_id === "string" ? A.noteCampfire : A.warnRooms);
  }
  return out;
}

async function adminTalk(i: ChatInputCommandInteraction, ctx: Ctx): Promise<void> {
  requireStaff(ctx, ["admin"]);
  const state = i.options.getString("state");
  const from = i.options.getString("from");
  const to = i.options.getString("to");
  let talk: TalkAdmin;
  try {
    if (state) await ctx.api.call("shift_quest_admin_set", ctx.userId, "talk", state);
    talk = await ctx.api.call<TalkAdmin>("shift_quest_admin_talk", ctx.userId, from, to);
  } catch (error) {
    if (error instanceof QuestDbError && error.sqlstate === "42883") throw new GateError(A.needsMigration);
    throw error;
  }
  const status = await ctx.api.call<{ settings: Record<string, unknown> }>("shift_quest_admin_status", ctx.userId);
  const warnings = talkWarnings(status.settings, i.guild ? rooms(i.guild) : []);
  await show(i, talkAdminView(talk, warnings));
}

export const talk: HandlerSet = {
  commands: {
    "admin talk": adminTalk,
  },
  actions: {
    /** "ไปเลย" on the staff card: the first mentor goes; the card says so; the mentor gets the room's link. */
    async tk_go(i, ctx, [talkId]) {
      requireStaff(ctx, MENTORS);
      if (!i.isButton() || !isUuid(talkId)) return;
      const guild = i.guild;
      if (!guild) throw new GateError(TALK_GO.noGuild);
      // A work room, else the campfire's voice channel while no work room exists (open to students only).
      const campfire = ctx.campfire?.().channel ?? null;
      const room = pickTalkRoom(rooms(guild), { id: campfire, studentRoleIds: ctx.session.settings.student_role_ids, everyoneId: guild.id });
      if (!room) throw new GateError(TALK_GO.noRoom);
      const answer = talkAnswerFrom(await ctx.api.call<unknown>("shift_quest_talk_answer", ctx.userId, talkId, room.id));
      if (!answer) throw new Error("talk answer malformed");
      if (answer.first) {
        // The card stays public: only its button changes, and nobody is pinged again.
        const components = markGone(i.message.components.map((c) => c.toJSON()), i.customId, TALK_CARD.gone(ctx.name.trim().slice(0, 40) || "พี่"));
        await i.update({ components: components as never, flags: MessageFlags.IsComponentsV2, allowedMentions: { parse: [] } });
      }
      // A later tap is told the room the first mentor went to; "the campfire" is said only when that is this tap's pick.
      await show(i, goView(guild.id, answer, room.campfire && answer.roomId === room.id));
    },
  },
};
