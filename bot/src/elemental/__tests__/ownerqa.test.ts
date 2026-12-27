/**
 * @jest-environment node
 */
import { DiscordAPIError, type Client } from "discord.js";

import type { QaFeedSession } from "../../../../lib/elemental/core/qa";
import type { ElementalApi } from "../api";
import { JOIN_HOW, OWNER_QA } from "../copy/ownerqa";
import { parseQaFeedEnv, parseQaStudentReminder, qaStudentReminderOn } from "../env";
import { KIND, NOW_LATE_MS, PAGE_URL, SOON_LATE_MS, claimKey, createOwnerQaPoller, downloadPoster, duePosts, qaNonce } from "../features/ownerqa";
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

const POSTER_PATH = "/hackathon/poster/elemental/qa/sheets/qa-fire-org.webp";
const POSTER_URL = `https://web.test${POSTER_PATH}`;
const POSTER_BYTES = Buffer.from("RIFF0000WEBPVP8 fake");
const posterOk = () => new Response(POSTER_BYTES, { status: 200, headers: { "content-type": "image/webp", "content-length": String(POSTER_BYTES.length) } });

function harness(feed: QaFeedSession[], opts: { now: number; rehearsalOnly?: boolean; reminder?: boolean; poster?: () => Response; posts?: Map<string, string>; post?: jest.Mock } = { now: 0 }) {
  const posts = opts.posts ?? new Map<string, string>();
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
  const post: jest.Mock = opts.post ?? jest.fn(async () => ({ id: "500000000000000001" }));
  const fetchFeed = jest.fn(async (_input: string | URL, _init?: RequestInit) => new Response(JSON.stringify({ sessions: feed }), { status: 200 }));
  const fetchPoster = jest.fn(async (_input: string | URL, _init?: RequestInit) => (opts.poster ?? posterOk)());
  // The feed and the poster share the web's origin; route by path.
  const fetchAny = (input: string | URL, init?: RequestInit) => (String(input) === FEED_URL ? fetchFeed(input, init) : fetchPoster(input, init));
  const api = { call, rows } as unknown as ElementalApi;
  const env = opts.reminder ? { ...ENV, qaStudentReminder: [GUILD, REHEARSAL] } : ENV;
  const rt = createRuntime({ client: { rest: { post }, channels: { cache: channels } } as unknown as Client, api, env });
  let now = opts.now;
  const make = () => createOwnerQaPoller(rt, { now: () => now, sleep: async () => undefined, fetch: fetchAny as never });
  const poller = make();
  type Sent = [string, { body: { content: string; allowed_mentions: unknown; nonce?: string; enforce_nonce?: boolean }; files?: { name: string; data: Buffer; contentType: string }[] }];
  const sentTo = () => (post.mock.calls as unknown as Sent[]).map(([route, o]) => ({ route, ...o.body, files: o.files }));
  return { poller, restart: make, posts, post, fetchFeed, fetchPoster, sentTo, setNow: (n: number) => (now = n), call };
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

// ---------------------------------------------------------------------------
// The 5-minute student reminder (ELEMENTAL_QA_STUDENT_REMINDER, HAC-120)
// ---------------------------------------------------------------------------

describe("the 5-minute reminder", () => {
  const withPoster = (over: Partial<QaFeedSession> = {}) => fire({ posterPath: POSTER_PATH, ...over });
  const kinds = (h: ReturnType<typeof harness>) => [...h.posts.keys()].map((k) => k.split("|")[1]);

  test("off (unset): the 10-minute post exactly as before, no reminder, no poster fetched", async () => {
    const h = harness([withPoster()], { now: bkk("2026-12-07T13:50") });
    expect(await h.poller.tick()).toBe(4);
    const sent = h.sentTo();
    expect(sent.filter((s) => s.content.includes(MEET)).map((s) => s.content)).toEqual([
      OWNER_QA.soonPost({ ...fire(), meetUrl: MEET }),
      OWNER_QA.soonPost({ ...fire(), meetUrl: MEET }),
    ]);
    expect(sent.every((s) => s.files === undefined)).toBe(true);
    expect(sent.find((s) => !s.content.includes(MEET))?.content).toContain("บอทจะส่งลิงก์ในช่องนี้ 10 นาทีก่อนเริ่ม");
    expect(new Set(kinds(h))).toEqual(new Set([KIND.day, KIND.soon]));
    h.setNow(bkk("2026-12-07T13:55"));
    expect(await h.poller.tick()).toBe(0);
    expect(h.fetchPoster).not.toHaveBeenCalled();
    expect(duePosts([fire()], bkk("2026-12-07T13:55")).some((d) => d.kind === "now")).toBe(false);
  });

  test("the 10-minute text is byte-for-byte today's", () => {
    expect(OWNER_QA.dayPost("fire", [fire()], PAGE_URL)).toBe(
      [
        "**วันนี้มี Q&A กับเจ้าของโจทย์ธาตุไฟ**",
        "• 14:00 ถึง 15:00 · Fire Org",
        "ทุกทีมเข้าได้ ไม่ต้องจอง ฟังและถามพร้อมกันบน Google Meet มีทีมงานอยู่ด้วยทุกครั้ง",
        "บอทจะส่งลิงก์ในช่องนี้ 10 นาทีก่อนเริ่ม",
        JOIN_HOW,
        `ดูทุกช่วง: <${PAGE_URL}>`,
      ].join("\n")
    );
  });

  test("on: one reminder per team channel of the element 5 minutes before, poster attached, never twice, no 10-minute post", async () => {
    const h = harness([withPoster()], { now: bkk("2026-12-07T13:50"), reminder: true });
    // 10 minutes before: only the day list (which now says 5), no link post.
    expect(await h.poller.tick()).toBe(2);
    expect(h.sentTo().some((s) => s.content.includes(MEET))).toBe(false);
    expect(h.sentTo()[0].content).toContain("บอทจะส่งลิงก์ในช่องนี้ 5 นาทีก่อนเริ่ม");
    h.setNow(bkk("2026-12-07T13:55"));
    expect(await h.poller.tick()).toBe(2);
    const reminders = h.sentTo().filter((s) => s.content.includes(MEET));
    expect(reminders.map((r) => r.route)).toEqual([`/channels/${FIRE_1}/messages`, `/channels/${FIRE_2}/messages`]);
    expect(reminders[0].content).toBe(OWNER_QA.nowPost({ ...fire(), meetUrl: MEET }, 5));
    expect(reminders[0].content).toContain("อีก 5 นาที");
    expect(reminders[0].content).toContain("Fire Org");
    expect(reminders[0].content).toContain(JOIN_HOW);
    expect(reminders[0].allowed_mentions).toEqual({ parse: [] });
    expect(reminders[0].files).toEqual([{ name: "qa-fire-org.webp", data: POSTER_BYTES, contentType: "image/webp" }]);
    // Fetched once, from the feed's origin, never redirected.
    expect(h.fetchPoster).toHaveBeenCalledTimes(1);
    expect(String(h.fetchPoster.mock.calls[0][0])).toBe(POSTER_URL);
    expect(h.fetchPoster.mock.calls[0][1]?.redirect).toBe("error");
    expect(h.posts.get(`${GUILD}|${KIND.now}|fire-org|2026-12-07T07:00:00.000Z|${TEAM_F1}`)).toBe("sent");
    // The reminder shares the 10-minute post's claim; the 10-minute text itself never went.
    expect(KIND.now).toBe(KIND.soon);
    expect(h.sentTo().some((s) => s.content === OWNER_QA.soonPost({ ...fire(), meetUrl: MEET }))).toBe(false);
    expect(reminders[0].nonce).toBe(qaNonce(GUILD, KIND.now, `fire-org|2026-12-07T07:00:00.000Z|${TEAM_F1}`));
    expect(reminders[0].enforce_nonce).toBe(true);
    // Next minute, and after a restart (new poller, same database): nothing again.
    h.setNow(bkk("2026-12-07T13:56"));
    expect(await h.poller.tick()).toBe(0);
    expect(await h.restart().tick()).toBe(0);
    expect(h.post).toHaveBeenCalledTimes(4);
    expect(h.sentTo().some((s) => s.route === `/channels/${WATER_1}/messages`)).toBe(false);
  });

  test("flag flipped on after the 10-minute post went (or off after the reminder): never a second link post", async () => {
    const off = harness([withPoster()], { now: bkk("2026-12-07T13:50") });
    await off.poller.tick();
    expect(off.sentTo().filter((s) => s.content.includes(MEET))).toHaveLength(2);
    const on = harness([withPoster()], { now: bkk("2026-12-07T13:55"), reminder: true, posts: off.posts });
    await on.poller.tick();
    expect(on.sentTo().filter((s) => s.content.includes(MEET))).toHaveLength(0);

    const first = harness([withPoster()], { now: bkk("2026-12-07T13:55"), reminder: true });
    await first.poller.tick();
    const back = harness([withPoster()], { now: bkk("2026-12-07T13:56") , posts: first.posts });
    await back.poller.tick();
    expect(back.sentTo().filter((s) => s.content.includes(MEET))).toHaveLength(0);
  });

  test("a channel that refuses attachments gets the reminder as text, under the same claim", async () => {
    const log = jest.spyOn(console, "error").mockImplementation(() => undefined);
    const refused = Object.assign(Object.create(DiscordAPIError.prototype), { code: 50013, status: 403 });
    const post = jest.fn(async (_route: string, o: { files?: unknown[] }) => {
      if (o.files?.length) throw refused;
      return { id: "500000000000000002" };
    });
    const h = harness([withPoster()], { now: bkk("2026-12-07T13:55"), reminder: true, post });
    // The day list (still due until the start) and the two reminders, all as text.
    expect(await h.poller.tick()).toBe(4);
    const texts = h.sentTo().filter((s) => s.content.includes(MEET) && s.files === undefined);
    expect(texts).toHaveLength(2);
    expect(h.posts.get(`${GUILD}|${KIND.now}|fire-org|2026-12-07T07:00:00.000Z|${TEAM_F1}`)).toBe("sent");
    log.mockRestore();
  });

  test("on: a poster that can't be fetched still sends the reminder, without an image", async () => {
    const log = jest.spyOn(console, "error").mockImplementation(() => undefined);
    const h = harness([withPoster()], { now: bkk("2026-12-07T13:56"), reminder: true, poster: () => new Response("nope", { status: 404 }) });
    await h.poller.tick();
    const reminders = h.sentTo().filter((s) => s.content.includes(MEET));
    expect(reminders).toHaveLength(2);
    expect(reminders.every((r) => r.files === undefined)).toBe(true);
    expect(log.mock.calls.filter(([l]) => String(l).includes("poster unavailable"))).toHaveLength(1);
    expect(log.mock.calls.map(([l]) => String(l)).join("\n")).not.toContain("Fire Org");
    log.mockRestore();
  });

  test("on: no posterPath, no fetch and no image", async () => {
    const h = harness([fire()], { now: bkk("2026-12-07T13:56"), reminder: true });
    expect(await h.poller.tick()).toBe(4);
    expect(h.fetchPoster).not.toHaveBeenCalled();
    expect(h.sentTo().every((s) => s.files === undefined)).toBe(true);
  });

  test("on: a late catch-up up to 10 minutes after the start says it has started; then never", () => {
    const now = (t: number) => duePosts([fire()], t, { reminder: true }).filter((d) => d.kind === "now");
    expect(now(bkk("2026-12-07T13:54"))).toHaveLength(0);
    expect(now(bkk("2026-12-07T13:55"))).toHaveLength(1);
    expect(now(bkk("2026-12-07T14:00") + NOW_LATE_MS - 1)).toHaveLength(1);
    expect(now(bkk("2026-12-07T14:00") + NOW_LATE_MS)).toHaveLength(0);
    expect(duePosts([fire()], bkk("2026-12-07T13:50"), { reminder: true }).some((d) => d.kind === "soon")).toBe(false);
    expect(OWNER_QA.nowPost({ ...fire(), meetUrl: MEET }, 0)).toContain("เริ่มแล้ว เข้าได้เลย");
  });

  test("on: still never in the rehearsal server", async () => {
    const h = harness([withPoster()], { now: bkk("2026-12-07T13:56"), reminder: true, rehearsalOnly: true });
    expect(await h.poller.tick()).toBe(0);
    expect(h.post).not.toHaveBeenCalled();
    expect(h.fetchPoster).not.toHaveBeenCalled();
  });

  test("the poster is only fetched from the feed's own origin, as an image, within the size cap", async () => {
    const ok = jest.fn(async () => posterOk());
    expect(await downloadPoster(ok, FEED_URL, POSTER_PATH)).toMatchObject({ name: "qa-fire-org.webp", contentType: "image/webp" });
    expect(await downloadPoster(ok, FEED_URL, "https://evil.test/x.webp")).toBeNull();
    expect(await downloadPoster(ok, FEED_URL, "//evil.test/x.webp")).toBeNull();
    expect(await downloadPoster(ok, "http://web.test/feed", POSTER_PATH)).toBeNull();
    const html = jest.fn(async () => new Response("<html>", { status: 200, headers: { "content-type": "text/html" } }));
    expect(await downloadPoster(html, FEED_URL, POSTER_PATH)).toBeNull();
    const huge = jest.fn(async () => new Response("x", { status: 200, headers: { "content-type": "image/webp", "content-length": String(9 * 1024 * 1024) } }));
    expect(await downloadPoster(huge, FEED_URL, POSTER_PATH)).toBeNull();
    // No Content-Length: the body is read in chunks and dropped past the cap.
    const chunked = jest.fn(async () => new Response(new Uint8Array(9 * 1024 * 1024), { status: 200, headers: { "content-type": "image/webp" } }));
    expect(await downloadPoster(chunked, FEED_URL, POSTER_PATH)).toBeNull();
    const down = jest.fn(async () => {
      throw new Error("timeout");
    });
    expect(await downloadPoster(down, FEED_URL, POSTER_PATH)).toBeNull();
  });

  test("ELEMENTAL_QA_STUDENT_REMINDER: edition keys or on; unset or off is nowhere", () => {
    const ids = `elemental-2026:${GUILD},elemental-dryrun:${REHEARSAL}`;
    expect(parseQaStudentReminder(undefined, ids)).toEqual({});
    expect(parseQaStudentReminder("off", ids)).toEqual({});
    expect(parseQaStudentReminder("on", ids)).toEqual({ qaStudentReminder: [GUILD, REHEARSAL] });
    expect(parseQaStudentReminder("elemental-2026", ids)).toEqual({ qaStudentReminder: [GUILD] });
    expect(qaStudentReminderOn({ qaStudentReminder: [GUILD] }, GUILD)).toBe(true);
    expect(qaStudentReminderOn({}, GUILD)).toBe(false);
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
    const lines = [
      OWNER_QA.dayPost("fire", [fire()], PAGE_URL),
      OWNER_QA.dayPost(null, [fire()], PAGE_URL),
      OWNER_QA.dayPost("fire", [fire()], PAGE_URL, 5),
      OWNER_QA.soonPost({ ...fire(), meetUrl: MEET }),
      OWNER_QA.nowPost({ ...fire(), meetUrl: MEET }, 5),
      OWNER_QA.nowPost({ ...fire(), meetUrl: MEET }, 0),
    ];
    for (const line of lines) {
      expect(line).not.toMatch(/[—–]/);
      expect(line).not.toContain("น้องๆ");
      expect(line.length).toBeLessThanOrEqual(2000);
    }
    expect(OWNER_QA.soonPost({ ...fire({ name: "**x** @everyone" }), meetUrl: MEET })).toContain("\\*\\*x\\*\\*");
    expect(OWNER_QA.nowPost({ ...fire({ name: "**x** @everyone" }), meetUrl: MEET }, 5)).toContain("\\*\\*x\\*\\*");
  });
});
