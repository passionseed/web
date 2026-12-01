/**
 * @jest-environment node
 *
 * P'Seed as the bot's face in the SHIFT server: the portrait and avatar
 * (island/host.ts), the server profile (identity.ts), the work rooms
 * (handlers/workrooms.ts) and the commands that changed with the island's
 * redesign (commands.ts).
 */
import { inflateSync } from "node:zlib";

import { ChannelType, OverwriteType, PermissionFlagsBits, Routes } from "discord.js";

import { HOST_GRID, HOST_GRIDS, HOST_PALETTE } from "@/lib/shift-island/seed-art";

import { HIDDEN_COMMANDS, questCommands } from "../commands";
import { DAILY_DM, T } from "../copy";
import { HOST_NICK, applyIdentity, hostBannerJpg, identityEnabled, identityPatch } from "../identity";
import { AVATAR_SIDE, COZY, HOST_PNG, avatarFit, hostAvatarPng, hostPortraitPng, hostView } from "../island/host";
import { roomOverwrites, workroomsPlan, workroomsPostView, type ChannelLike } from "../handlers/workrooms";
import { TONE_COLORS, renderView } from "../ui";
import { roundView, type RoundData } from "../updateRound";
import { WORKROOMS, WORKROOMS_POST } from "../workroomsCopy";
import { bodyText, cardsOf } from "../test-helpers/view";

/** A PNG's size and its RGB rows (truecolour, filter 0, as encodePng writes it). */
function decode(png: Buffer): { w: number; h: number; at: (x: number, y: number) => string } {
  const w = png.readUInt32BE(16);
  const h = png.readUInt32BE(20);
  const chunks: Buffer[] = [];
  for (let o = 8; o < png.length; ) {
    const len = png.readUInt32BE(o);
    if (png.toString("ascii", o + 4, o + 8) === "IDAT") chunks.push(png.subarray(o + 8, o + 8 + len));
    o += 12 + len;
  }
  const raw = inflateSync(Buffer.concat(chunks));
  return {
    w,
    h,
    at: (x, y) => {
      const i = y * (w * 3 + 1) + 1 + x * 3;
      return `#${[raw[i], raw[i + 1], raw[i + 2]].map((v) => v.toString(16).padStart(2, "0")).join("")}`;
    },
  };
}

describe("P'Seed's pictures", () => {
  it("draws the portrait from the website's grid, 4x on parchment with a walnut edge", () => {
    const png = decode(hostPortraitPng());
    expect([png.w, png.h]).toEqual([152, 152]);
    expect(png.at(0, 0)).toBe(COZY.outline);
    expect(png.at(2, 2)).toBe(COZY.walnut);
    expect(png.at(10, 10)).toBe(COZY.paper);
    // Every grid cell is a 4x4 block of its own palette colour (or parchment where the grid is clear).
    const left = 4 + 2 * 4;
    HOST_GRIDS.idle.forEach((row, gy) =>
      [...row].forEach((ch, gx) => {
        const want = (HOST_PALETTE[ch] ?? COZY.paper).toLowerCase();
        expect(png.at(left + gx * 4 + 3, left + gy * 4 + 3)).toBe(want);
      })
    );
    expect(hostPortraitPng("happy")).not.toEqual(hostPortraitPng());
  });

  it("fits the avatar inside Discord's circle crop at a whole scale", () => {
    const png = decode(hostAvatarPng());
    expect([png.w, png.h]).toEqual([AVATAR_SIDE, AVATAR_SIDE]);
    const { scale } = avatarFit();
    expect(Number.isInteger(scale) && scale >= 4).toBe(true);
    // The corners are parchment: nothing of P'Seed is cut off by the circle.
    for (const [x, y] of [[0, 0], [255, 0], [0, 255], [255, 255], [40, 40], [215, 40]]) expect(png.at(x, y)).toBe(COZY.paperHi);
    expect(HOST_GRID.w * scale).toBeLessThanOrEqual(AVATAR_SIDE);
  });

  it("puts the portrait beside the first body line and attaches it once", () => {
    const view = hostView({ tone: "island", title: "t", blocks: [{ kind: "subtext", text: "s" }, { kind: "text", text: "hello" }] });
    expect(view.blocks?.[1]).toEqual({ kind: "section", text: "hello", thumbnail: HOST_PNG, alt: "P'Seed" });
    expect(view.files?.map((f) => f.name)).toEqual([HOST_PNG]);
    expect(hostView(view).files).toHaveLength(1);
    const payload = renderView(view, { ephemeral: false });
    expect(JSON.stringify(cardsOf(payload))).toContain(`attachment://${HOST_PNG}`);
    // A card with no body text stays as it is.
    expect(hostView({ title: "t", blocks: [{ kind: "subtext", text: "s" }] }).files).toBeUndefined();
  });
});

describe("the server profile (identity.ts)", () => {
  const png = () => Buffer.from([1, 2, 3]);
  const ban = () => Buffer.from([4, 5, 6]);

  it("sets the nickname, a data-URI avatar and banner only while they are not P'Seed yet", () => {
    expect(identityPatch(null, png, ban)).toEqual({ nick: HOST_NICK, avatar: "data:image/png;base64,AQID", banner: "data:image/jpeg;base64,BAUG" });
    expect(identityPatch({ nick: "bot", avatar: "abc", banner: "def" }, png, ban)).toEqual({ nick: HOST_NICK });
    expect(identityPatch({ nick: HOST_NICK, avatar: null, banner: "def" }, png, ban)).toEqual({ nick: HOST_NICK, avatar: "data:image/png;base64,AQID" });
    // Live today: nick and avatar set, no banner yet. Only the banner uploads.
    expect(identityPatch({ nick: HOST_NICK, avatar: "abc", banner: null }, png, ban)).toEqual({ nick: HOST_NICK, banner: "data:image/jpeg;base64,BAUG" });
    expect(identityPatch({ nick: HOST_NICK, avatar: "abc", banner: "def" }, png, ban)).toBeNull();
  });

  it("ships a 5:2 Elemental banner JPEG that Discord accepts", () => {
    const b = hostBannerJpg();
    expect(b.subarray(0, 3).toString("hex")).toBe("ffd8ff");
    // The first baseline or progressive frame header holds height then width.
    let i = 2;
    while (i < b.length && !(b[i] === 0xff && (b[i + 1] === 0xc0 || b[i + 1] === 0xc2))) i += 2 + b.readUInt16BE(i + 2);
    const h = b.readUInt16BE(i + 5);
    const w = b.readUInt16BE(i + 7);
    expect(w / h).toBeCloseTo(2.5, 1);
    expect(w).toBeGreaterThanOrEqual(680);
    expect(b.length).toBeLessThan(10 * 1024 * 1024);
  });

  it("switches off with SHIFT_BOT_IDENTITY=off", () => {
    expect(identityEnabled({} as NodeJS.ProcessEnv)).toBe(true);
    expect(identityEnabled({ SHIFT_BOT_IDENTITY: " OFF " } as unknown as NodeJS.ProcessEnv)).toBe(false);
  });

  it("patches only the bot's own member in the one guild, never the global profile, and never throws", async () => {
    const patch = jest.fn(async () => ({}));
    const me = { nickname: null, avatar: null, banner: null };
    const client = { guilds: { cache: new Map([["123", { members: { me } }]]) }, rest: { patch } } as never;
    const log = jest.fn();
    await expect(applyIdentity(client, "123", { log, env: {} as NodeJS.ProcessEnv })).resolves.toBe("set");
    expect(patch).toHaveBeenCalledTimes(1);
    const [route, opts] = patch.mock.calls[0] as unknown as [string, { body: { nick: string; avatar: string; banner: string } }];
    // The same route discord.js's own GuildMemberManager#editMe uses (PATCH /guilds/{guild}/members/@me).
    expect(route).toBe(Routes.guildMember("123", "@me"));
    expect(opts.body.nick).toBe("P'Seed");
    expect(opts.body.avatar.startsWith("data:image/png;base64,iVBORw0KGgo")).toBe(true);
    expect(opts.body.banner.startsWith("data:image/jpeg;base64,/9j/")).toBe(true);

    const off = await applyIdentity(client, "123", { log, env: { SHIFT_BOT_IDENTITY: "off" } as unknown as NodeJS.ProcessEnv });
    expect(off).toBe("off");
    expect(patch).toHaveBeenCalledTimes(1);

    patch.mockRejectedValueOnce(Object.assign(new Error("Missing Permissions"), { code: 50013, status: 403 }));
    await expect(applyIdentity(client, "123", { log, env: {} as NodeJS.ProcessEnv })).resolves.toBe("failed");
    expect(log).toHaveBeenLastCalledWith(expect.stringContaining("50013 (403)"));
  });
});

describe("the work rooms (/admin workrooms)", () => {
  const ch = (id: string, name: string, type: ChannelType, parentId: string | null = null): ChannelLike => ({ id, name, type, parentId });

  it("plans only what is missing, by name and kind, rooms inside the category", () => {
    expect(workroomsPlan([])).toEqual({
      category: { name: WORKROOMS.category, id: null },
      rooms: WORKROOMS.rooms.map((name) => ({ name, id: null })),
    });
    const plan = workroomsPlan([
      ch("c1", WORKROOMS.category, ChannelType.GuildCategory),
      ch("r1", WORKROOMS.rooms[0], ChannelType.GuildVoice, "c1"),
      // Same name, but a text channel, or outside the category: not a room.
      ch("x1", WORKROOMS.rooms[1], ChannelType.GuildText, "c1"),
      ch("x2", WORKROOMS.rooms[1], ChannelType.GuildVoice, "other"),
    ]);
    expect(plan.category.id).toBe("c1");
    expect(plan.rooms).toEqual([
      { name: WORKROOMS.rooms[0], id: "r1" },
      { name: WORKROOMS.rooms[1], id: null },
    ]);
    expect(WORKROOMS.rooms.length).toBeGreaterThanOrEqual(2);
    expect(WORKROOMS.rooms.length).toBeLessThanOrEqual(3);
  });

  it("opens rooms to the roles with allows only: never a deny, so never private, and no user limit", () => {
    const o = roomOverwrites(["s1", "s2", "s1", "staff"]);
    expect(o.map((x) => x.id)).toEqual(["s1", "s2", "staff"]);
    for (const x of o) {
      expect(x.type).toBe(OverwriteType.Role);
      expect(x.allow).toEqual(expect.arrayContaining([PermissionFlagsBits.ViewChannel, PermissionFlagsBits.Connect, PermissionFlagsBits.Speak]));
      expect(x).not.toHaveProperty("deny");
    }
  });

  it("pins P'Seed's how-it-works post: 4 to 6 short Thai lines, statements only, no em dash", () => {
    expect(WORKROOMS_POST.lines.length).toBeGreaterThanOrEqual(4);
    expect(WORKROOMS_POST.lines.length).toBeLessThanOrEqual(6);
    const all = [WORKROOMS_POST.title, ...WORKROOMS_POST.lines, WORKROOMS_POST.fine].join("\n");
    for (const fact of ["19:10", "จองที่นั่งได้บนเกาะ", "เวลาที่อยู่ด้วยกันนับทั้งหมด", "15 นาที", "โคม", "ชิ้นส่วนสร้างบนแปลง"]) expect(all).toContain(fact);
    expect(all).not.toMatch(/[?—]|ไหม|หรือเปล่า|สตรีค|พลาด/);
    const payload = renderView(workroomsPostView(), { ephemeral: false });
    expect(bodyText(payload)).toContain(WORKROOMS_POST.marker);
    expect(JSON.stringify(cardsOf(payload))).toContain(`attachment://${HOST_PNG}`);
  });
});

describe("commands after the island's redesign", () => {
  const commands = questCommands();
  const byName = new Map(commands.map((c) => [c.name, c]));

  it("does not register /coins or /rewards while the island hides the wallet and the shop", () => {
    expect(HIDDEN_COMMANDS).toEqual(["coins", "rewards"]);
    for (const name of HIDDEN_COMMANDS) expect(byName.has(name)).toBe(false);
    expect(byName.get("help")!.description).not.toContain("เหรียญ");
    expect(byName.get("work")!.description).not.toContain("นับเวลา");
  });

  it("adds /admin workrooms with preview, create and post", () => {
    const sub = (byName.get("admin")!.options as { name: string; options?: { name: string; choices?: { value: string }[] }[] }[]).find(
      (o) => o.name === "workrooms"
    );
    expect(sub).toBeDefined();
    expect(sub!.options!.find((o) => o.name === "action")!.choices!.map((c) => c.value)).toEqual(["preview", "create", "post"]);
  });
});

describe("P'Seed's voice", () => {
  it("speaks the daily DM and says it is a bot that reads no messages, with no question", () => {
    expect(DAILY_DM.title).toContain("P'Seed");
    expect(T.dmNoReplies).toContain("P'Seed เป็นบอท");
    for (const line of [DAILY_DM.title, DAILY_DM.why, T.dmNoReplies]) expect(line).not.toMatch(/[?]|ไหม/);
  });

  it("hosts the update round with its portrait at every stage, on the cozy leaf accent", () => {
    const d: RoundData = {
      day: "2026-11-30",
      pingAt: 1,
      roundAt: 2,
      endAt: 3,
      channelId: "900000000000000001",
      coworkingId: null,
      booked: [{ id: "100000000000000001", attended: false }],
      due: true,
      messageId: null,
      messageChannelId: null,
    };
    for (const stage of ["ping", "round", "done"] as const) {
      const view = roundView(d, stage, { guildId: "1", webUrl: null });
      expect(view.files?.map((f) => f.name)).toEqual([HOST_PNG]);
      expect(cardsOf(renderView(view, { ephemeral: false }))[0].accent_color).toBe(TONE_COLORS.island);
    }
    expect(TONE_COLORS.island).toBe(0x50976b);
    expect(TONE_COLORS.staff).not.toBe(0x5865f2);
  });
});
