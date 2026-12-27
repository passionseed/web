import { ButtonStyle, ChannelType, ComponentType, OverwriteType, PermissionFlagsBits, Routes } from "discord.js";

import { BOT_ALLOW, CATEGORY_LIMIT, EVERYONE_DENY, MEMBER_ALLOW } from "../channels";
import { notify, type ComponentOrModal, type ElCtx, type ElementalFeature } from "../context";
import { TICKET } from "../copy/ticket";
import { cid } from "../ids";
import { allowed, roleId, type StaffRole } from "../roles";

/**
 * "Contact staff" tickets (Big, 2026-12-05). A button under the #start-here
 * welcome that anyone in the server can press, linked or not.
 *
 * - el|ticket: the person's open ticket room if they have one, otherwise a
 *   new text channel in the 🎫 TICKETS category (a new category when every
 *   one is full or there is none). The private answer links it.
 * - el|ticketclose: under the room's first message. The person who opened it,
 *   Host, Helper, Safety or a server admin closes it: the person's access is
 *   removed and the room renamed closed-..., so staff keep the record.
 *
 * Safeguarding: a ticket room is never 1:1. It is seen by the person and the
 * Host, Helper and Safety roles (always as roles, never one adult) plus the
 * server's admins, and it needs the Host role set, or no room is made. Never
 * a DM. Logs carry codes only.
 */

export const TICKET_ACTION = "ticket";
export const TICKET_CLOSE_ACTION = "ticketclose";
export const TICKET_CATEGORY_NAME = "🎫 TICKETS";
export const TICKET_PREFIX = "ticket-";
export const CLOSED_PREFIX = "closed-";
/** Who sees every ticket room, as roles; Host always, and the server's admins see every channel anyway. */
export const TICKET_STAFF: readonly StaffRole[] = ["host", "helper", "safety"];

const AUDIT_REASON = "Elemental ticket";

export interface ApiOverwrite {
  id: string;
  type: number;
  allow: string;
  deny: string;
}

export interface ApiChannel {
  id: string;
  name: string;
  type: number;
  parent_id?: string | null;
  permission_overwrites?: ApiOverwrite[];
}

function rest(ctx: ElCtx) {
  return ctx.rt.client.rest;
}

function botUserId(ctx: ElCtx): string | null {
  return ctx.rt.client.user?.id ?? null;
}

/** "ticket-<username>": lowercase letters, digits, - and _ only; the id's last 4 digits when nothing is left. */
export function ticketName(username: string, userId: string): string {
  const slug = username
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
  return `${TICKET_PREFIX}${slug || userId.slice(-4)}`;
}

export function ticketCategoryIds(channels: readonly ApiChannel[]): string[] {
  return channels.filter((c) => c.type === ChannelType.GuildCategory && c.name === TICKET_CATEGORY_NAME).map((c) => c.id);
}

/** The person a ticket room belongs to: its one member overwrite that allows View (the bot's aside), or null. */
export function ticketOwner(channel: ApiChannel, bot: string | null): string | null {
  if (channel.type !== ChannelType.GuildText || !channel.name.startsWith(TICKET_PREFIX)) return null;
  const owner = (channel.permission_overwrites ?? []).find(
    (o) => o.type === OverwriteType.Member && o.id !== bot && (BigInt(o.allow) & PermissionFlagsBits.ViewChannel) !== 0n
  );
  return owner?.id ?? null;
}

/** The person's open ticket room in a TICKETS category, or null. */
export function openTicketOf(channels: readonly ApiChannel[], userId: string, bot: string | null): string | null {
  const categories = new Set(ticketCategoryIds(channels));
  const room = channels.find((c) => c.parent_id && categories.has(c.parent_id) && ticketOwner(c, bot) === userId);
  return room?.id ?? null;
}

/** The first TICKETS category with room for one more channel, or null. */
export function categoryWithRoom(channels: readonly ApiChannel[]): string | null {
  return ticketCategoryIds(channels).find((id) => channels.filter((c) => c.parent_id === id).length < CATEGORY_LIMIT) ?? null;
}

function overwrite(id: string, type: OverwriteType, allow: bigint, deny = 0n): ApiOverwrite {
  return { id, type, allow: String(allow), deny: String(deny) };
}

/** Everyone denied; the bot and the ticket staff roles allowed. The person is added per room. */
export function staffOverwrites(guildId: string, settings: ElCtx["settings"], bot: string | null): ApiOverwrite[] {
  const list = [overwrite(guildId, OverwriteType.Role, 0n, EVERYONE_DENY)];
  if (bot) list.push(overwrite(bot, OverwriteType.Member, BOT_ALLOW));
  for (const key of TICKET_STAFF) {
    const id = roleId(settings, key);
    if (id) list.push(overwrite(id, OverwriteType.Role, MEMBER_ALLOW));
  }
  return list;
}

export function ticketOverwrites(guildId: string, userId: string, settings: ElCtx["settings"], bot: string | null): ApiOverwrite[] {
  return [...staffOverwrites(guildId, settings, bot), overwrite(userId, OverwriteType.Member, MEMBER_ALLOW)];
}

function closeRow() {
  return [
    {
      type: ComponentType.ActionRow as const,
      components: [{ type: ComponentType.Button as const, style: ButtonStyle.Secondary as const, label: TICKET.closeButton, custom_id: cid(TICKET_CLOSE_ACTION) }],
    },
  ];
}

/** The button under the #start-here welcome (features/join.ts welcomeComponents). */
export function ticketButton() {
  return { type: ComponentType.Button as const, style: ButtonStyle.Secondary as const, label: TICKET.button, custom_id: cid(TICKET_ACTION) };
}

/**
 * Finds or makes the person's room. Runs on its own key of the channels
 * queue, so two presses never make two rooms; the queue retries the whole
 * task, which first looks for the room again.
 */
async function ensureTicket(ctx: ElCtx, username: string, hostRoleId: string): Promise<{ id: string; existed: boolean }> {
  const bot = botUserId(ctx);
  return ctx.rt.queues.channels.run(`ticket:${ctx.guildId}`, async () => {
    const channels = (await rest(ctx).get(Routes.guildChannels(ctx.guildId))) as ApiChannel[];
    const list = Array.isArray(channels) ? channels : [];
    const open = openTicketOf(list, ctx.userId, bot);
    if (open) return { id: open, existed: true };

    let parent = categoryWithRoom(list);
    if (!parent) {
      const category = (await rest(ctx).post(Routes.guildChannels(ctx.guildId), {
        body: { name: TICKET_CATEGORY_NAME, type: ChannelType.GuildCategory, permission_overwrites: staffOverwrites(ctx.guildId, ctx.settings, bot) },
        reason: AUDIT_REASON,
      })) as ApiChannel;
      parent = category.id;
    }

    const room = (await rest(ctx).post(Routes.guildChannels(ctx.guildId), {
      body: {
        name: ticketName(username, ctx.userId),
        type: ChannelType.GuildText,
        parent_id: parent,
        topic: TICKET.topic,
        permission_overwrites: ticketOverwrites(ctx.guildId, ctx.userId, ctx.settings, bot),
      },
      reason: AUDIT_REASON,
    })) as ApiChannel;

    // Best effort: the room stands without its first message, and a retry would only find it.
    await rest(ctx)
      .post(Routes.channelMessages(room.id), {
        body: {
          content: TICKET.welcome(ctx.userId, hostRoleId),
          allowed_mentions: { users: [ctx.userId], roles: [hostRoleId] },
          components: closeRow(),
        },
      })
      .catch((error: unknown) => console.warn(`[elemental] ticket welcome failed (${(error as { status?: unknown })?.status ?? "error"})`));
    return { id: room.id, existed: false };
  });
}

async function runTicket(i: ComponentOrModal, ctx: ElCtx): Promise<void> {
  const hostRoleId = roleId(ctx.settings, "host");
  if (!hostRoleId) {
    await notify(i, TICKET.unavailable);
    return;
  }
  const room = await ensureTicket(ctx, i.user.username, hostRoleId);
  await notify(i, room.existed ? TICKET.existing(room.id) : TICKET.opened(room.id));
}

async function runClose(i: ComponentOrModal, ctx: ElCtx): Promise<void> {
  const channelId = ctx.channelId;
  const channel = channelId ? ((await rest(ctx).get(Routes.channel(channelId))) as ApiChannel) : null;
  const owner = channel ? ticketOwner(channel, botUserId(ctx)) : null;
  const parent = owner && channel?.parent_id ? ((await rest(ctx).get(Routes.channel(channel.parent_id))) as ApiChannel) : null;
  if (!channel || !owner || parent?.name !== TICKET_CATEGORY_NAME) {
    await notify(i, TICKET.notTicket);
    return;
  }
  const admin = i.memberPermissions?.has(PermissionFlagsBits.Administrator) ?? false;
  if (ctx.userId !== owner && !admin && !allowed(ctx.memberRoleIds, ctx.settings, TICKET_STAFF)) {
    await notify(i, TICKET.closeNotAllowed);
    return;
  }

  await rest(ctx).delete(Routes.channelPermission(channel.id, owner), { reason: AUDIT_REASON });
  // Renames are rate limited per channel; the room is closed either way.
  await rest(ctx)
    .patch(Routes.channel(channel.id), { body: { name: `${CLOSED_PREFIX}${channel.name.slice(TICKET_PREFIX.length)}` }, reason: AUDIT_REASON })
    .catch(() => undefined);
  await rest(ctx)
    .post(Routes.channelMessages(channel.id), { body: { content: TICKET.closedNote(ctx.userId), allowed_mentions: { parse: [] } } })
    .catch(() => undefined);
  await notify(i, TICKET.closed);
}

export const feature: ElementalFeature = {
  name: "ticket",
  actions: {
    // Anyone in the server, linked or not: the answer is private and names only their own room.
    [TICKET_ACTION]: { ack: "ephemeral", run: runTicket },
    [TICKET_CLOSE_ACTION]: { ack: "ephemeral", run: runClose },
  },
};
