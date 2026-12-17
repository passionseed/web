/**
 * @jest-environment node
 */
import { describe, expect, jest, test, beforeEach, afterEach } from "@jest/globals";
import { ChannelType, MessageFlags, OverwriteType, PermissionFlagsBits, Routes, type Client } from "discord.js";

import type { ElementalApi } from "../api";
import { CATEGORY_LIMIT, MEMBER_ALLOW } from "../channels";
import type { ElementalRuntime } from "../context";
import { TICKET } from "../copy/ticket";
import { TICKET_CATEGORY_NAME, feature, ticketName, type ApiChannel } from "../features/ticket";
import { createRuntime, handleElementalInteraction } from "../index";
import { FEATURES, buildRegistry } from "../registry";

// Fixture ids only: no real guild, channel, role or person.
const GUILD = "100000000000000001";
const NO_HOST_GUILD = "100000000000000002";
const CATEGORY = "400000000000000050";
const TEAM_ROOM = "400000000000000077";
const STUDENT = "200000000000000001";
const OTHER_STUDENT = "200000000000000002";
const HELPER_PERSON = "200000000000000090";

const ROLE = {
  host: "300000000000000001",
  helper: "300000000000000002",
  mentor: "300000000000000003",
  judge: "300000000000000004",
  safety: "300000000000000005",
  paid: "300000000000000006",
} as const;

function rawSettings(guildId: string): Record<string, unknown> | null {
  if (guildId === GUILD) return { guild_id: guildId, edition: "elemental-2026", edition_kind: "event", roles: ROLE };
  if (guildId === NO_HOST_GUILD) {
    const { host: _host, ...roles } = ROLE;
    return { guild_id: guildId, edition: "elemental-dryrun", edition_kind: "rehearsal", roles };
  }
  return null;
}

const api: ElementalApi = {
  call: (async (fn: string, ...args: unknown[]) => {
    if (fn === "elemental_bot_settings_get") return rawSettings(args[0] as string);
    throw new Error(`unexpected fn ${fn}`);
  }) as ElementalApi["call"],
  rows: (async () => []) as ElementalApi["rows"],
};

/** Fake Discord REST: the server's channels, created rooms, messages, overwrite removals and renames. */
function fakeDiscord(opts: { category?: boolean } = {}) {
  const channels: ApiChannel[] = [];
  if (opts.category !== false) channels.push({ id: CATEGORY, name: TICKET_CATEGORY_NAME, type: ChannelType.GuildCategory });
  channels.push({ id: TEAM_ROOM, name: "fire-114-team", type: ChannelType.GuildText, parent_id: "400000000000000060" });
  const posts: { channelId: string; body: Record<string, unknown> }[] = [];
  const created: Record<string, unknown>[] = [];
  let next = 500000000000000001n;
  const byId = (id: string) => channels.find((c) => c.id === id);

  const rest = {
    get: jest.fn(async (r: string) => {
      if (r === Routes.guildChannels(GUILD) || r === Routes.guildChannels(NO_HOST_GUILD)) return channels.map((c) => ({ ...c }));
      const m = /^\/channels\/(\d+)$/.exec(r);
      if (m && byId(m[1])) return { ...byId(m[1]) };
      throw new Error(`unexpected route ${r}`);
    }),
    post: jest.fn(async (r: string, o: { body: Record<string, unknown> }) => {
      if (r === Routes.guildChannels(GUILD)) {
        const channel = { ...(o.body as Omit<ApiChannel, "id">), id: String(next++) } as ApiChannel;
        channels.push(channel);
        created.push(o.body);
        return channel;
      }
      const m = /^\/channels\/(\d+)\/messages$/.exec(r);
      if (!m) throw new Error(`unexpected route ${r}`);
      posts.push({ channelId: m[1], body: o.body });
      return { id: "700000000000000001" };
    }),
    delete: jest.fn(async (r: string) => {
      const m = /^\/channels\/(\d+)\/permissions\/(\d+)$/.exec(r);
      if (!m) throw new Error(`unexpected route ${r}`);
      const c = byId(m[1])!;
      c.permission_overwrites = (c.permission_overwrites ?? []).filter((o) => o.id !== m[2]);
    }),
    patch: jest.fn(async (r: string, o: { body: { name: string } }) => {
      const m = /^\/channels\/(\d+)$/.exec(r);
      if (!m) throw new Error(`unexpected route ${r}`);
      byId(m[1])!.name = o.body.name;
    }),
  };
  return { rest, channels, posts, created };
}

const ENV = { guildIds: [GUILD, NO_HOST_GUILD], databaseUrl: "postgresql://stub@127.0.0.1:5432/postgres", cardUrl: null, cardSecret: null };
const REG = buildRegistry([feature]);

function setup(opts: { category?: boolean } = {}) {
  const discord = fakeDiscord(opts);
  const rt: ElementalRuntime = createRuntime({ client: { rest: discord.rest } as unknown as Client, api, env: ENV });
  return { discord, rt };
}

/** A button press; the answer is what the person privately sees. */
async function press(
  ctx: ReturnType<typeof setup>,
  customId: string,
  o: { user?: string; roles?: string[]; channelId?: string; guildId?: string; admin?: boolean } = {}
) {
  const sent: { content?: string }[] = [];
  const i: Record<string, unknown> = {
    guildId: o.guildId ?? GUILD,
    channelId: o.channelId ?? "400000000000000001",
    user: { id: o.user ?? STUDENT, username: "Student.One" },
    member: { roles: o.roles ?? [] },
    memberPermissions: { has: (p: bigint) => Boolean(o.admin) && p === PermissionFlagsBits.Administrator },
    customId,
    deferred: false,
    replied: false,
    inGuild: () => true,
    isAutocomplete: () => false,
    isChatInputCommand: () => false,
    isMessageComponent: () => true,
    isButton: () => true,
    isModalSubmit: () => false,
    isFromMessage: () => true,
    deferReply: jest.fn(async () => {
      i.deferred = true;
    }),
    editReply: jest.fn(async (p: { content?: string }) => {
      i.replied = true;
      sent.push(p);
    }),
    reply: jest.fn(async (p: { content?: string }) => {
      i.replied = true;
      sent.push(p);
    }),
    followUp: jest.fn(async (p: { content?: string }) => {
      sent.push(p);
    }),
    deleteReply: jest.fn(async () => undefined),
  };
  await handleElementalInteraction(ctx.rt, i as never, REG);
  expect(i.deferReply).toHaveBeenCalledWith({ flags: MessageFlags.Ephemeral });
  return sent.map((s) => s.content);
}

const rooms = (ctx: ReturnType<typeof setup>) => ctx.discord.channels.filter((c) => c.type === ChannelType.GuildText && c.name !== "fire-114-team");

let errorSpy: ReturnType<typeof jest.spyOn>;
let warnSpy: ReturnType<typeof jest.spyOn>;
beforeEach(() => {
  errorSpy = jest.spyOn(console, "error").mockImplementation(() => undefined);
  warnSpy = jest.spyOn(console, "warn").mockImplementation(() => undefined);
});
afterEach(() => {
  errorSpy.mockRestore();
  warnSpy.mockRestore();
});

describe("contact staff (el|ticket)", () => {
  test("the full feature list still builds with the ticket actions", () => {
    const reg = buildRegistry(FEATURES);
    expect(reg.actions.has("ticket")).toBe(true);
    expect(reg.actions.has("ticketclose")).toBe(true);
  });

  test("ticketName keeps only safe characters", () => {
    expect(ticketName("Student.One", STUDENT)).toBe("ticket-student-one");
    expect(ticketName("ไทย", "200000000000004321")).toBe("ticket-4321");
  });

  test("opens a room the person and the staff roles see, never Mentor or Judge, and pings only the person and Host", async () => {
    const ctx = setup();
    const answer = await press(ctx, "el|ticket");
    const [room] = rooms(ctx);
    expect(answer).toEqual([TICKET.opened(room.id)]);
    expect(room).toMatchObject({ name: "ticket-student-one", parent_id: CATEGORY, topic: TICKET.topic });

    const ow = room.permission_overwrites ?? [];
    const allowedIds = ow.filter((o) => (BigInt(o.allow) & PermissionFlagsBits.ViewChannel) !== 0n).map((o) => o.id);
    expect(allowedIds.sort()).toEqual([STUDENT, ROLE.host, ROLE.helper, ROLE.safety].sort());
    expect(ow).toContainEqual({ id: GUILD, type: OverwriteType.Role, allow: "0", deny: String(PermissionFlagsBits.ViewChannel) });
    expect(ow).toContainEqual({ id: STUDENT, type: OverwriteType.Member, allow: String(MEMBER_ALLOW), deny: "0" });

    expect(ctx.discord.posts).toEqual([
      {
        channelId: room.id,
        body: expect.objectContaining({
          content: TICKET.welcome(STUDENT, ROLE.host),
          allowed_mentions: { users: [STUDENT], roles: [ROLE.host] },
        }),
      },
    ]);
    expect(JSON.stringify(ctx.discord.posts[0].body.components)).toContain("el|ticketclose");
  });

  test("a second press links the same room and makes nothing new", async () => {
    const ctx = setup();
    await press(ctx, "el|ticket");
    const [room] = rooms(ctx);
    expect(await press(ctx, "el|ticket")).toEqual([TICKET.existing(room.id)]);
    expect(rooms(ctx)).toHaveLength(1);
  });

  test("two people get two rooms", async () => {
    const ctx = setup();
    await press(ctx, "el|ticket");
    await press(ctx, "el|ticket", { user: OTHER_STUDENT });
    expect(rooms(ctx)).toHaveLength(2);
  });

  test("no TICKETS category: makes one, staff-only, then the room in it", async () => {
    const ctx = setup({ category: false });
    await press(ctx, "el|ticket");
    const category = ctx.discord.channels.find((c) => c.type === ChannelType.GuildCategory);
    expect(category).toMatchObject({ name: TICKET_CATEGORY_NAME });
    expect(category?.permission_overwrites?.map((o) => o.id)).not.toContain(STUDENT);
    expect(rooms(ctx)[0].parent_id).toBe(category?.id);
  });

  test("a full category: the room goes in a new one", async () => {
    const ctx = setup();
    for (let n = 0; n < CATEGORY_LIMIT; n++) {
      ctx.discord.channels.push({ id: String(600000000000000000n + BigInt(n)), name: `closed-x${n}`, type: ChannelType.GuildText, parent_id: CATEGORY });
    }
    await press(ctx, "el|ticket");
    const room = ctx.discord.channels.find((c) => c.name === "ticket-student-one");
    expect(room?.parent_id).not.toBe(CATEGORY);
    expect(ctx.discord.channels.find((c) => c.id === room?.parent_id)?.name).toBe(TICKET_CATEGORY_NAME);
  });

  test("no Host role set: no room, a pointer to #ถามทีมงาน", async () => {
    const ctx = setup();
    expect(await press(ctx, "el|ticket", { guildId: NO_HOST_GUILD })).toEqual([TICKET.unavailable]);
    expect(ctx.discord.created).toEqual([]);
  });
});

describe("closing a ticket (el|ticketclose)", () => {
  async function opened() {
    const ctx = setup();
    await press(ctx, "el|ticket");
    return { ctx, room: rooms(ctx)[0] };
  }

  test("the person closes it: their access goes, the room is renamed, staff keep it; a new press opens a new room", async () => {
    const { ctx, room } = await opened();
    expect(await press(ctx, "el|ticketclose", { channelId: room.id })).toEqual([TICKET.closed]);
    expect(room.permission_overwrites?.map((o) => o.id)).not.toContain(STUDENT);
    expect(room.name).toBe("closed-student-one");
    expect(ctx.discord.posts.at(-1)).toEqual({ channelId: room.id, body: { content: TICKET.closedNote(STUDENT), allowed_mentions: { parse: [] } } });

    await press(ctx, "el|ticket");
    expect(rooms(ctx).map((c) => c.name)).toEqual(["closed-student-one", "ticket-student-one"]);
  });

  test("another student cannot close it", async () => {
    const { ctx, room } = await opened();
    expect(await press(ctx, "el|ticketclose", { channelId: room.id, user: OTHER_STUDENT })).toEqual([TICKET.closeNotAllowed]);
    expect(room.permission_overwrites?.map((o) => o.id)).toContain(STUDENT);
  });

  test("Helper and a server admin can close it", async () => {
    const a = await opened();
    expect(await press(a.ctx, "el|ticketclose", { channelId: a.room.id, user: HELPER_PERSON, roles: [ROLE.helper] })).toEqual([TICKET.closed]);
    const b = await opened();
    expect(await press(b.ctx, "el|ticketclose", { channelId: b.room.id, user: HELPER_PERSON, admin: true })).toEqual([TICKET.closed]);
  });

  test("a Mentor without admin cannot close it", async () => {
    const { ctx, room } = await opened();
    expect(await press(ctx, "el|ticketclose", { channelId: room.id, user: HELPER_PERSON, roles: [ROLE.mentor] })).toEqual([TICKET.closeNotAllowed]);
  });

  test("outside a ticket room the button does nothing", async () => {
    const ctx = setup();
    expect(await press(ctx, "el|ticketclose", { channelId: TEAM_ROOM, roles: [ROLE.host] })).toEqual([TICKET.notTicket]);
  });
});
