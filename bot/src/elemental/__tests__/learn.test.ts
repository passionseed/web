/**
 * @jest-environment node
 */
import type { ElementalRuntime, ElementalSettings } from "../context";
import { parseLearnChannel, parseLearnUrl } from "../env";
import { LEARN_CLAIM_LEASE_SECONDS, buildLearnPost, channelInGuild, createLearnPoller, feature, learnMarker, learnNonce, learnUrl, parseLearnFeed, type LearnFeedSession } from "../features/learn";

// Fixture ids only: no real guild, channel or person.
const GUILD = "100000000000000001";
const REHEARSAL = "100000000000000002";
const GUILD_IDS = `elemental-2026:${GUILD},elemental-dryrun:${REHEARSAL}`;
const LEARN = "300000000000000042";
const BOT = "900000000000000001";
const FEED_URL = "https://web.test/api/hackathon/elemental/sessions/feed";

const session = (over: Partial<LearnFeedSession> = {}): LearnFeedSession => ({
  id: "enlaw-2026-12-06",
  when: "อา. 6 ธ.ค. · 10:30",
  title: "ทอล์กพิเศษจาก EnLAW",
  speaker: "Speaker Org",
  links: [
    { key: "clip-1", kind: "clip", label: "Clip one" },
    { key: "clip-2", kind: "clip", label: "Clip two" },
    { key: "shorts", kind: "shorts", label: "Shorts" },
  ],
  ...over,
});

describe("parseLearnFeed", () => {
  test("keeps well-formed sessions and links, drops the rest", () => {
    const parsed = parseLearnFeed({
      sessions: [
        { id: "ok-1", title: "T", when: "W", speaker: null, links: [{ key: "full", kind: "full", label: "Full" }, { key: "evil", kind: "clip" }, { key: "clip-1", kind: "other" }] },
        { id: "Bad Id", title: "T", links: [] },
        { id: "no-title", links: [] },
        null,
      ],
    });
    expect(parsed).toEqual([{ id: "ok-1", title: "T", when: "W", speaker: null, links: [{ key: "full", kind: "full", label: "Full" }] }]);
    expect(parseLearnFeed({})).toEqual([]);
    expect(parseLearnFeed(null)).toEqual([]);
  });
});

describe("buildLearnPost", () => {
  test("speaker, numbered clips and Shorts, every link through the tracked redirect, marker last", () => {
    const text = buildLearnPost(session())!;
    expect(text.split("\n")).toEqual([
      "**ดูย้อนหลัง: ทอล์กพิเศษจาก EnLAW**",
      "อา. 6 ธ.ค. · 10:30 · โดย Speaker Org",
      "คลิปสั้น:",
      `1. Clip one <${learnUrl("enlaw-2026-12-06", "clip-1")}>`,
      `2. Clip two <${learnUrl("enlaw-2026-12-06", "clip-2")}>`,
      `Shorts: <${learnUrl("enlaw-2026-12-06", "shorts")}>`,
      learnMarker("enlaw-2026-12-06"),
    ]);
    expect(learnUrl("enlaw-2026-12-06", "clip-1")).toBe("https://passionseed.org/hackathon/elemental/go/enlaw-2026-12-06/clip-1?src=discord");
  });

  test("no links: no post; mentions and markdown in feed text are stripped", () => {
    expect(buildLearnPost(session({ links: [] }))).toBeNull();
    const text = buildLearnPost(session({ speaker: "@everyone **x**" }))!;
    expect(text).not.toContain("@");
    expect(text).toContain("โดย everyone x");
  });

  test("stays under Discord's 2000 characters", () => {
    const links = Array.from({ length: 20 }, (_, i) => ({ key: `clip-${i + 1}`, kind: "clip" as const, label: "ก".repeat(100) }));
    expect(buildLearnPost(session({ links }))!.length).toBeLessThanOrEqual(2000);
  });
});

describe("ELEMENTAL_LEARN_CHANNEL", () => {
  test("unset, empty or off: off everywhere", () => {
    expect(parseLearnChannel(undefined, GUILD_IDS)).toEqual({});
    expect(parseLearnChannel("", GUILD_IDS)).toEqual({});
    expect(parseLearnChannel("off", GUILD_IDS)).toEqual({});
  });

  test("edition keys pick servers; on picks all", () => {
    expect(parseLearnChannel("elemental-dryrun", GUILD_IDS)).toEqual({ learnChannel: [REHEARSAL] });
    expect(parseLearnChannel("on", GUILD_IDS).learnChannel?.sort()).toEqual([GUILD, REHEARSAL]);
  });

  test("feed URL: explicit, else the Q&A feed's site", () => {
    expect(parseLearnUrl(FEED_URL, undefined)).toEqual({ learnUrl: FEED_URL });
    expect(parseLearnUrl(undefined, "https://web.test/api/hackathon/elemental/owner-qa/feed")).toEqual({ learnUrl: FEED_URL });
    expect(parseLearnUrl(undefined, undefined)).toEqual({});
  });
});

function runtime(env: Record<string, unknown>, opts: { messages?: unknown[]; claim?: boolean } = {}) {
  const post = jest.fn(async () => ({ id: "500000000000000001" }));
  const patch = jest.fn(async () => ({}));
  const get = jest.fn(async () => opts.messages ?? []);
  const call = jest.fn(async (fn: string) => (fn === "elemental_bot_post_claim" ? opts.claim ?? true : null));
  const fetchFeed = jest.fn(async () => new Response(JSON.stringify({ sessions: [session()] }), { status: 200 }));
  const settings = { guildId: REHEARSAL, edition: "elemental-dryrun", editionKind: "rehearsal", roles: {}, channels: { learn: LEARN } } as unknown as ElementalSettings;
  const rt = {
    // The learn channel is cached as being in the rehearsal server (channelInGuild).
    client: { user: { id: BOT }, rest: { post, patch, get }, channels: { cache: new Map([[LEARN, { guildId: REHEARSAL }]]) } },
    api: { call },
    env: { guildIds: [GUILD, REHEARSAL], databaseUrl: "postgresql://stub", cardUrl: null, cardSecret: null, qaSecret: "s", learnUrl: FEED_URL, ...env },
    settings: { get: async () => settings },
    connected: () => true,
  } as unknown as ElementalRuntime;
  const poller = createLearnPoller(rt, { fetch: fetchFeed as never, sleep: async () => undefined });
  return { rt, poller, post, patch, call, fetchFeed };
}

describe("learn poller", () => {
  test("flag off: nothing read, nothing posted", async () => {
    const { rt, poller, post, fetchFeed, call } = runtime({});
    expect(await poller.tick()).toBe(0);
    expect(fetchFeed).not.toHaveBeenCalled();
    expect(post).not.toHaveBeenCalled();
    expect(call).not.toHaveBeenCalled();
    const log = jest.spyOn(console, "log").mockImplementation(() => undefined);
    expect(feature.start!(rt)).toBeUndefined();
    log.mockRestore();
  });

  test("flag on: claims, then posts once with no mentions", async () => {
    const { poller, post, call } = runtime({ learnChannel: [REHEARSAL] });
    expect(await poller.tick()).toBe(1);
    expect(call).toHaveBeenCalledWith("elemental_bot_post_claim", REHEARSAL, "learn_session", `enlaw-2026-12-06|${LEARN}`, LEARN_CLAIM_LEASE_SECONDS);
    expect(post).toHaveBeenCalledTimes(1);
    const [, options] = post.mock.calls[0] as unknown as [string, { body: { content: string; allowed_mentions: unknown } }];
    expect(options.body.allowed_mentions).toEqual({ parse: [] });
    expect(options.body.content).toBe(buildLearnPost(session()));
  });

  test("already claimed elsewhere: no second post", async () => {
    const { poller, post } = runtime({ learnChannel: [REHEARSAL] }, { claim: false });
    expect(await poller.tick()).toBe(0);
    expect(post).not.toHaveBeenCalled();
  });

  test("its own message is there: edited when the text changed, left alone when not", async () => {
    const old = { id: "600000000000000001", author: { id: BOT }, content: `old text\n${learnMarker("enlaw-2026-12-06")}` };
    const a = runtime({ learnChannel: [REHEARSAL] }, { messages: [old] });
    expect(await a.poller.tick()).toBe(1);
    expect(a.patch).toHaveBeenCalledTimes(1);
    expect(a.post).not.toHaveBeenCalled();

    const same = { ...old, content: buildLearnPost(session()) };
    const b = runtime({ learnChannel: [REHEARSAL] }, { messages: [same] });
    expect(await b.poller.tick()).toBe(0);
    expect(b.patch).not.toHaveBeenCalled();
    expect(b.post).not.toHaveBeenCalled();
  });
});

describe("review fixes (Neon)", () => {
  test("a post too long for Discord drops clips but keeps the marker the bot finds it by", () => {
    const links = Array.from({ length: 20 }, (_, i) => ({ kind: "clip" as const, key: `clip-${i + 1}`, label: "ป้ายยาวมาก ".repeat(20) }));
    const text = buildLearnPost({ id: "long-session", title: "T", when: "ส. 5 ธ.ค.", speaker: null, links } as never);
    expect(text).not.toBeNull();
    expect(text!.length).toBeLessThanOrEqual(2000);
    expect(text!.endsWith(learnMarker("long-session"))).toBe(true);
  });

  test("a channel in another server is refused; the same server is allowed", async () => {
    const rt = { client: { channels: { cache: new Map([["600000000000000001", { guildId: "100000000000000002" }]]) }, rest: { get: jest.fn() } } };
    expect(await channelInGuild(rt as never, "600000000000000001", "100000000000000001")).toBe(false);
    expect(await channelInGuild(rt as never, "600000000000000001", "100000000000000002")).toBe(true);
    const viaRest = { client: { channels: { cache: new Map() }, rest: { get: jest.fn(async () => ({ guild_id: "100000000000000001" })) } } };
    expect(await channelInGuild(viaRest as never, "600000000000000009", "100000000000000001")).toBe(true);
    const down = { client: { channels: { cache: new Map() }, rest: { get: jest.fn(async () => { throw new Error("404"); }) } } };
    expect(await channelInGuild(down as never, "600000000000000009", "100000000000000001")).toBe(false);
  });

  test("the nonce is stable per post and at most 25 characters", () => {
    expect(learnNonce("1", "a|b")).toBe(learnNonce("1", "a|b"));
    expect(learnNonce("1", "a|b")).not.toBe(learnNonce("2", "a|b"));
    expect(learnNonce("1", "a|b").length).toBeLessThanOrEqual(25);
  });
});
