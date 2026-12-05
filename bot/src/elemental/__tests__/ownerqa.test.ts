/**
 * @jest-environment node
 */
import type { Client } from "discord.js";

import type { QaFeedSession } from "../../../../lib/elemental/core/qa";
import type { ElementalApi } from "../api";
import { JOIN_HOW, OWNER_QA } from "../copy/ownerqa";
import { parseQaFeedEnv } from "../env";
import { KIND, PAGE_URL, SOON_LATE_MS, claimKey, createOwnerQaPoller, duePosts, teamChannels } from "../features/ownerqa";
import { normalizeSettings } from "../context";
import { createRuntime } from "../index";

// Fixture ids only: no real guild, channel, team or owner.
const GUILD = "100000000000000001";
const REHEARSAL = "100000000000000002";
const FIRE_CAT = "400000000000000001";
const WATER_CAT = "400000000000000002";
const NEWS = "300000000000000009";
const FIRE_1 = "300000000000000001";
const FIRE_2 = "300000000000000002";
const WATER_1 = "300000000000000003";
const TEAM_F1 = "00000000-0000-4000-8000-00000000f001";
const TEAM_F2 = "00000000-0000-4000-8000-00000000f002";
const TEAM_W1 = "00000000-0000-4000-8000-00000000a001";
const MEET = "https://meet.google.com/abc-defg-hij";
const FEED_URL = "https://web.test/api/hackathon/elemental/owner-qa/feed";
const ENV = { guildIds: [GUILD, REHEARSAL], databaseUrl: "postgresql://stub", cardUrl: null, cardSecret: null, qaUrl: FEED_URL, qaSecret: "bot-secret" };

const bkk = (s: string) => Date.parse(`${s}:00+07:00`);
const fire = (over: Partial<QaFeedSession> = {}): QaFeedSession => ({
  org: "fire-org",
  name: "Fire Org",
  element: "fire",
  startsAt: new Date(bkk("2026-12-07T14:00")).toISOString(),
  minutes: 60,
  meetUrl: MEET,
  ...over,
});

describe("duePosts", () => {
  const sessions = [fire(), fire({ org: "fire-two", name: "Fire Two", startsAt: new Date(bkk("2026-12-07T16:00")).toISOString(), minutes: 30 })];

  test("the day's list from 09:00 Bangkok until that day's last session starts", () => {
    expect(duePosts(sessions, bkk("2026-12-07T08:59")).filter((d) => d.kind === "day")).toHaveLength(0);
    const at9 = duePosts(sessions, bkk("2026-12-07T09:00")).filter((d) => d.kind === "day");
    expect(at9).toHaveLength(1);
    expect(at9[0]).toMatchObject({ kind: "day", day: "2026-12-07", element: "fire" });
    expect(duePosts(sessions, bkk("2026-12-07T15:59")).some((d) => d.kind === "day")).toBe(true);
    expect(duePosts(sessions, bkk("2026-12-07T16:00")).some((d) => d.kind === "day")).toBe(false);
    expect(duePosts(sessions, bkk("2026-12-06T12:00"))).toHaveLength(0);
  });

  test("the link post from 10 minutes before the start, still a while after it, then never", () => {
    const soon = (now: number) => duePosts([fire()], now).filter((d) => d.kind === "soon");
    expect(soon(bkk("2026-12-07T13:49"))).toHaveLength(0);
    expect(soon(bkk("2026-12-07T13:50"))).toHaveLength(1);
    expect(soon(bkk("2026-12-07T14:00") + SOON_LATE_MS - 1)).toHaveLength(1);
    expect(soon(bkk("2026-12-07T14:00") + SOON_LATE_MS)).toHaveLength(0);
  });

  test("claim keys name the day or the session, and the channel's team", () => {
    const [day] = duePosts([fire()], bkk("2026-12-07T09:00"));
    expect(claimKey(day, { id: TEAM_F1, channelId: FIRE_1 })).toBe(`2026-12-07|fire|${TEAM_F1}`);
    const [, soon] = duePosts([fire()], bkk("2026-12-07T13:55"));
    expect(claimKey(soon, { id: "news", channelId: NEWS })).toBe("fire-org|2026-12-07T07:00:00.000Z|news");
    expect(claimKey(soon, { id: TEAM_F1, channelId: FIRE_1 }).length).toBeLessThanOrEqual(200);
  });
});

// ---------------------------------------------------------------------------
// The poller, end to end with a fake database, Discord and web feed
// ---------------------------------------------------------------------------

function harness(feed: QaFeedSession[], opts: { now: number; rehearsalOnly?: boolean } = { now: 0 }) {
  const posts = new Map<string, string>();
  const call = jest.fn(async (fn: string, ...args: unknown[]) => {
    if (fn === "elemental_bot_settings_get") {
      const rehearsal = args[0] === REHEARSAL || opts.rehearsalOnly;
      return {
        edition: rehearsal ? "elemental-dryrun" : "elemental-2026",
        edition_kind: rehearsal ? "rehearsal" : "event",
        channels: { news: NEWS },
        element_categories: { fire: [FIRE_CAT], water: [WATER_CAT] },
      };
    }
    if (fn === "elemental_bot_post_claim") {
      const key = `${args[0]}|${args[1]}|${args[2]}`;
      if (posts.has(key) && posts.get(key) !== "failed") return false;
      posts.set(key, "claimed");
      return true;
    }
    if (fn === "elemental_bot_post_mark") {
      posts.set(`${args[0]}|${args[1]}|${args[2]}`, String(args[3]));
      return true;
    }
    throw new Error(`unexpected ${fn}`);
  });
  const rows = jest.fn(async (fn: string) => {
    if (fn === "elemental_bot_island_state") {
      // TEAM_F2 and TEAM_W1 are unknown here: their names and categories say.
      return [{ team_id: TEAM_F1, element: "fire" }];
    }
    if (fn !== "elemental_bot_teams_with_channel") throw new Error(`unexpected ${fn}`);
    return [
      { team_id: TEAM_F1, channel_id: FIRE_1, member_ids: ["200000000000000001", "200000000000000002"] },
      { team_id: TEAM_F2, channel_id: FIRE_2, member_ids: [] },
      { team_id: TEAM_W1, channel_id: WATER_1, member_ids: [] },
    ];
  });
  const channels = new Map<string, { parentId: string | null; name: string }>([
    [FIRE_1, { parentId: FIRE_CAT, name: "fire-01" }],
    // Not cached under a category: its name still says fire.
    [FIRE_2, { parentId: null, name: "fire-02" }],
    [WATER_1, { parentId: WATER_CAT, name: "water-01" }],
  ]);
  const post = jest.fn(async () => ({ id: "500000000000000001" }));
  const fetchFeed = jest.fn(async () => new Response(JSON.stringify({ sessions: feed }), { status: 200 }));
  const api = { call, rows } as unknown as ElementalApi;
  const rt = createRuntime({ client: { rest: { post }, channels: { cache: channels } } as unknown as Client, api, env: ENV });
  let now = opts.now;
  const poller = createOwnerQaPoller(rt, { now: () => now, sleep: async () => undefined, fetch: fetchFeed as never });
  const sentTo = () => (post.mock.calls as unknown as [string, { body: { content: string; allowed_mentions: unknown } }][]).map(([route, o]) => ({ route, ...o.body }));
  return { poller, posts, post, fetchFeed, sentTo, setNow: (n: number) => (now = n), call };
}

describe("the poller", () => {
  test("09:00: the day's list in every live team channel of the element, once, in the event guild only", async () => {
    const h = harness([fire()], { now: bkk("2026-12-07T09:00") });
    expect(await h.poller.tick()).toBe(2);
    const sent = h.sentTo();
    expect(sent.map((s) => s.route)).toEqual([`/channels/${FIRE_1}/messages`, `/channels/${FIRE_2}/messages`]);
    expect(sent[0].content).toBe(OWNER_QA.dayPost("fire", [fire()], PAGE_URL));
    expect(sent[0].content).toContain("14:00 ถึง 15:00");
    expect(sent[0].content).toContain(JOIN_HOW);
    expect(sent[0].content).not.toContain(MEET);
    expect(sent[0].allowed_mentions).toEqual({ parse: [] });
    expect(h.posts.get(`${GUILD}|${KIND.day}|2026-12-07|fire|${TEAM_F1}`)).toBe("sent");
    // The secret goes in a header, never in the URL.
    const [url, init] = h.fetchFeed.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe(FEED_URL);
    expect((init.headers as Record<string, string>)["x-elemental-qa-secret"]).toBe("bot-secret");
    // A restart (a new poller, same database) posts nothing again.
    h.setNow(bkk("2026-12-07T09:01"));
    expect(await h.poller.tick()).toBe(0);
    expect(h.post).toHaveBeenCalledTimes(2);
  });

  test("10 minutes before: the Meet link, once per team channel", async () => {
    const h = harness([fire()], { now: bkk("2026-12-07T13:50") });
    // The day list is still due too (the session hasn't started).
    expect(await h.poller.tick()).toBe(4);
    const links = h.sentTo().filter((s) => s.content.includes(MEET));
    expect(links).toHaveLength(2);
    expect(links[0].content).toBe(OWNER_QA.soonPost({ ...fire(), meetUrl: MEET }));
    h.setNow(bkk("2026-12-07T13:55"));
    expect(await h.poller.tick()).toBe(0);
  });

  test("no Meet link yet: skipped and logged once, then sent when staff add it inside the window", async () => {
    const log = jest.spyOn(console, "error").mockImplementation(() => undefined);
    const feed = [fire({ meetUrl: null })];
    const h = harness(feed, { now: bkk("2026-12-07T13:51") });
    await h.poller.tick();
    await h.poller.tick();
    expect(h.sentTo().some((s) => s.content.includes("meet.google.com"))).toBe(false);
    expect(log.mock.calls.filter(([line]) => String(line).includes("no Meet link yet"))).toHaveLength(1);
    expect(String(log.mock.calls[0][0])).not.toContain("Fire Org");
    feed[0] = fire();
    h.fetchFeed.mockImplementation(async () => new Response(JSON.stringify({ sessions: feed }), { status: 200 }));
    expect(await h.poller.tick()).toBe(2);
    log.mockRestore();
  });

  test("an owner with no element (a plain mentor) goes to news", async () => {
    const h = harness([fire({ element: null, org: "mentor-org", name: "Mentor Org" })], { now: bkk("2026-12-07T13:50") });
    await h.poller.tick();
    expect(new Set(h.sentTo().map((s) => s.route))).toEqual(new Set([`/channels/${NEWS}/messages`]));
  });

  test("never posts in the rehearsal guild", async () => {
    const h = harness([fire()], { now: bkk("2026-12-07T13:50"), rehearsalOnly: true });
    expect(await h.poller.tick()).toBe(0);
    expect(h.post).not.toHaveBeenCalled();
  });

  test("a failed send is marked failed and retried on the next tick", async () => {
    const h = harness([fire()], { now: bkk("2026-12-07T09:00") });
    const log = jest.spyOn(console, "error").mockImplementation(() => undefined);
    h.post.mockImplementationOnce(async () => {
      throw Object.assign(new Error("Forbidden"), { status: 403 });
    });
    expect(await h.poller.tick()).toBe(1);
    expect(h.posts.get(`${GUILD}|${KIND.day}|2026-12-07|fire|${TEAM_F1}`)).toBe("failed");
    expect(await h.poller.tick()).toBe(1);
    expect(h.posts.get(`${GUILD}|${KIND.day}|2026-12-07|fire|${TEAM_F1}`)).toBe("sent");
    log.mockRestore();
  });

  test("a feed that's down is logged once and posts nothing", async () => {
    const h = harness([fire()], { now: bkk("2026-12-07T09:00") });
    const log = jest.spyOn(console, "error").mockImplementation(() => undefined);
    h.fetchFeed.mockImplementation(async () => new Response("no", { status: 503 }));
    expect(await h.poller.tick()).toBe(0);
    expect(await h.poller.tick()).toBe(0);
    expect(log.mock.calls.filter(([line]) => String(line).includes("feed unavailable"))).toHaveLength(1);
    log.mockRestore();
  });
});

describe("config and copy", () => {
  test("ELEMENTAL_QA_URL and ELEMENTAL_QA_SECRET go together; a bad value turns off only the Q&A posts", () => {
    const log = jest.spyOn(console, "error").mockImplementation(() => undefined);
    expect(parseQaFeedEnv({})).toEqual({});
    expect(parseQaFeedEnv({ ELEMENTAL_QA_URL: FEED_URL, ELEMENTAL_QA_SECRET: "s" })).toEqual({ qaUrl: FEED_URL, qaSecret: "s" });
    expect(parseQaFeedEnv({ ELEMENTAL_QA_URL: FEED_URL })).toEqual({});
    expect(parseQaFeedEnv({ ELEMENTAL_QA_URL: "http://web.test/feed", ELEMENTAL_QA_SECRET: "s" })).toEqual({});
    expect(log.mock.calls.map(([l]) => String(l)).join("\n")).not.toContain("s\"");
    log.mockRestore();
  });

  test("no em dashes, no mentions, and owner names can't inject markdown", () => {
    const lines = [OWNER_QA.dayPost("fire", [fire()], PAGE_URL), OWNER_QA.dayPost(null, [fire()], PAGE_URL), OWNER_QA.soonPost({ ...fire(), meetUrl: MEET })];
    for (const line of lines) {
      expect(line).not.toMatch(/[—–]/);
      expect(line).not.toContain("น้องๆ");
      expect(line.length).toBeLessThanOrEqual(2000);
    }
    expect(OWNER_QA.soonPost({ ...fire({ name: "**x** @everyone" }), meetUrl: MEET })).toContain("\\*\\*x\\*\\*");
  });
});

describe("team channels by element", () => {
  test("elements share categories: the team's own element wins over its channel's category", async () => {
    const SPILLED = "300000000000000009";
    const TEAM_SPILLED = "00000000-0000-4000-8000-00000000f009";
    const rows = jest.fn(async (fn: string) => {
      if (fn === "elemental_bot_island_state") return [{ team_id: TEAM_SPILLED, element: "fire" }];
      return [
        { team_id: TEAM_SPILLED, channel_id: SPILLED },
        { team_id: TEAM_W1, channel_id: WATER_1 },
      ];
    });
    const cache = new Map([
      // A fire team with a project name, in a water category because fire's was full.
      [SPILLED, { parentId: WATER_CAT, name: "solar-oven" }],
      [WATER_1, { parentId: WATER_CAT, name: "water-01" }],
    ]);
    const rt = createRuntime({ client: { channels: { cache } } as unknown as Client, api: { rows } as unknown as ElementalApi, env: ENV });
    const settings = normalizeSettings(
      { edition: "elemental-2026", edition_kind: "event", element_categories: { fire: [FIRE_CAT], water: [WATER_CAT] } },
      GUILD,
    )!;
    const byElement = await teamChannels(rt, settings);
    expect(byElement.get("fire")).toEqual([{ id: TEAM_SPILLED, channelId: SPILLED }]);
    expect(byElement.get("water")).toEqual([{ id: TEAM_W1, channelId: WATER_1 }]);
  });
});
