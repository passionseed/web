/**
 * /admin workrooms (admins only): a voice category for working together, and
 * P'Seed's pinned post on how time together counts (workroomsCopy.ts).
 *
 * Time together in any voice room of the server counts on the island
 * (../together.ts, 20261130150000): two or more people in one room, 15
 * minutes make an active day. These rooms only make a room easy to find.
 *
 * - preview (the default): what exists, what create would add, and the post
 *   exactly as it would look. Changes nothing.
 * - create: the category "ทำงานด้วยกัน" and its rooms, each only when no
 *   channel of that name and kind is there (rooms: inside the category).
 *   Run it again and nothing is added. Existing channels are never changed.
 * - post: the how-it-works card in the chosen text channel, pinned. When the
 *   bot's own pinned card (by its marker line) is already there, it is edited
 *   to the latest words instead of posting a second one.
 *
 * Never private, never 1:1: new rooms allow the student roles (and an
 * optional staff role) to see, join and speak, and never deny @everyone, so
 * whoever sees the server sees the rooms. No user limit.
 */
import {
  ChannelType,
  MessageFlags,
  OverwriteType,
  PermissionFlagsBits,
  type ChatInputCommandInteraction,
  type Guild,
  type Message,
} from "discord.js";

import { openToStudents } from "../campfire";
import { requireStaff, type Ctx } from "../context";
import { hostView } from "../island/host";
import { GateError, renderView, show, type View } from "../ui";
import { WORKROOMS, WORKROOMS_ADMIN as A, WORKROOMS_POST } from "../workroomsCopy";
import type { HandlerSet } from "./types";

/** What a room lets the student roles do: see it, join, talk, share a screen, and use its chat. */
export const ROOM_ALLOW = [
  PermissionFlagsBits.ViewChannel,
  PermissionFlagsBits.Connect,
  PermissionFlagsBits.Speak,
  PermissionFlagsBits.Stream,
  PermissionFlagsBits.UseVAD,
  PermissionFlagsBits.SendMessages,
  PermissionFlagsBits.ReadMessageHistory,
];

/** What the bot needs, server-wide, to create the rooms with those overwrites. */
const BOT_NEEDS = [PermissionFlagsBits.ManageChannels, PermissionFlagsBits.ViewChannel, PermissionFlagsBits.Connect, PermissionFlagsBits.Speak];

/** What the bot needs in the post's channel. */
const POST_NEEDS = [
  PermissionFlagsBits.ViewChannel,
  PermissionFlagsBits.SendMessages,
  PermissionFlagsBits.AttachFiles,
  PermissionFlagsBits.ReadMessageHistory,
];

/** The few fields of a guild channel the plan reads. */
export interface ChannelLike {
  id: string;
  name: string;
  type: ChannelType;
  parentId?: string | null;
}

export interface WorkroomsPlan {
  category: { name: string; id: string | null };
  rooms: { name: string; id: string | null }[];
}

/** What exists and what create would add, by name. Pure, for the tests. */
export function workroomsPlan(channels: Iterable<ChannelLike>): WorkroomsPlan {
  const list = [...channels];
  const category = list.find((c) => c.type === ChannelType.GuildCategory && c.name === WORKROOMS.category) ?? null;
  const rooms = WORKROOMS.rooms.map((name) => {
    const room = category
      ? list.find((c) => c.type === ChannelType.GuildVoice && c.parentId === category.id && c.name === name)
      : undefined;
    return { name, id: room?.id ?? null };
  });
  return { category: { name: WORKROOMS.category, id: category?.id ?? null }, rooms };
}

/** One allow overwrite per role (student roles, then the staff role), no denies. */
export function roomOverwrites(roleIds: readonly string[]): { id: string; type: OverwriteType; allow: bigint[] }[] {
  return [...new Set(roleIds)].map((id) => ({ id, type: OverwriteType.Role, allow: ROOM_ALLOW }));
}

/** P'Seed's pinned card: the lines, the fine print and the marker it is found by. */
export function workroomsPostView(): View {
  return hostView(
    {
      tone: "island",
      title: WORKROOMS_POST.title,
      blocks: [
        { kind: "text", text: WORKROOMS_POST.lines.join("\n") },
        { kind: "subtext", text: [WORKROOMS_POST.fine, WORKROOMS_POST.marker].join("\n") },
      ],
    },
    "happy"
  );
}

/** The preview or the result: one line per channel. */
export function planView(plan: WorkroomsPlan, o: { title: string; created?: Set<string>; studentRoles: number; warnings?: string[] }): View {
  const line = (name: string, id: string | null) =>
    o.created?.has(name) ? A.created(name) : id ? A.exists(name) : A.willCreate(name);
  return {
    tone: "staff",
    title: o.title,
    blocks: [
      { kind: "text", text: line(plan.category.name, plan.category.id) },
      { kind: "text", text: [`**${A.roomsUnder}**`, ...plan.rooms.map((r) => line(r.name, r.id))].join("\n") },
      { kind: "text", text: A.who(o.studentRoles) },
      ...(o.warnings?.length ? [{ kind: "text" as const, text: o.warnings.join("\n") }] : []),
      ...(o.created ? [] : [{ kind: "subtext" as const, text: A.previewFine }]),
    ],
  };
}

function botHas(guild: Guild, needs: bigint[]): boolean {
  return guild.members.me?.permissions.has(needs) ?? false;
}

/** Existing channels students cannot see and join, by name (only for channels that exist). */
function closedWarnings(guild: Guild, plan: WorkroomsPlan, studentRoleIds: string[]): string[] {
  const ids = [plan.category, ...plan.rooms].filter((c) => c.id);
  return ids
    .filter((c) => !openToStudents(guild.channels.cache.get(c.id!) as never, studentRoleIds, guild.id))
    .map((c) => A.closedWarn(c.name));
}

async function create(i: ChatInputCommandInteraction, ctx: Ctx, guild: Guild, roleIds: string[]): Promise<void> {
  if (!botHas(guild, BOT_NEEDS)) throw new GateError(A.botPerms);
  await i.deferReply({ flags: MessageFlags.Ephemeral });
  const overwrites = roomOverwrites(roleIds);
  const reason = "SHIFT High Island: rooms for working together";
  const created = new Set<string>();
  let plan = workroomsPlan(guild.channels.cache.values() as Iterable<ChannelLike>);
  let warnings: string[] = [];
  try {
    let categoryId = plan.category.id;
    if (!categoryId) {
      const category = await guild.channels.create({ name: WORKROOMS.category, type: ChannelType.GuildCategory, permissionOverwrites: overwrites, reason });
      categoryId = category.id;
      created.add(WORKROOMS.category);
    }
    for (const room of plan.rooms) {
      if (room.id) continue;
      await guild.channels.create({ name: room.name, type: ChannelType.GuildVoice, parent: categoryId, permissionOverwrites: overwrites, reason });
      created.add(room.name);
    }
  } catch (error) {
    const e = error as { code?: unknown; name?: string };
    console.error(`[shift-quests] workrooms create stopped: ${e?.code ?? e?.name ?? "unknown"}`);
    warnings = [A.failed];
  }
  plan = workroomsPlan(guild.channels.cache.values() as Iterable<ChannelLike>);
  warnings.push(...closedWarnings(guild, plan, ctx.session.settings.student_role_ids));
  await show(i, planView(plan, { title: A.createdTitle, created, studentRoles: ctx.session.settings.student_role_ids.length, warnings }));
}

/** The bot's own pinned card in the channel, by its marker line, or null. */
async function ownPinned(channel: { messages: { fetchPinned(): Promise<{ values(): Iterable<Message> }> } }, botId: string): Promise<Message | null> {
  const pinned = await channel.messages.fetchPinned();
  for (const m of pinned.values()) {
    if (m.author?.id === botId && JSON.stringify(m.components ?? []).includes(WORKROOMS_POST.marker)) return m;
  }
  return null;
}

async function post(i: ChatInputCommandInteraction, guild: Guild): Promise<void> {
  const picked = i.options.getChannel("channel");
  if (!picked) throw new GateError(A.needChannel);
  if (picked.type !== ChannelType.GuildText) throw new GateError(A.notText);
  const channel = guild.channels.cache.get(picked.id);
  const me = guild.members.me;
  if (!channel || channel.type !== ChannelType.GuildText || !me || !channel.permissionsFor(me)?.has(POST_NEEDS)) {
    throw new GateError(A.postBotPerms);
  }
  await i.deferReply({ flags: MessageFlags.Ephemeral });
  const payload = renderView(workroomsPostView(), { ephemeral: false, action: "workrooms_post" });
  try {
    const own = await ownPinned(channel, i.client.user.id);
    if (own) {
      await own.edit({ components: payload.components, files: payload.files, attachments: [], flags: payload.flags, allowedMentions: { parse: [] } });
      await show(i, { tone: "success", title: A.postedTitle, blocks: [{ kind: "text", text: A.edited(channel.id) }] });
      return;
    }
    const sent = await channel.send(payload);
    let pinned = true;
    await sent.pin("SHIFT High Island: how time together counts").catch(() => (pinned = false));
    await show(i, { tone: "success", title: A.postedTitle, blocks: [{ kind: "text", text: A.posted(channel.id, pinned) }] });
  } catch (error) {
    const e = error as { code?: unknown; name?: string };
    console.error(`[shift-quests] workrooms post stopped: ${e?.code ?? e?.name ?? "unknown"}`);
    throw new GateError(A.failed);
  }
}

export const workrooms: HandlerSet = {
  commands: {
    async "admin workrooms"(i, ctx) {
      requireStaff(ctx, ["admin"]);
      const guild = i.guild;
      if (!guild) throw new GateError(A.noGuild);
      const action = i.options.getString("action") ?? "preview";
      const staffRole = i.options.getRole("staff_role");
      const roleIds = [...ctx.session.settings.student_role_ids, ...(staffRole ? [staffRole.id] : [])];
      if (action === "create") return create(i, ctx, guild, roleIds);
      if (action === "post") return post(i, guild);
      // Preview: the plan, then the post as it would look. Nothing changes.
      const plan = workroomsPlan(guild.channels.cache.values() as Iterable<ChannelLike>);
      const warnings = closedWarnings(guild, plan, ctx.session.settings.student_role_ids);
      await show(i, planView(plan, { title: A.previewTitle, studentRoles: ctx.session.settings.student_role_ids.length, warnings }));
      await show(i, workroomsPostView());
    },
  },
};
