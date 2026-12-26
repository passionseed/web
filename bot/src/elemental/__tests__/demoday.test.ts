/** @jest-environment node */

import { DEMO_DAY_FORM_URL, demoDayEdition, inviteText, pollDemoDay, reminderText, reminderWindowOpen, sendDueLetters } from "../features/demoday";

const CH = "111111111111111111";
const U1 = "222222222222222222";
const U2 = "333333333333333333";
const TEAM = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";

function fakeRt(rows: Record<string, unknown>[], claims: Record<string, boolean> = {}) {
  const posts: { channelId: string; body: { content: string; allowed_mentions: { parse: string[]; users?: string[] } } }[] = [];
  const marks: unknown[][] = [];
  const rt = {
    connected: () => true,
    env: { guildIds: ["g1"] },
    settings: { get: async () => ({ edition: "elemental-2026" }) },
    api: {
      rows: async () => rows,
      call: async (fn: string, ...args: unknown[]) => {
        if (fn === "elemental_bot_post_claim") return claims[`${args[1]}|${args[2]}`] ?? true;
        marks.push([fn, ...args]);
        return true;
      },
    },
    client: {
      rest: {
        post: async (route: string, o: { body: (typeof posts)[number]["body"] }) => {
          posts.push({ channelId: route.split("/")[2], body: o.body });
          return { id: "444444444444444444" };
        },
      },
    },
  };
  return { rt, posts, marks };
}

const BKK = (s: string) => new Date(`${s}+07:00`).getTime();

describe("demoday feature", () => {
  it("is off unless ELEMENTAL_DEMO_DAY names an edition", () => {
    expect(demoDayEdition({} as unknown as NodeJS.ProcessEnv)).toBeNull();
    expect(demoDayEdition({ ELEMENTAL_DEMO_DAY: "elemental-2026" } as unknown as NodeJS.ProcessEnv)).toBe("elemental-2026");
  });

  it("opens the reminder window on Thu 10 Dec from 09:00 to 20:00 Bangkok", () => {
    expect(reminderWindowOpen(BKK("2026-12-10T08:59:00"))).toBe(false);
    expect(reminderWindowOpen(BKK("2026-12-10T09:00:00"))).toBe(true);
    expect(reminderWindowOpen(BKK("2026-12-10T19:59:00"))).toBe(true);
    expect(reminderWindowOpen(BKK("2026-12-10T20:00:00"))).toBe(false);
    expect(reminderWindowOpen(BKK("2026-12-11T09:30:00"))).toBe(false);
  });

  it("writes copy with the form link and the deadline, and never @everyone or @here", () => {
    for (const text of [inviteText(), reminderText()]) {
      expect(text).toContain(DEMO_DAY_FORM_URL);
      expect(text).toContain("21:00");
      expect(text).not.toMatch(/@everyone|@here/);
    }
  });

  it("tells the team the dress code in the invite (Angpao, 2026-12-09)", () => {
    expect(inviteText()).toContain("business casual");
    expect(inviteText()).toContain("ชุดนักเรียน");
  });

  it("posts the invite once per invited team, pinging only that team's members", async () => {
    const { rt, posts } = fakeRt([{ team_id: TEAM, channel_id: CH, member_ids: [U1, U2], pending_ids: [U1, U2] }]);
    await pollDemoDay(rt as never, "elemental-2026", BKK("2026-12-09T20:00:00"));
    expect(posts).toHaveLength(1);
    expect(posts[0].channelId).toBe(CH);
    expect(posts[0].body.allowed_mentions).toEqual({ parse: [], users: [U1, U2] });
    expect(posts[0].body.content).toContain(`<@${U1}>`);
    expect(posts[0].body.content).toContain(`<@${U2}>`);
  });

  it("does nothing more when the invite was already claimed", async () => {
    const { rt, posts } = fakeRt([{ team_id: TEAM, channel_id: CH, member_ids: [U1], pending_ids: [U1] }], { [`demo_day_invite|${TEAM}`]: false });
    await pollDemoDay(rt as never, "elemental-2026", BKK("2026-12-09T20:00:00"));
    expect(posts).toHaveLength(0);
  });

  it("in the window, reminds only students who haven't finished, and skips teams where everyone has", async () => {
    const { rt, posts } = fakeRt(
      [
        { team_id: TEAM, channel_id: CH, member_ids: [U1, U2], pending_ids: [U2] },
        { team_id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", channel_id: "555555555555555555", member_ids: [U1], pending_ids: [] },
      ],
      { [`demo_day_invite|${TEAM}`]: false, "demo_day_invite|bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb": false },
    );
    await pollDemoDay(rt as never, "elemental-2026", BKK("2026-12-10T09:05:00"));
    expect(posts).toHaveLength(1);
    expect(posts[0].body.content).toContain(`<@${U2}>`);
    expect(posts[0].body.content).not.toContain(`<@${U1}>`);
    expect(posts[0].body.allowed_mentions).toEqual({ parse: [], users: [U2] });
  });

  it("skips rows with bad ids", async () => {
    const { rt, posts } = fakeRt([{ team_id: "nope", channel_id: CH, member_ids: [], pending_ids: [] }]);
    await pollDemoDay(rt as never, "elemental-2026", BKK("2026-12-09T20:00:00"));
    expect(posts).toHaveLength(0);
  });
});

describe("demoday letters by DM", () => {
  const LID = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
  function letterRt(sendImpl: (o: unknown) => Promise<void>, sendStatus = 200) {
    const calls: { url: string; init?: { method?: string; body?: string } }[] = [];
    const fetchFn = async (url: string, init?: { method?: string; body?: string; headers?: Record<string, string> }) => {
      calls.push({ url, init });
      expect(init?.headers?.["x-elemental-qa-secret"]).toBe("s3cret");
      if (url.endsWith("/letters/due")) return new Response(JSON.stringify({ letters: [{ letterId: LID, version: 2, discordUserId: U1 }] }), { status: 200 });
      if (url.endsWith(`/letters/${LID}/send`)) return new Response(sendStatus === 200 ? new Uint8Array([37, 80, 68, 70]) : null, { status: sendStatus });
      if (url.endsWith(`/letters/${LID}/result`)) return new Response("{}", { status: 200 });
      return new Response(null, { status: 404 });
    };
    const sent: unknown[] = [];
    const rt = {
      env: { qaUrl: "https://web.example/api/hackathon/elemental/owner-qa/feed", qaSecret: "s3cret" },
      client: { users: { fetch: async () => ({ send: async (o: unknown) => { sent.push(o); await sendImpl(o); } }) } },
    };
    return { rt, calls, sent, fetchFn };
  }

  it("DMs a student their own letter as a PDF and records it sent", async () => {
    const { rt, calls, sent, fetchFn } = letterRt(async () => undefined);
    await sendDueLetters(rt as never, { fetch: fetchFn as never, sleep: async () => undefined });
    expect(sent).toHaveLength(1);
    const msg = sent[0] as { content: string; files: { name: string; attachment: Buffer }[] };
    expect(msg.content).not.toMatch(/@everyone|@here/);
    expect(msg.files[0].name).toMatch(/\.pdf$/);
    const result = calls.find((c) => c.url.endsWith("/result"));
    expect(JSON.parse(result!.init!.body!)).toEqual({ version: 2, outcome: "sent" });
  });

  it("records a closed DM and never retries it", async () => {
    const { rt, calls, fetchFn } = letterRt(async () => {
      throw Object.assign(new Error("closed"), { code: 50007 });
    });
    await sendDueLetters(rt as never, { fetch: fetchFn as never, sleep: async () => undefined });
    expect(JSON.parse(calls.find((c) => c.url.endsWith("/result"))!.init!.body!)).toEqual({ version: 2, outcome: "closed" });
  });

  it("sends nothing when another sender already claimed it", async () => {
    const { rt, sent, fetchFn } = letterRt(async () => undefined, 409);
    await sendDueLetters(rt as never, { fetch: fetchFn as never, sleep: async () => undefined });
    expect(sent).toHaveLength(0);
  });

  it("does nothing without the web's address and secret", async () => {
    const { sent, fetchFn } = letterRt(async () => undefined);
    await sendDueLetters({ env: {}, client: {} } as never, { fetch: fetchFn as never, sleep: async () => undefined });
    expect(sent).toHaveLength(0);
  });
});
