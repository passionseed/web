/**
 * @jest-environment node
 */
import type { Client } from "discord.js";

import { QuestDbError, QuestError, type QuestApi } from "../api";
import { FLUSH_MS, bangkokDay, startTogether, togetherNow, type TogetherLoop, type VoicePerson } from "../together";

const A = "500000000000000001";
const B = "500000000000000002";
const C = "500000000000000003";
const BOT = "500000000000000099";
const ROOM = "600000000000000001";
const OTHER = "600000000000000002";
const AFK = "600000000000000009";
const MIN = 60_000;
/** 20:00 Bangkok, 2026-12-01. */
const T0 = Date.UTC(2026, 11, 1, 13, 0);

const person = (id: string, channelId: string | null, bot = false): VoicePerson => ({ id, channelId, bot });

beforeEach(() => {
  jest.spyOn(console, "warn").mockImplementation(() => undefined);
  jest.spyOn(console, "log").mockImplementation(() => undefined);
});
afterEach(() => jest.restoreAllMocks());

describe("togetherNow", () => {
  it("counts everyone in a channel with 2 or more people; alone, bots and the AFK channel never count", () => {
    expect(togetherNow([person(A, ROOM), person(B, ROOM), person(C, OTHER)], AFK).sort()).toEqual([A, B]);
    expect(togetherNow([person(A, ROOM), person(BOT, ROOM, true)], AFK)).toEqual([]);
    expect(togetherNow([person(A, AFK), person(B, AFK)], AFK)).toEqual([]);
    expect(togetherNow([person(A, null), person(B, null)], null)).toEqual([]);
  });

  it("reads the Bangkok day", () => {
    expect(bangkokDay(Date.UTC(2026, 11, 1, 16, 59))).toBe("2026-12-01");
    expect(bangkokDay(Date.UTC(2026, 11, 1, 17, 0))).toBe("2026-12-02");
  });
});

const loops: TogetherLoop[] = [];
afterEach(async () => {
  while (loops.length) await loops.pop()!.stop();
});

function world() {
  const clock = { now: T0 };
  const room = { people: [person(A, ROOM), person(B, ROOM), person(C, OTHER)] as VoicePerson[] };
  const calls: unknown[][] = [];
  let fail: Error | null = null;
  const applied = new Set<string>();
  const totals = new Map<string, number>();
  const call = jest.fn(async (fn: string, ...args: unknown[]) => {
    calls.push([fn, ...args]);
    if (fail) throw fail;
    const [batch, day, json] = args as [string, string, string];
    if (applied.has(batch)) return 0;
    applied.add(batch);
    for (const e of JSON.parse(json) as { id: string; seconds: number }[]) totals.set(`${day}:${e.id}`, (totals.get(`${day}:${e.id}`) ?? 0) + e.seconds);
    return 1;
  });
  const api = { call, rows: jest.fn() } as unknown as QuestApi;
  const state = { connected: true };
  const loop = startTogether({} as Client, api, {
    guildId: "100000000000000001",
    connected: () => state.connected,
    now: () => clock.now,
    people: () => ({ people: room.people, afkChannelId: AFK }),
  });
  loops.push(loop);
  const tick = (minutes: number) => {
    for (let i = 0; i < minutes; i++) {
      clock.now += MIN;
      loop.sample();
    }
  };
  return { clock, room, calls, call, loop, tick, totals, state, setFail: (e: Error | null) => (fail = e) };
}

describe("startTogether", () => {
  it("adds the time between samples to everyone together, and sends totals per day with a batch id", async () => {
    const w = world();
    w.loop.sample();
    w.tick(10);
    await w.loop.flush();
    expect(w.calls).toHaveLength(1);
    const [fn, batch, day, json] = w.calls[0] as [string, string, string, string];
    expect(fn).toBe("shift_quest_voice_together_add");
    expect(batch).toMatch(/^[0-9a-f-]{36}$/);
    expect(day).toBe("2026-12-01");
    expect(JSON.parse(json).sort((a: { id: string }, b: { id: string }) => a.id.localeCompare(b.id))).toEqual([
      { id: A, seconds: 600 },
      { id: B, seconds: 600 },
    ]);
    // Nothing new: nothing sent.
    await w.loop.flush();
    expect(w.calls).toHaveLength(1);
  });

  it("a failed send is retried with the same batch, so the database applies it once; new time goes to a new batch", async () => {
    const w = world();
    w.loop.sample();
    w.tick(5);
    w.setFail(new QuestDbError("shift_quest_voice_together_add", "57014"));
    await w.loop.flush();
    w.setFail(null);
    w.tick(2);
    await w.loop.flush();
    const batches = w.calls.map((c) => c[1]);
    expect(batches[0]).toBe(batches[1]);
    expect(batches[2]).not.toBe(batches[0]);
    expect(w.totals.get(`2026-12-01:${A}`)).toBe(420);
  });

  it("a stalled timer adds at most 2 minutes; while disconnected nothing counts", async () => {
    const w = world();
    w.loop.sample();
    w.clock.now += 30 * MIN;
    w.loop.sample();
    w.state.connected = false;
    w.tick(5);
    w.state.connected = true;
    w.tick(1);
    w.tick(1);
    await w.loop.flush();
    expect(w.totals.get(`2026-12-01:${A}`)).toBe(120 + 60);
  });

  it("splits time at Bangkok midnight (each minute goes to the day of the sample that ends it)", async () => {
    const w = world();
    w.clock.now = Date.UTC(2026, 11, 1, 16, 58);
    w.loop.sample();
    w.tick(4);
    await w.loop.flush();
    expect(w.totals.get(`2026-12-01:${A}`)).toBe(60);
    expect(w.totals.get(`2026-12-02:${A}`)).toBe(180);
  });

  it("someone alone, or with only a bot, adds nothing", async () => {
    const w = world();
    w.room.people = [person(A, ROOM), person(BOT, ROOM, true), person(B, OTHER)];
    w.loop.sample();
    w.tick(10);
    await w.loop.flush();
    expect(w.calls).toEqual([]);
  });

  it("before the migration: logs once, keeps nothing, never throws", async () => {
    const w = world();
    w.setFail(new QuestDbError("shift_quest_voice_together_add", "42883"));
    w.loop.sample();
    w.tick(5);
    await w.loop.flush();
    w.tick(5);
    await w.loop.flush();
    expect((console.log as jest.Mock).mock.calls.filter((c) => String(c[0]).includes("time together off"))).toHaveLength(1);
    // The first batch was dropped, not kept for later.
    w.setFail(null);
    w.tick(1);
    await w.loop.flush();
    expect(w.totals.get(`2026-12-01:${A}`)).toBe(60);
  });

  it("a refusal drops that batch instead of retrying forever", async () => {
    const w = world();
    w.loop.sample();
    w.tick(1);
    w.setFail(new QuestError("bad_input"));
    await w.loop.flush();
    w.setFail(null);
    await w.loop.flush();
    expect(w.calls).toHaveLength(1);
  });

  it("stop flushes what is left; logs carry no Discord id", async () => {
    const w = world();
    w.loop.sample();
    w.tick(3);
    await w.loop.stop();
    loops.length = 0;
    expect(w.totals.get(`2026-12-01:${B}`)).toBe(180);
    const logged = JSON.stringify([(console.log as jest.Mock).mock.calls, (console.warn as jest.Mock).mock.calls]);
    expect(logged).not.toContain(A);
    expect(FLUSH_MS).toBe(5 * MIN);
  });
});
