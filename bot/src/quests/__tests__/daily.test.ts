/**
 * @jest-environment node
 */
import { MessageFlags, type Client } from "discord.js";

import { lintText } from "@/lib/marketing/copyRules";

import { QuestDbError, QuestError, type QuestApi } from "../api";
import { DAILY_DM, NUDGE_DM, REVIEW_ALERT, T, dailyLines, renderInbox, renderOutbox } from "../copy";
import { dailySettingFrom, missingFunction, reviewerPingsFrom, socialStep } from "../daily";
import { dailyRows, deliver, type Claimed } from "../outbox";
import { NO_MENTIONS, setCommandIds } from "../ui";
import { bodyText, cardsOf, customIds, viewText } from "../test-helpers/view";
import { TODAY_QUERY, islandTodayUrl } from "../weblink";

const WEB = "https://island.example/shift/island";
const ROLE = "777777777777777777";
const REVIEWER = "888888888888888888";
const SUB = "0f0f0f0f-0000-4000-8000-000000000001";

/** Words a daily DM never says: guilt, counting the reader's days, a question, talking down. */
const BANNED = ["ยังไม่ได้", "พลาด", "เมื่อวาน", "หายไป", "สตรีค", "ติดต่อกัน", "ไหม", "ทำไม", "น้องๆ", "เด็กๆ", "—", "–"];

function fakeClient() {
  const channelSend = jest.fn(async (_payload: unknown) => ({ id: "post-1" }));
  const userSend = jest.fn(async (_payload: unknown) => ({ id: "dm-1" }));
  const client = {
    users: { fetch: jest.fn(async () => ({ send: userSend })) },
    channels: { fetch: jest.fn(async () => ({ isSendable: () => true, send: channelSend })) },
  };
  return { client: client as unknown as Client, channelSend, userSend };
}

function fakeApi(answers: Record<string, unknown> = {}): QuestApi {
  return {
    call: jest.fn(async (fn: string) => {
      const answer = answers[fn];
      if (answer instanceof Error) throw answer;
      return answer ?? null;
    }),
    rows: jest.fn(),
  } as unknown as QuestApi;
}

function claimed(over: Partial<Claimed>): Claimed {
  return { id: "o-1", kind: "daily", params: {}, channel_id: null, dm_user_id: "111", member_user_id: null, peer_user_id: null, attempts: 0, ...over };
}

function sent(send: jest.Mock): { flags: number; allowedMentions: unknown; components: unknown[] } {
  expect(send).toHaveBeenCalledTimes(1);
  return send.mock.calls[0][0];
}

type ButtonJson = { type: number; style?: number; url?: string; label?: string; components?: ButtonJson[] };
function rowsOf(payload: unknown): ButtonJson[][] {
  const card = cardsOf(payload)[0] as unknown as ButtonJson;
  return (card.components ?? []).filter((c) => c.type === 1).map((row) => row.components ?? []);
}

const SAVED = { island: process.env.SHIFT_ISLAND_URL, site: process.env.NEXT_PUBLIC_SITE_URL };
beforeEach(() => {
  process.env.SHIFT_ISLAND_URL = WEB;
});
afterEach(() => {
  if (SAVED.island === undefined) delete process.env.SHIFT_ISLAND_URL;
  else process.env.SHIFT_ISLAND_URL = SAVED.island;
  if (SAVED.site === undefined) delete process.env.NEXT_PUBLIC_SITE_URL;
  else process.env.NEXT_PUBLIC_SITE_URL = SAVED.site;
});

describe("the daily fact DM (20261130120000)", () => {
  it("states island facts only: lanterns, else students active today, a gift, teammates who wrote", () => {
    expect(dailyLines({ lanterns: { lit: 12, target: 32 }, active: 5, gift: true, team: 2 })).toEqual([
      DAILY_DM.lanterns(12, 32),
      DAILY_DM.gift,
      DAILY_DM.team(2),
    ]);
    expect(dailyLines({ active: 5 })).toEqual([DAILY_DM.active(5)]);
    expect(dailyLines({ active: 0 })).toEqual([DAILY_DM.quiet]);
    expect(dailyLines({})).toEqual([DAILY_DM.quiet]);
  });

  it("ignores anything that is not the promised number or flag", () => {
    expect(dailyLines({ lanterns: { lit: 40, target: 32 }, active: "9", gift: "yes", team: 0, name: "ทีม", days: 4 })).toEqual([
      DAILY_DM.quiet,
    ]);
    expect(dailyLines({ lanterns: { lit: 1.5, target: 32 }, active: 3, team: 1.2 })).toEqual([DAILY_DM.active(3)]);
  });

  it("states tonight's update round (20261130140000) only before its own time, and only a real time", () => {
    const until = Date.UTC(2026, 11, 1, 12, 10) / 1000; // 19:10 Bangkok
    const round = { at: "19:10", until };
    const before = until * 1000 - 60_000;
    expect(dailyLines({ active: 4, round, gift: true }, before)).toEqual([DAILY_DM.active(4), DAILY_DM.round("19:10"), DAILY_DM.gift]);
    // A DM sent late (the claim takes it until 21:59): the line is left out.
    expect(dailyLines({ active: 4, round }, until * 1000)).toEqual([DAILY_DM.active(4)]);
    for (const bad of [{ at: "7pm", until }, { at: "19:10" }, { at: "<@1>", until }, { at: "03:00", until }, "19:10", null]) {
      expect(dailyLines({ active: 4, round: bad }, before)).toEqual([DAILY_DM.active(4)]);
    }
  });

  it("states the team's minutes together in voice the day before (20261130150000), only when there were some", () => {
    expect(dailyLines({ active: 2, together: 40 })).toEqual([DAILY_DM.active(2), DAILY_DM.together(40)]);
    for (const bad of [0, -5, 2.5, "40", 5000]) expect(dailyLines({ active: 2, together: bad })).toEqual([DAILY_DM.active(2)]);
    // The one line that may say เมื่อวาน: a positive total, never who was not there.
    expect(DAILY_DM.together(40)).not.toMatch(/[?？]|ยังไม่ได้|พลาด|หายไป/);
  });

  it("asks nothing and carries no guilt, in any of its lines", () => {
    const words = [
      DAILY_DM.title, DAILY_DM.lanterns(1, 32), DAILY_DM.active(3), DAILY_DM.quiet, DAILY_DM.gift, DAILY_DM.team(2), DAILY_DM.why,
      DAILY_DM.round("19:10"),
    ].join("\n");
    expect(words).not.toMatch(/[?？]/);
    for (const banned of BANNED) expect([banned, words.includes(banned)]).toEqual([banned, false]);
    for (const text of [words, REVIEW_ALERT.overdueTitle, REVIEW_ALERT.overdueNote, NUDGE_DM.seen("t"), NUDGE_DM.peer("t")]) {
      expect(lintText(text, "daily", "instagram")).toEqual([]);
    }
  });

  it("is a DM card with the island's today link as its only button, pinging nobody", async () => {
    setCommandIds(new Map([["settings", "888"]]));
    const { client, channelSend, userSend } = fakeClient();
    const api = fakeApi();
    const id = await deliver(client, api, claimed({ params: { active: 4, gift: true } }));
    expect(id).toBe("dm-1");
    expect(channelSend).not.toHaveBeenCalled();
    // Nothing is read at send time: the database queued the facts.
    expect(api.call).not.toHaveBeenCalled();
    const payload = sent(userSend);
    expect(payload.flags).toBe(MessageFlags.IsComponentsV2);
    expect(payload.allowedMentions).toEqual(NO_MENTIONS);
    expect(bodyText(payload)).toBe(
      `### ${DAILY_DM.title}\n${DAILY_DM.active(4)}\n${DAILY_DM.gift}\n-# ${DAILY_DM.why}\n-# ${T.dmNoReplies}`,
    );
    expect(rowsOf(payload)).toEqual([[{ type: 2, style: 5, url: `${WEB}?${TODAY_QUERY}`, label: "🌐 เปิดเกาะ" }]]);
    expect(customIds(payload)).toEqual([]);
    expect(viewText(payload)).not.toMatch(/[?？]/);
  });

  it("fails permanently without an island address, and is never a channel post", async () => {
    delete process.env.SHIFT_ISLAND_URL;
    delete process.env.NEXT_PUBLIC_SITE_URL;
    expect(() => dailyRows()).toThrow("no island address");
    const { client, userSend } = fakeClient();
    await expect(deliver(client, fakeApi(), claimed({}))).rejects.toMatchObject({ permanent: true });
    expect(userSend).not.toHaveBeenCalled();
    process.env.SHIFT_ISLAND_URL = WEB;
    const other = fakeClient();
    await expect(deliver(other.client, fakeApi(), claimed({ channel_id: "900", dm_user_id: null }))).rejects.toMatchObject({ permanent: true });
    expect(other.channelSend).not.toHaveBeenCalled();
  });

  it("links to the island with ?do=today&src=reminder, never when the address already has a query", () => {
    expect(islandTodayUrl({ SHIFT_ISLAND_URL: WEB } as unknown as NodeJS.ProcessEnv)).toBe(`${WEB}?do=today&src=reminder`);
    expect(islandTodayUrl({ SHIFT_ISLAND_URL: `${WEB}?x=1` } as unknown as NodeJS.ProcessEnv)).toBeNull();
    expect(islandTodayUrl({} as unknown as NodeJS.ProcessEnv)).toBeNull();
  });

  it("reads the /settings state, and nothing for staff or a bad shape", () => {
    expect(dailySettingFrom({ enabled: true, dm: true, hour: 19 })).toEqual({ enabled: true, dm: true, hour: 19 });
    expect(dailySettingFrom({ enabled: false, dm: false, hour: 99 })).toEqual({ enabled: false, dm: false, hour: null });
    expect(dailySettingFrom({ enabled: true, dm: null, hour: 19 })).toBeNull();
    expect(dailySettingFrom(null)).toBeNull();
  });
});

describe("reviewer alerts (20261130120000)", () => {
  it("review_needed pings the reviewer role and the reviewers read at send time, and links the web review page", async () => {
    const { client, channelSend } = fakeClient();
    const api = fakeApi({ shift_quest_reviewer_pings: { role_id: ROLE, user_ids: [REVIEWER, "not-an-id"] } });
    await deliver(
      client,
      api,
      claimed({ kind: "review_needed", channel_id: "900", dm_user_id: null, member_user_id: "111", params: { title: "เควสต์", revision: 1, submission_id: SUB } }),
    );
    const payload = sent(channelSend);
    expect(payload.allowedMentions).toEqual({ users: [REVIEWER], roles: [ROLE], parse: [] });
    const body = bodyText(payload);
    expect(body).toContain(`<@&${ROLE}> <@${REVIEWER}>`);
    // Never the student it is about.
    expect(body).not.toContain("<@111>");
    expect(rowsOf(payload)).toEqual([[{ type: 2, style: 5, url: `${WEB}/review/${SUB}`, label: "🌐 ดูงานบนเว็บ" }]]);
  });

  it("still posts, pinging nobody, when the pings cannot be read", async () => {
    const { client, channelSend } = fakeClient();
    const api = fakeApi({ shift_quest_reviewer_pings: new QuestDbError("shift_quest_reviewer_pings", "42883") });
    await deliver(client, api, claimed({ kind: "review_needed", channel_id: "900", dm_user_id: null, params: { title: "เควสต์", revision: 2 } }));
    const payload = sent(channelSend);
    expect(payload.allowedMentions).toEqual({ users: [], parse: [] });
    expect(bodyText(payload)).not.toContain("<@");
  });

  it("the 09:00 post lists titles with web links and days waiting, never a student, and pings the reviewers", async () => {
    const { client, channelSend } = fakeClient();
    const api = fakeApi({ shift_quest_reviewer_pings: { role_id: null, user_ids: [REVIEWER] } });
    await deliver(
      client,
      api,
      claimed({
        kind: "review_overdue",
        channel_id: "900",
        dm_user_id: null,
        params: { total: 12, items: [{ submission_id: SUB, title: "ร้าน **ขนม**", days: 3 }, { submission_id: "bad", title: "อีกงาน", days: 1 }] },
      }),
    );
    const payload = sent(channelSend);
    expect(payload.allowedMentions).toEqual({ users: [REVIEWER], parse: [] });
    const body = bodyText(payload);
    expect(body).toContain(REVIEW_ALERT.overdueTitle);
    expect(body).toContain(REVIEW_ALERT.overdueCount(12));
    expect(body).toContain(`](${WEB}/review/${SUB}) · รอ 3 วัน`);
    expect(body).toContain("• **อีกงาน** · รอ 1 วัน");
    expect(body).toContain(REVIEW_ALERT.overdueMore(10));
    expect(body).toContain(`<@${REVIEWER}>`);
  });

  it("never lets a title carry a masked link into the staff channel", async () => {
    const { client, channelSend } = fakeClient();
    const api = fakeApi({ shift_quest_reviewer_pings: { role_id: null, user_ids: [] } });
    const crafted = [
      "x](https://evil.example/login) [y",
      "https://a.example/[ตรวจงาน](https://evil.example)",
      "\\[ตรวจงาน](https://evil.example)",
    ];
    await deliver(
      client,
      api,
      claimed({
        kind: "review_overdue",
        channel_id: "900",
        dm_user_id: null,
        params: { total: 3, items: crafted.map((title, n) => ({ submission_id: n === 0 ? SUB : `bad${n}`, title, days: 2 })) },
      }),
    );
    const body = bodyText(sent(channelSend));
    // The only link is the team's own, with its own text.
    expect(body.match(/\]\(/g)).toHaveLength(1);
    expect(body).toContain(`· [เปิด](${WEB}/review/${SUB}) · รอ 2 วัน`);
    expect(body).not.toMatch(/\[[^\]]*\]\(https:\/\/evil/);
    expect(body).toContain("\uff3bตรวจงาน\uff3d");
  });

  it("keeps a review card's title out of any link too", () => {
    const view = renderOutbox("review_needed", { title: "[ตรวจ](https://evil.example)", revision: 1 }, null, "900");
    expect(view?.body).not.toContain("[ตรวจ](");
    expect(REVIEW_ALERT.overdueItem("a [b] c", 1, null)).toBe("• **a \uff3bb\uff3d c** · รอ 1 วัน");
    expect(REVIEW_ALERT.overdueItem("งาน", 4, "https://x.example/review/1")).toBe("• **งาน** · [เปิด](https://x.example/review/1) · รอ 4 วัน");
  });

  it("keeps only snowflakes, at most 10", () => {
    const many = Array.from({ length: 12 }, (_, n) => `1000000000000000${String(n).padStart(2, "0")}`);
    expect(reviewerPingsFrom({ role_id: "x", user_ids: [...many, 5, "a"] })).toEqual({ roleId: null, userIds: many.slice(0, 10) });
    expect(reviewerPingsFrom(null)).toEqual({ roleId: null, userIds: [] });
  });
});

describe("notices: a mentor saw it, a peer checked it (20261130120000)", () => {
  it("the update DM names the quest, never the mentor or the peer", () => {
    expect(renderOutbox("nudge", { notice: "review_seen", title: "เควสต์" }, "111", null)).toMatchObject({
      title: NUDGE_DM.seenTitle,
      body: NUDGE_DM.seen("เควสต์"),
    });
    expect(renderOutbox("nudge", { notice: "peer_checked", title: "เควสต์" }, "111", null)).toMatchObject({
      title: NUDGE_DM.peerTitle,
      body: NUDGE_DM.peer("เควสต์"),
    });
    expect(renderOutbox("nudge", { notice: "peer_checked" }, "111", null)).toMatchObject({ title: T.dmNudgeTitle });
    expect(renderInbox("review_seen", { title: "เควสต์" })).toContain("เควสต์");
    expect(renderInbox("peer_checked", { title: "เควสต์" })).toContain("เควสต์");
  });
});

describe("the minute step", () => {
  it("calls both queues, skips a database without them, and logs a failure once per cause", async () => {
    const log = jest.fn();
    let answer: unknown = 0;
    const api = {
      call: jest.fn(async () => {
        if (answer instanceof Error) throw answer;
        return answer;
      }),
      rows: jest.fn(),
    } as unknown as QuestApi;
    const step = socialStep(api, log);
    await step();
    expect((api.call as jest.Mock).mock.calls).toEqual([["shift_quest_enqueue_daily"], ["shift_quest_enqueue_review_overdue"]]);
    answer = new QuestDbError("shift_quest_enqueue_daily", "42883");
    await step();
    expect(log).not.toHaveBeenCalled();
    answer = new QuestDbError("shift_quest_enqueue_daily", "08006");
    await step();
    await step();
    expect(log).toHaveBeenCalledTimes(1);
    expect(log.mock.calls[0][0]).toContain("SQLSTATE 08006");
    answer = new QuestError("not_authorized");
    await step();
    expect(log).toHaveBeenCalledTimes(2);
    expect(missingFunction(new QuestDbError("f", "42883"))).toBe(true);
    expect(missingFunction(new QuestDbError("f", "08006"))).toBe(false);
  });
});
