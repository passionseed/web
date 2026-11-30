/**
 * @jest-environment node
 */
import { ChannelType, DiscordAPIError, MessageFlags, type Client } from "discord.js";

import { lintText } from "@/lib/marketing/copyRules";

import { QuestDbError, type QuestApi } from "../api";
import { UPDATE_ROUND } from "../copy";
import { LIVE } from "../island/copy";
import { bodyText, viewText } from "../test-helpers/view";
import {
  MAX_SPEAKERS,
  normalizeRound,
  presentBooked,
  roundNonce,
  roundPayload,
  roundView,
  speakingOrder,
  stageAt,
  startUpdateRound,
  type RoundData,
  type UpdateRoundLoop,
} from "../updateRound";
import { ISLAND_LINK_LABEL } from "../weblink";

const GUILD = "100000000000000001";
const NEWS_CH = "200000000000000020";
const ROOM = "200000000000000002";
const BOT_ID = "300000000000000001";
const A = "500000000000000001";
const B = "500000000000000002";
const C = "500000000000000003";
const STRANGER = "500000000000000009";
const DAY = "2026-12-01";
const WEB = "https://www.passionseed.org/shift/island";
const V2 = MessageFlags.IsComponentsV2;

/** 19:05 Bangkok on DAY (12:05 UTC), in ms; the round's clock in unix seconds. */
const PING_MS = Date.UTC(2026, 11, 1, 12, 5, 0);
const PING_AT = PING_MS / 1000;
const ROUND_AT = PING_AT + 5 * 60;
const END_AT = PING_AT + 40 * 60;
const MIN = 60_000;
/** ms at a number of minutes after 19:05 Bangkok. */
const at = (minutes: number) => PING_MS + minutes * MIN;

/** Words the round never says: guilt, streaks, counting who did not come, talking down, dashes. */
const BANNED = ["ยังไม่ได้", "พลาด", "เมื่อวาน", "หายไป", "สตรีค", "ติดต่อกัน", "ทำไม", "น้องๆ", "เด็กๆ", "พี่เลี้ยง", "—", "–"];

function raw(over: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    day: DAY,
    ping_at: PING_AT,
    round_at: ROUND_AT,
    end_at: END_AT,
    channel_id: NEWS_CH,
    coworking_channel_id: ROOM,
    booked: [
      { id: A, attended: false },
      { id: B, attended: false },
    ],
    due: true,
    message_id: null,
    message_channel_id: null,
    ...over,
  };
}

const data = (over: Record<string, unknown> = {}): RoundData => normalizeRound(raw(over))!;
const view = (d: RoundData, stage: "ping" | "round" | "done") => roundView(d, stage, { guildId: GUILD, webUrl: WEB });

const savedEnv = process.env.SHIFT_ISLAND_URL;
beforeEach(() => {
  process.env.SHIFT_ISLAND_URL = WEB;
  jest.spyOn(console, "warn").mockImplementation(() => undefined);
  jest.spyOn(console, "log").mockImplementation(() => undefined);
});
afterEach(() => {
  jest.restoreAllMocks();
  if (savedEnv === undefined) delete process.env.SHIFT_ISLAND_URL;
  else process.env.SHIFT_ISLAND_URL = savedEnv;
});

describe("normalizeRound", () => {
  it("keeps a valid answer: booked ids as snowflakes only, sorted, no repeats", () => {
    const d = normalizeRound(
      raw({
        booked: [{ id: B, attended: true }, { id: "everyone" }, { id: A }, { id: B }, "x", null],
        message_id: "900000000000000001",
      })
    );
    expect(d).toEqual({
      day: DAY,
      pingAt: PING_AT,
      roundAt: ROUND_AT,
      endAt: END_AT,
      channelId: NEWS_CH,
      coworkingId: ROOM,
      booked: [
        { id: A, attended: false },
        { id: B, attended: true },
      ],
      due: true,
      messageId: "900000000000000001",
      messageChannelId: NEWS_CH,
    });
  });

  it("is null without a round tonight or with a malformed clock", () => {
    expect(normalizeRound(null)).toBeNull();
    expect(normalizeRound({ off: true })).toBeNull();
    expect(normalizeRound(raw({ day: "tonight" }))).toBeNull();
    expect(normalizeRound(raw({ round_at: "soon" }))).toBeNull();
    expect(normalizeRound(raw({ end_at: PING_AT }))).toBeNull();
  });

  it("reads a missing news channel as null (no message, attendance still counted)", () => {
    expect(data({ channel_id: null }).channelId).toBeNull();
  });
});

describe("the round's clock and order", () => {
  it("pings at 19:05, runs from 19:10, is done from 19:45", () => {
    const d = data();
    expect(stageAt(d, at(-0.1))).toBeNull();
    expect(stageAt(d, at(0))).toBe("ping");
    expect(stageAt(d, at(4.9))).toBe("ping");
    expect(stageAt(d, at(5))).toBe("round");
    expect(stageAt(d, at(39.9))).toBe("round");
    expect(stageAt(d, at(40))).toBe("done");
  });

  it("shuffles by the day: the same order on every check, another order on another day, nobody first for booking first", () => {
    const ids = Array.from({ length: 12 }, (_, i) => `5000000000000001${String(i).padStart(2, "0")}`);
    const tonight = speakingOrder(DAY, ids);
    expect(speakingOrder(DAY, [...ids].reverse())).toEqual(tonight);
    expect([...tonight].sort()).toEqual([...ids].sort());
    expect(tonight).not.toEqual(ids);
    expect(speakingOrder("2026-12-02", ids)).not.toEqual(tonight);
    expect(speakingOrder(DAY, [A, A, B])).toHaveLength(2);
    expect(speakingOrder(DAY, Array.from({ length: 80 }, (_, i) => `6000000000000000${String(i).padStart(2, "0")}`))).toHaveLength(MAX_SPEAKERS);
  });

  it("reports only booked students not yet marked, from whoever sits at the fire", () => {
    const d = data({ booked: [{ id: A, attended: true }, { id: B }, { id: C }] });
    expect(presentBooked(d, [A, B, STRANGER, B])).toEqual([B]);
    expect(presentBooked(d, null)).toEqual([]);
    expect(presentBooked(d, [])).toEqual([]);
  });
});

describe("the round message", () => {
  it("19:05: mentions each booked student and says the round starts soon; the send may ping only them", () => {
    const d = data();
    const payload = roundPayload(view(d, "ping"), d, "send");
    const text = bodyText(payload);
    expect(text).toContain(UPDATE_ROUND.pingTitle);
    expect(text).toContain(`<@${A}>`);
    expect(text).toContain(`<@${B}>`);
    expect(text).toContain(`<t:${ROUND_AT}:t>`);
    expect(text).toContain(UPDATE_ROUND.dayLine(DAY));
    expect(payload.flags).toBe(V2);
    expect(payload.allowedMentions).toEqual({ users: speakingOrder(DAY, [A, B]), parse: [] });
    expect(text).not.toMatch(/<@&|@everyone|@here/);
    const all = viewText(payload);
    expect(all).toContain(LIVE.join);
    expect(all).toContain(ISLAND_LINK_LABEL);
  });

  it("19:10: the speaking order and the 3 things to say; an edit pings nobody", () => {
    const d = data({ booked: [{ id: A }, { id: B }, { id: C }] });
    const payload = roundPayload(view(d, "round"), d, "edit");
    const text = bodyText(payload);
    expect(text).toContain(UPDATE_ROUND.roundTitle);
    const order = speakingOrder(DAY, [A, B, C]);
    order.forEach((id, i) => expect(text).toContain(UPDATE_ROUND.orderLine(i + 1, `<@${id}>`)));
    for (const prompt of ["ทำอะไรไปแล้ว", "จะทำอะไรต่อ", "ติดตรงไหน"]) expect(text).toContain(prompt);
    expect(payload.allowedMentions).toEqual({ parse: [] });
  });

  it("19:45: a short close, no mention list, no voice link", () => {
    const d = data();
    const payload = roundPayload(view(d, "done"), d, "edit");
    const text = bodyText(payload);
    expect(text).toContain(UPDATE_ROUND.doneTitle);
    expect(text).not.toContain(`<@${A}>`);
    expect(viewText(payload)).not.toContain(LIVE.join);
  });

  it("speaks in statements, with no guilt, streak or mentor promise, and passes the copy lint", () => {
    const words = [
      UPDATE_ROUND.pingTitle, UPDATE_ROUND.ping(ROUND_AT), UPDATE_ROUND.roundTitle, UPDATE_ROUND.orderHeading,
      UPDATE_ROUND.prompts, UPDATE_ROUND.rhythm, UPDATE_ROUND.doneTitle, UPDATE_ROUND.done, UPDATE_ROUND.fine,
    ].join("\n");
    expect(words).not.toMatch(/[?？]/);
    for (const banned of BANNED) expect([banned, words.includes(banned)]).toEqual([banned, false]);
    expect(lintText(words, "round", "instagram")).toEqual([]);
  });

  it("a nonce per day, within Discord's 25 characters", () => {
    expect(roundNonce(DAY)).toBe("sqround20261201");
    expect(roundNonce(DAY).length).toBeLessThanOrEqual(25);
  });
});

// ---------------------------------------------------------------------------
// The loop
// ---------------------------------------------------------------------------

const DISCORD_UNKNOWN_MESSAGE = () => new DiscordAPIError({ message: "Unknown Message", code: 10008 }, 10008, 404, "GET", "/x", {});

interface FakeMessage {
  id: string;
  payload: Record<string, unknown>;
  components: unknown[];
  author: { id: string };
  edits: Record<string, unknown>[];
  deleted: boolean;
  delete: jest.Mock;
  edit: jest.Mock;
}

function fakeChannel(id: string) {
  const sent: FakeMessage[] = [];
  let next = 1;
  const state = { readFails: false };
  const make = (payload: Record<string, unknown>): FakeMessage => {
    const m: FakeMessage = {
      id: `90000000000000${String(next++).padStart(4, "0")}`,
      payload,
      components: JSON.parse(JSON.stringify(payload.components ?? [])),
      author: { id: BOT_ID },
      edits: [],
      deleted: false,
      delete: jest.fn(async () => {
        m.deleted = true;
      }),
      edit: jest.fn(async (p: Record<string, unknown>) => {
        if (m.deleted) throw DISCORD_UNKNOWN_MESSAGE();
        m.edits.push(p);
        m.components = JSON.parse(JSON.stringify(p.components ?? []));
        return m;
      }),
    };
    return m;
  };
  const channel = {
    id,
    type: ChannelType.GuildText,
    guildId: GUILD,
    send: jest.fn(async (payload: Record<string, unknown>) => {
      const m = make(payload);
      sent.push(m);
      return m;
    }),
    messages: {
      fetch: jest.fn(async (arg: unknown) => {
        if (state.readFails) throw new DiscordAPIError({ message: "Missing Access", code: 50001 }, 50001, 403, "GET", "/x", {});
        if (arg && typeof arg === "object" && "message" in arg) {
          const m = sent.find((s) => s.id === (arg as { message: string }).message);
          if (!m || m.deleted) throw DISCORD_UNKNOWN_MESSAGE();
          return m;
        }
        return new Map(sent.filter((m) => !m.deleted).map((m) => [m.id, m]));
      }),
    },
  };
  return { channel, sent, state };
}

/** The database as shift_quest_update_today, _claim, _mark and _attended answer, on a clock the test moves. */
function fakeDb(clock: { now: number }) {
  const db = {
    missing: false,
    off: false,
    booked: [A, B] as string[],
    attended: new Set<string>(),
    stored: null as string | null,
    claimedAt: null as number | null,
    claim: undefined as string | null | undefined,
    calls: [] as unknown[][],
  };
  const due = () => {
    const t = clock.now / 1000;
    if (db.stored || db.booked.length === 0 || t < PING_AT || t >= END_AT) return false;
    return db.claimedAt === null || clock.now - db.claimedAt >= 3 * MIN;
  };
  const call = jest.fn(async (fn: string, ...args: unknown[]) => {
    db.calls.push([fn, ...args]);
    if (db.missing) throw new QuestDbError(fn, "42883");
    if (fn === "shift_quest_update_today") {
      if (db.off) return null;
      return raw({
        booked: db.booked.map((id) => ({ id, attended: db.attended.has(id) })),
        due: due(),
        message_id: db.stored,
        message_channel_id: db.stored ? NEWS_CH : null,
      });
    }
    if (fn === "shift_quest_update_claim") {
      if (db.claim !== undefined) {
        const a = db.claim;
        db.claim = undefined;
        if (a === "new" || a === "stale") db.claimedAt = clock.now;
        return a;
      }
      if (!due()) return null;
      const answer = db.claimedAt === null ? "new" : "stale";
      db.claimedAt = clock.now;
      return answer;
    }
    if (fn === "shift_quest_update_mark") {
      if (!db.stored) db.stored = args[2] as string;
      return db.stored;
    }
    if (fn === "shift_quest_update_attended") {
      const t = clock.now / 1000;
      if (t < PING_AT || t >= END_AT + 15) return null;
      let n = 0;
      for (const id of args[1] as string[]) {
        if (db.booked.includes(id) && !db.attended.has(id)) {
          db.attended.add(id);
          n++;
        }
      }
      return n;
    }
    throw new Error(`unexpected ${fn}`);
  });
  return { db, api: { call, rows: jest.fn() } as unknown as QuestApi };
}

const loops: UpdateRoundLoop[] = [];
afterEach(async () => {
  while (loops.length) await loops.pop()!.stop();
});

function world() {
  const clock = { now: at(0) };
  const { db, api } = fakeDb(clock);
  const news = fakeChannel(NEWS_CH);
  const room = { present: [] as string[] | null };
  const client = {
    user: { id: BOT_ID },
    channels: { fetch: jest.fn(async (id: string) => (id === NEWS_CH ? news.channel : null)) },
  };
  const start = () => {
    const loop = startUpdateRound(client as unknown as Client, api, {
      guildId: GUILD,
      connected: () => true,
      campfire: { present: () => (room.present ? [...room.present] : null) },
      now: () => clock.now,
    });
    loops.push(loop);
    return loop;
  };
  return { clock, db, api, news, room, client, loop: start(), start };
}

const fnCalls = (w: ReturnType<typeof world>, fn: string) => w.db.calls.filter((c) => c[0] === fn);

describe("startUpdateRound", () => {
  it("19:05: claims, sends one message pinging only the booked students, records it, and sends nothing more", async () => {
    const w = world();
    await w.loop.poll();
    expect(fnCalls(w, "shift_quest_update_claim")).toEqual([["shift_quest_update_claim", DAY, NEWS_CH]]);
    expect(w.news.channel.send).toHaveBeenCalledTimes(1);
    const m = w.news.sent[0];
    expect(m.payload.allowedMentions).toEqual({ users: speakingOrder(DAY, [A, B]), parse: [] });
    expect([m.payload.nonce, m.payload.enforceNonce]).toEqual([roundNonce(DAY), true]);
    expect(bodyText(m.payload)).toContain(UPDATE_ROUND.pingTitle);
    expect(fnCalls(w, "shift_quest_update_mark")).toEqual([["shift_quest_update_mark", DAY, NEWS_CH, m.id]]);
    for (const minutes of [0.5, 1, 3, 4]) {
      w.clock.now = at(minutes);
      await w.loop.poll();
    }
    expect(w.news.channel.send).toHaveBeenCalledTimes(1);
  });

  it("19:10 edits it into the round, 19:45 into the close; edits never ping", async () => {
    const w = world();
    await w.loop.poll();
    const m = w.news.sent[0];
    w.clock.now = at(5);
    await w.loop.poll();
    expect(m.edit).toHaveBeenCalledTimes(1);
    expect(m.edits[0].allowedMentions).toEqual({ parse: [] });
    // P'Seed's portrait goes again with each edit, the old copy dropped, so the thumbnail always has its file.
    expect((m.edits[0].files as { name?: string }[]).map((f) => f.name)).toEqual(["pseed.png"]);
    expect(m.edits[0].attachments).toEqual([]);
    expect(bodyText({ components: m.edits[0].components })).toContain(UPDATE_ROUND.roundTitle);
    w.clock.now = at(6);
    await w.loop.poll();
    expect(m.edit).toHaveBeenCalledTimes(1);
    w.clock.now = at(40);
    await w.loop.poll();
    expect(m.edit).toHaveBeenCalledTimes(2);
    expect(bodyText({ components: m.edits[1].components })).toContain(UPDATE_ROUND.doneTitle);
    expect(w.news.channel.send).toHaveBeenCalledTimes(1);
  });

  it("sends nothing when nobody booked, before 19:05, or without a round tonight", async () => {
    const w = world();
    w.db.booked = [];
    await w.loop.poll();
    w.db.booked = [A];
    w.clock.now = at(-1);
    await w.loop.poll();
    w.db.off = true;
    w.clock.now = at(1);
    await w.loop.poll();
    expect(w.news.channel.send).not.toHaveBeenCalled();
    expect(fnCalls(w, "shift_quest_update_claim")).toEqual([]);
  });

  it("does not ask the database outside 16:30 to 22:00 Bangkok", async () => {
    const w = world();
    w.clock.now = Date.UTC(2026, 11, 1, 3, 0); // 10:00 Bangkok
    await w.loop.poll();
    w.clock.now = Date.UTC(2026, 11, 1, 15, 30); // 22:30 Bangkok
    await w.loop.poll();
    expect(w.db.calls).toEqual([]);
  });

  it("marks attendance from the campfire room: only booked students not yet marked leave the bot, 19:05 to 19:45", async () => {
    const w = world();
    w.room.present = [A, STRANGER];
    await w.loop.poll();
    expect(fnCalls(w, "shift_quest_update_attended")).toEqual([["shift_quest_update_attended", DAY, [A]]]);
    w.clock.now = at(20);
    w.room.present = [A, B, STRANGER];
    await w.loop.poll();
    expect(fnCalls(w, "shift_quest_update_attended").at(-1)).toEqual(["shift_quest_update_attended", DAY, [B]]);
    w.clock.now = at(21);
    await w.loop.poll();
    // Both are marked: nothing more to report.
    expect(fnCalls(w, "shift_quest_update_attended")).toHaveLength(2);
    w.clock.now = at(41);
    w.db.attended.clear();
    await w.loop.poll();
    expect(fnCalls(w, "shift_quest_update_attended")).toHaveLength(2);
    expect(JSON.stringify(w.db.calls)).not.toContain(STRANGER);
  });

  it("an unknown room (closed, or not seen yet) reports nobody", async () => {
    const w = world();
    w.room.present = null;
    await w.loop.poll();
    expect(fnCalls(w, "shift_quest_update_attended")).toEqual([]);
  });

  it("still counts attendance without a news channel (no message then)", async () => {
    const w = world();
    const call = w.api.call as jest.Mock;
    const base = call.getMockImplementation()!;
    call.mockImplementation(async (fn: string, ...args: unknown[]) => {
      const answer = await base(fn, ...args);
      return fn === "shift_quest_update_today" ? { ...answer, channel_id: null, due: false } : answer;
    });
    w.room.present = [B];
    await w.loop.poll();
    expect(w.news.channel.send).not.toHaveBeenCalled();
    expect(fnCalls(w, "shift_quest_update_attended")).toEqual([["shift_quest_update_attended", DAY, [B]]]);
  });

  it("a stale claim finds its own message instead of pinging twice, and sends nothing when it cannot look", async () => {
    const w = world();
    await w.loop.poll();
    const first = w.news.sent[0];
    // A new process: the mark never happened, the claim is stale.
    w.db.stored = null;
    w.db.claim = "stale";
    const second = w.start();
    w.clock.now = at(3.5);
    await second.poll();
    expect(w.news.channel.send).toHaveBeenCalledTimes(1);
    expect(w.db.stored).toBe(first.id);

    const v = world();
    v.news.state.readFails = true;
    v.db.claim = "stale";
    await v.loop.poll();
    expect(v.news.channel.send).not.toHaveBeenCalled();
    expect(console.warn).toHaveBeenCalledWith(expect.stringContaining("nobody is pinged twice"));
  });

  it("a second process that loses the mark deletes its own message", async () => {
    const w = world();
    w.db.stored = "900000000000009999";
    w.db.claim = "new";
    const call = w.api.call as jest.Mock;
    const base = call.getMockImplementation()!;
    // The read still says unrecorded (another process marks between the read and our mark).
    call.mockImplementation(async (fn: string, ...args: unknown[]) => {
      const answer = await base(fn, ...args);
      return fn === "shift_quest_update_today" ? { ...answer, message_id: null, message_channel_id: null, due: true } : answer;
    });
    await w.loop.poll();
    expect(w.news.sent[0].deleted).toBe(true);
  });

  it("a deleted message is never reposted or edited again that night", async () => {
    const w = world();
    await w.loop.poll();
    w.news.sent[0].deleted = true;
    w.clock.now = at(5);
    await w.loop.poll();
    w.clock.now = at(10);
    await w.loop.poll();
    expect(w.news.channel.send).toHaveBeenCalledTimes(1);
    expect(console.warn).toHaveBeenCalledWith(expect.stringContaining("deleted in Discord"));
  });

  it("before the migration: logs once that it is off, never throws, and starts once the function exists", async () => {
    const w = world();
    w.db.missing = true;
    await w.loop.poll();
    w.clock.now = at(0.5);
    await w.loop.poll();
    expect((console.log as jest.Mock).mock.calls.filter((c) => String(c[0]).includes("update round off"))).toHaveLength(1);
    w.db.missing = false;
    w.clock.now = at(1);
    await w.loop.poll();
    expect(w.news.channel.send).toHaveBeenCalledTimes(1);
  });

  it("logs no Discord id and no name", async () => {
    const w = world();
    w.room.present = [A, B];
    await w.loop.poll();
    const logged = JSON.stringify([(console.log as jest.Mock).mock.calls, (console.warn as jest.Mock).mock.calls]);
    for (const id of [A, B]) expect(logged).not.toContain(id);
  });
});
