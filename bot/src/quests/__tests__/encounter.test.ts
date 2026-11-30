/**
 * @jest-environment node
 */
import type { Client } from "discord.js";

import { ENCOUNTER_ODDS } from "@/lib/shift-island/encounter";

import { QuestDbError, type QuestApi } from "../api";
import { ENCOUNTER } from "../copy";
import {
  ARRIVAL_GIF,
  MAX_MENTIONS,
  REVEAL_GIF,
  arrivalPayload,
  arrivalView,
  encountersEnabled,
  grantFrom,
  lookName,
  openView,
  roomsFor,
  startEncounters,
  type EncounterLoop,
} from "../encounter";
import { arrivalGif, clipGif, revealGif } from "../island/encounter-gif";
import { arrivalClip } from "@/lib/shift-island/encounter-art";

const A = "500000000000000001";
const B = "500000000000000002";
const C = "500000000000000003";
const ROOM = "600000000000000001";
const OTHER = "600000000000000002";
const CAMPFIRE = "600000000000000010";
const NEWS = "600000000000000020";
const GIFT = "7b0e9d0a-1111-4222-8333-444455556666";
const E = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

beforeEach(() => {
  jest.spyOn(console, "warn").mockImplementation(() => undefined);
  jest.spyOn(console, "log").mockImplementation(() => undefined);
  jest.spyOn(console, "error").mockImplementation(() => undefined);
});
afterEach(() => jest.restoreAllMocks());

const json = (v: unknown) => JSON.stringify(v);

describe("grantFrom", () => {
  it("keeps encounters with a Discord id and the fallback channels", () => {
    expect(
      grantFrom({
        encounters: [{ id: E(1), user: A, day: "2026-12-01", n: 1 }, { id: E(2), user: "nope" }, { id: 3, user: B }],
        news_channel_id: NEWS,
        coworking_channel_id: "x",
      }),
    ).toEqual({ encounters: [{ id: E(1), user: A }], newsChannelId: NEWS, coworkingChannelId: null });
    expect(grantFrom(null)).toEqual({ encounters: [], newsChannelId: null, coworkingChannelId: null });
  });
});

describe("roomsFor", () => {
  const grant = (users: string[]) => ({
    encounters: users.map((user, k) => ({ id: E(k), user })),
    newsChannelId: NEWS,
    coworkingChannelId: CAMPFIRE,
  });
  const voice: Record<string, string | null> = { [A]: ROOM, [B]: ROOM, [C]: OTHER };

  it("groups students by the voice channel they sit in, with the campfire then the news channel behind", () => {
    expect(roomsFor(grant([A, B, C, A]), (u) => voice[u] ?? null)).toEqual([
      { channels: [ROOM, CAMPFIRE, NEWS], users: [A, B] },
      { channels: [OTHER, CAMPFIRE, NEWS], users: [C] },
    ]);
  });

  it("sends a student who left voice to the fallbacks, and drops a group with nowhere to go", () => {
    expect(roomsFor(grant([A]), () => null)).toEqual([{ channels: [CAMPFIRE, NEWS], users: [A] }]);
    expect(roomsFor({ encounters: [{ id: E(1), user: A }], newsChannelId: null, coworkingChannelId: null }, () => null)).toEqual([]);
  });

  it("mentions at most MAX_MENTIONS in one message", () => {
    const many = Array.from({ length: MAX_MENTIONS + 3 }, (_, k) => `5000000000000${String(k).padStart(5, "0")}`);
    const rooms = roomsFor(grant(many), () => ROOM);
    expect(rooms.map((r) => r.users.length)).toEqual([MAX_MENTIONS, 3]);
  });
});

describe("the arrival card", () => {
  it("pings exactly the students who earned one, with the GIF, the button and the odds", () => {
    const payload = arrivalPayload([A, B]);
    expect(payload.allowedMentions).toEqual({ users: [A, B], parse: [] });
    const text = json(payload.components);
    expect(text).toContain(`<@${A}> <@${B}>`);
    expect(text).toContain(ENCOUNTER.arrivalTitle);
    expect(text).toContain(ENCOUNTER.odds(ENCOUNTER_ODDS));
    expect(text).toContain("sq|enc_open");
    expect(text).toContain(`attachment://${ARRIVAL_GIF}`);
    expect(payload.files.map((f) => f.name)).toEqual([ARRIVAL_GIF]);
    expect(payload.flags & 64).toBe(0); // not ephemeral: it is posted in the channel
  });

  it("has no em dash and no pressure words in its copy", () => {
    const all = json(arrivalView([A])) + json(ENCOUNTER);
    expect(all).not.toContain("—");
    for (const word of ["รีบ", "พลาด", "หมดเวลา", "เสียดาย"]) expect(all).not.toContain(word);
  });
});

describe("the open answer", () => {
  it("shows the reveal GIF, what the team got, and how to wear it", () => {
    const view = openView({ state: "opened", item: "leaf:jade", rarity: "rare", gift: { id: GIFT, options: ["leaf:jade"] }, left: 1 });
    const text = json(view);
    expect(view.files?.map((f) => f.name)).toEqual([REVEAL_GIF]);
    expect(text).toContain(ENCOUNTER.openedTitle(ENCOUNTER.rarity.rare));
    expect(text).toContain(ENCOUNTER.opened(lookName("leaf:jade")));
    expect(text).toContain(ENCOUNTER.more(1));
    expect(lookName("leaf:jade")).toBe("สีใบ หยก");
  });

  it("answers every other state kindly, never as a loss", () => {
    expect(json(openView({ state: "none", left: 0 }))).toContain(ENCOUNTER.notYours);
    expect(json(openView({ state: "kept", left: 1 }))).toContain(ENCOUNTER.kept);
    expect(json(openView({ state: "noplot", left: 1 }))).toContain(ENCOUNTER.noPlot);
    expect(json(openView({ state: "staff", left: 0 }))).toContain(ENCOUNTER.staff);
  });
});

describe("the GIFs", () => {
  it("are small, play once (no loop extension) and are drawn once", () => {
    for (const gif of [arrivalGif(), revealGif("common", "leaf:sprout"), revealGif("rare", "bloom:lotus"), revealGif("very_rare", "leaf:flame")]) {
      expect(gif.gif.subarray(0, 6).toString("latin1")).toBe("GIF89a");
      expect(gif.gif.length).toBeLessThan(1024 * 1024);
      expect(gif.gif.includes(Buffer.from("NETSCAPE2.0"))).toBe(false);
      expect([gif.width, gif.height]).toEqual([384, 320]);
    }
    expect(revealGif("rare", "bloom:lotus")).toBe(revealGif("rare", "bloom:lotus"));
    expect(clipGif(arrivalClip()).gif.equals(arrivalGif().gif)).toBe(true);
  });
});

describe("startEncounters", () => {
  const loops: EncounterLoop[] = [];
  afterEach(async () => {
    while (loops.length) await loops.pop()!.stop();
  });

  function world(answer: unknown = { encounters: [{ id: E(1), user: A }, { id: E(2), user: B }], news_channel_id: NEWS, coworking_channel_id: CAMPFIRE }) {
    const sent: { channel: string; payload: any }[] = [];
    const broken = new Set<string>();
    let fail: Error | null = null;
    const call = jest.fn(async () => {
      if (fail) throw fail;
      return answer;
    });
    const api = { call } as unknown as QuestApi;
    const loop = startEncounters({} as Client, api, {
      guildId: "1",
      voiceOf: (u) => (u === A ? ROOM : null),
      channel: async (id) => ({
        send: async (payload: unknown) => {
          if (broken.has(id)) throw Object.assign(new Error("Missing Permissions"), { code: 50013 });
          sent.push({ channel: id, payload });
        },
      }),
    });
    loops.push(loop);
    return { loop, sent, broken, call, setFail: (e: Error | null) => (fail = e) };
  }

  it("posts each student in their own voice chat, the rest in the campfire's", async () => {
    const w = world();
    await w.loop.poll();
    expect(w.call).toHaveBeenCalledWith("shift_quest_encounter_grant");
    expect(w.sent.map((s) => [s.channel, s.payload.allowedMentions.users])).toEqual([
      [ROOM, [A]],
      [CAMPFIRE, [B]],
    ]);
  });

  it("falls back to the next channel when one refuses", async () => {
    const w = world();
    w.broken.add(ROOM);
    w.broken.add(CAMPFIRE);
    await w.loop.poll();
    expect(w.sent.map((s) => s.channel)).toEqual([NEWS, NEWS]);
  });

  it("posts nothing when nothing new was granted", async () => {
    const w = world({ encounters: [], news_channel_id: NEWS });
    await w.loop.poll();
    expect(w.sent).toEqual([]);
  });

  it("before the migration: logs once, posts nothing, never throws", async () => {
    const w = world();
    w.setFail(new QuestDbError("shift_quest_encounter_grant", "42883"));
    await w.loop.poll();
    await w.loop.poll();
    expect(w.sent).toEqual([]);
    expect((console.log as jest.Mock).mock.calls.filter((c) => String(c[0]).includes("encounter off"))).toHaveLength(1);
  });

  it("SHIFT_ENCOUNTERS=off switches it off", async () => {
    expect(encountersEnabled({ SHIFT_ENCOUNTERS: "off" } as unknown as NodeJS.ProcessEnv)).toBe(false);
    expect(encountersEnabled({} as unknown as NodeJS.ProcessEnv)).toBe(true);
    const call = jest.fn();
    const loop = startEncounters({} as Client, { call } as unknown as QuestApi, { guildId: "1", enabled: false });
    loops.push(loop);
    await loop.poll();
    expect(call).not.toHaveBeenCalled();
  });
});
