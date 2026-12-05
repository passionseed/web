/**
 * @jest-environment node
 */
import type { Client } from "discord.js";

import { parseMentorDoor, type MentorDoor } from "../../../../lib/elemental/core/mentor";
import { ElementalDbError, ElementalError, type ElementalApi } from "../api";
import { acknowledge, type ElCtx, type ElementalRuntime } from "../context";
import { MENTOR, MENTOR_STAFF } from "../copy/mentor";
import {
  ACTIONS,
  DOOR_URL,
  FN,
  MENU_OPTIONS,
  doorView,
  feature,
  mentorTotalsText,
  pollOnce,
  postNudges,
  postUpdates,
  spreadSlots,
  updateText,
} from "../features/mentor";
import { createRuntime } from "../index";
import { registry } from "../registry";

// Fixture ids only: no real guild, user, channel, mentor or school.
const GUILD = "100000000000000001";
const CHANNEL = "300000000000000001";
const CHANNEL_2 = "300000000000000002";
const USER = "200000000000000001";
const TEAM = "00000000-0000-4000-8000-00000000f001";
const TEAM_2 = "00000000-0000-4000-8000-00000000a001";
const OWNER = "00000000-0000-4000-8000-0000000000a1";
const PLAIN = "00000000-0000-4000-8000-0000000000b1";
const BOOKING = "00000000-0000-4000-8000-0000000000c1";
const ENV = { guildIds: [GUILD], databaseUrl: "postgresql://stub:stub@127.0.0.1:5432/postgres", cardUrl: null, cardSecret: null };

const at = (bkk: string) => new Date(`${bkk}:00+07:00`).toISOString();

function door(over: Partial<Record<string, unknown>> = {}): MentorDoor {
  const d = parseMentorDoor({
    team: { team_id: TEAM, slot: 7, element: "fire", project_name: "Canteen Map" },
    confirmed: 1,
    pending: 0,
    open_limit: 2,
    can_book: true,
    bookings: [{ booking_id: BOOKING, mentor_id: PLAIN, mentor_name: "Plain Mentor", slot: at("2026-12-08T10:00"), status: "confirmed", room: 2 }],
    mentors: [
      { mentor_id: OWNER, name: "Fire Owner", title: "Engineer", org: "Test Org", element: "fire", owner: true },
      { mentor_id: PLAIN, name: "Plain Mentor", title: "", org: "", element: null, owner: false },
    ],
    slots: [
      { mentor_id: OWNER, slot: at("2026-12-07T14:00"), owner: true },
      { mentor_id: OWNER, slot: at("2026-12-07T14:30"), owner: true },
      { mentor_id: PLAIN, slot: at("2026-12-09T09:00"), owner: false },
    ],
    ...over,
  });
  if (!d) throw new Error("fixture");
  return d;
}

describe("the door", () => {
  test("shows the count, the team's talks, owners first then others, and the web page", () => {
    const view = doorView(door());
    expect(view.content).toContain(MENTOR.count(1));
    expect(view.content).toContain("Plain Mentor");
    expect(view.content).toContain("ห้อง 2");
    expect(view.content).toContain(DOOR_URL);
    expect(view.components).toHaveLength(2);
    const [owners, others] = view.components.map((r) => r.components[0] as { custom_id: string; placeholder: string; options: { value: string; label: string }[] });
    expect(owners.custom_id).toBe(`el|${ACTIONS.book}|owner`);
    expect(owners.placeholder).toContain("ไฟ");
    expect(owners.options.map((o) => o.value)).toEqual([`${OWNER}|${at("2026-12-07T14:00")}`, `${OWNER}|${at("2026-12-07T14:30")}`]);
    expect(owners.options[0].label).toBe("จ. 7 ธ.ค. 14:00 · Fire Owner");
    expect(others.options.map((o) => o.value)).toEqual([`${PLAIN}|${at("2026-12-09T09:00")}`]);
  });

  test("at the limit or with nothing open, no menu", () => {
    expect(doorView(door({ can_book: false })).components).toHaveLength(0);
    expect(doorView(door({ can_book: false })).content).toContain(MENTOR.atLimit(2));
    expect(doorView(door({ slots: [] })).content).toContain(MENTOR.none);
  });

  test("a menu holds at most 25 times, spread over mentors, in time order", () => {
    const many = Array.from({ length: 40 }, (_, k) => ({ mentorId: OWNER, slot: new Date(Date.UTC(2026, 11, 6, 2) + k * 1_800_000).toISOString(), owner: false }));
    const one = { mentorId: PLAIN, slot: new Date(Date.UTC(2026, 11, 9, 13)).toISOString(), owner: false };
    const picked = spreadSlots([...many, one]);
    expect(picked).toHaveLength(MENU_OPTIONS);
    expect(picked).toContainEqual(one);
    expect(picked.map((s) => s.slot)).toEqual([...picked.map((s) => s.slot)].sort());
  });

  test("/mentor is registered, guild-only, and the select action is wired", () => {
    const reg = registry();
    expect(reg.commands.find((c) => c.name === "mentor")).toBeTruthy();
    expect(reg.commandHandlers.has("mentor")).toBe(true);
    expect(reg.actions.has(ACTIONS.book)).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// Booking from the menu
// ---------------------------------------------------------------------------

/** A select-menu interaction, acknowledged as the wrapper does for this action ("update"). */
async function selectInteraction(value: string) {
  const i = {
    deferred: false,
    replied: false,
    deferUpdate: jest.fn(async () => {
      i.deferred = true;
    }),
    values: [value],
    isStringSelectMenu: () => true,
    isMessageComponent: () => true,
    isModalSubmit: () => false,
    editReply: jest.fn(async () => undefined),
    followUp: jest.fn(async () => undefined),
    reply: jest.fn(async () => undefined),
  };
  await acknowledge(i as never, "update");
  return i;
}

function ctxWith(call: ElementalApi["call"], post = jest.fn(async () => ({ id: "500000000000000001" }))): { ctx: ElCtx; post: jest.Mock } {
  const api: ElementalApi = { call, rows: jest.fn(async () => []) as ElementalApi["rows"] };
  const rt = createRuntime({ client: { rest: { post } } as unknown as Client, api, env: ENV });
  const ctx = { rt, api, guildId: GUILD, userId: USER, channelId: CHANNEL, memberRoleIds: [], settings: {} } as unknown as ElCtx;
  return { ctx, post };
}

describe("booking", () => {
  const run = feature.actions![ACTIONS.book].run;
  const value = `${OWNER}|${at("2026-12-07T14:00")}`;

  test("books for the team with the picked time, answers the booker, tells the channel without a ping", async () => {
    const call = jest.fn(async () => ({ booking_id: BOOKING, mentor_name: "Fire Owner", slot: at("2026-12-07T14:00"), already: false }));
    const { ctx, post } = ctxWith(call as unknown as ElementalApi["call"]);
    const i = await selectInteraction(value);
    await run(i as never, ctx, ["owner"]);
    expect(call).toHaveBeenCalledWith(FN.book, GUILD, CHANNEL, USER, OWNER, at("2026-12-07T14:00"));
    expect(i.editReply).toHaveBeenCalledWith(expect.objectContaining({ content: MENTOR.booked(at("2026-12-07T14:00"), "Fire Owner"), components: [] }));
    expect(post).toHaveBeenCalledTimes(1);
    const body = (post.mock.calls[0] as unknown as [string, { body: { content: string; allowed_mentions: unknown } }])[1].body;
    expect(body.content).toBe(MENTOR.bookedPost(USER, at("2026-12-07T14:00"), "Fire Owner"));
    expect(body.allowed_mentions).toEqual({ parse: [] });
  });

  test("a refusal from SQL becomes its line, privately, and nothing is posted", async () => {
    const call = jest.fn(async () => {
      throw new ElementalError("slot_taken");
    });
    const { ctx, post } = ctxWith(call as unknown as ElementalApi["call"]);
    const i = await selectInteraction(value);
    await run(i as never, ctx, ["owner"]);
    expect(i.followUp).toHaveBeenCalledWith(expect.objectContaining({ content: MENTOR.errors.slot_taken }));
    expect(post).not.toHaveBeenCalled();
  });

  test("a forged value never reaches the database", async () => {
    const call = jest.fn();
    const { ctx } = ctxWith(call as unknown as ElementalApi["call"]);
    const i = await selectInteraction("not-a-slot");
    await run(i as never, ctx, ["owner"]);
    expect(call).not.toHaveBeenCalled();
    expect(i.followUp).toHaveBeenCalledWith(expect.objectContaining({ content: MENTOR.errors.bad_slot }));
  });
});

// ---------------------------------------------------------------------------
// Team channel posts and nudges
// ---------------------------------------------------------------------------

function pollDb(rows: Record<string, unknown[]>) {
  const posts = new Map<string, string>();
  const call = jest.fn(async (fn: string, ...args: unknown[]) => {
    if (fn === "elemental_bot_settings_get") return { guild_id: GUILD, edition: "elemental-2026" };
    if (fn === "elemental_bot_post_claim") {
      const key = `${args[1]}|${args[2]}`;
      if (posts.has(key) && posts.get(key) !== "failed") return false;
      posts.set(key, "claimed");
      return true;
    }
    if (fn === "elemental_bot_post_mark") {
      posts.set(`${args[1]}|${args[2]}`, String(args[3]));
      return true;
    }
    throw new Error(`unexpected ${fn}`);
  });
  const rowsFn = jest.fn(async (fn: string) => rows[fn] ?? []);
  return { api: { call, rows: rowsFn } as unknown as ElementalApi, posts, call, rowsFn };
}

function runtime(api: ElementalApi, post = jest.fn(async () => ({ id: "500000000000000001" }))): { rt: ElementalRuntime; post: jest.Mock } {
  return { rt: createRuntime({ client: { rest: { post } } as unknown as Client, api, env: ENV }), post };
}

const noSleep = async () => undefined;

describe("team channel posts", () => {
  const updates = [
    { kind: "yes", booking_id: BOOKING, team_id: TEAM, channel_id: CHANNEL, slot: new Date(at("2026-12-07T14:00")), mentor_name: "Fire Owner", room: 1 },
    { kind: "remind", booking_id: BOOKING, team_id: TEAM, channel_id: CHANNEL, slot: at("2026-12-07T14:00"), mentor_name: "Fire Owner", room: 1 },
    { kind: "no", booking_id: "00000000-0000-4000-8000-0000000000c2", team_id: TEAM_2, channel_id: CHANNEL_2, slot: at("2026-12-08T10:00"), mentor_name: "Plain", room: null },
    { kind: "party", booking_id: BOOKING, channel_id: CHANNEL, slot: at("2026-12-08T10:00") },
  ];

  test("each due post goes to its team channel once, claimed and marked", async () => {
    const db = pollDb({ [FN.updates]: updates });
    const { rt, post } = runtime(db.api);
    expect(await postUpdates(rt, GUILD, noSleep)).toBe(3);
    const sent = post.mock.calls.map((c) => c as unknown as [string, { body: { content: string } }]);
    expect(sent.map(([route]) => route)).toEqual([`/channels/${CHANNEL}/messages`, `/channels/${CHANNEL}/messages`, `/channels/${CHANNEL_2}/messages`]);
    expect(sent[0][1].body.content).toContain("ตอบรับนัด");
    expect(sent[0][1].body.content).toContain("ห้อง Discord ที่ 1");
    expect(sent[1][1].body.content).toContain("⏰");
    expect(db.posts.get(`mentor_yes|${BOOKING}`)).toBe("sent");
    // Again: everything is claimed already.
    expect(await postUpdates(rt, GUILD, noSleep)).toBe(0);
    expect(post).toHaveBeenCalledTimes(3);
  });

  test("a post Discord refuses is marked failed, so the next pass retries it", async () => {
    const db = pollDb({ [FN.updates]: [updates[0]] });
    const failing = jest.fn(async () => {
      throw Object.assign(new Error("Forbidden"), { status: 403 });
    });
    const { rt } = runtime(db.api, failing);
    expect(await postUpdates(rt, GUILD, noSleep)).toBe(0);
    expect(db.posts.get(`mentor_yes|${BOOKING}`)).toBe("failed");
  });

  test("the nudge goes out on 7 and 8 Dec from 18:00 Bangkok only, once per team per day", async () => {
    const db = pollDb({ [FN.nudge]: [{ team_id: TEAM, channel_id: CHANNEL, confirmed: 1 }, { team_id: "bad", channel_id: CHANNEL_2, confirmed: 0 }] });
    const { rt, post } = runtime(db.api);
    expect(await postNudges(rt, GUILD, Date.parse("2026-12-07T17:59:00+07:00"), noSleep)).toBe(0);
    expect(await postNudges(rt, GUILD, Date.parse("2026-12-06T18:30:00+07:00"), noSleep)).toBe(0);
    expect(await postNudges(rt, GUILD, Date.parse("2026-12-07T21:00:00+07:00"), noSleep)).toBe(0);
    expect(await postNudges(rt, GUILD, Date.parse("2026-12-07T18:00:00+07:00"), noSleep)).toBe(1);
    expect(await postNudges(rt, GUILD, Date.parse("2026-12-07T18:01:00+07:00"), noSleep)).toBe(0);
    expect(await postNudges(rt, GUILD, Date.parse("2026-12-08T18:05:00+07:00"), noSleep)).toBe(1);
    expect(db.posts.get(`mentor_nudge|2026-12-07|${TEAM}`)).toBe("sent");
    const content = (post.mock.calls[0] as unknown as [string, { body: { content: string } }])[1].body.content;
    expect(content).toBe(MENTOR.nudgePost(1));
    expect(content).toContain("/mentor");
  });

  test("before the migration, the poller says so and backs off instead of failing", async () => {
    const api = {
      call: jest.fn(async () => ({ guild_id: GUILD, edition: "elemental-2026" })),
      rows: jest.fn(async () => {
        throw new ElementalDbError(FN.updates, "42883");
      }),
    } as unknown as ElementalApi;
    const { rt } = runtime(api);
    const log = jest.spyOn(console, "error").mockImplementation(() => undefined);
    expect(await pollOnce(rt, Date.now(), noSleep)).toBe(false);
    log.mockRestore();
  });
});

describe("copy", () => {
  test("no em dashes and no student-facing English slip in the Thai lines", () => {
    const lines = [
      MENTOR.description,
      MENTOR.how,
      MENTOR.none,
      MENTOR.atLimit(2),
      MENTOR.nudgePost(0),
      MENTOR.booked(at("2026-12-07T14:00"), "A"),
      MENTOR.bookedPost(USER, at("2026-12-07T14:00"), "A"),
      updateText({ kind: "yes", booking_id: BOOKING, channel_id: CHANNEL, slot: at("2026-12-07T14:00"), mentor_name: "A", room: null }),
      updateText({ kind: "no", booking_id: BOOKING, channel_id: CHANNEL, slot: at("2026-12-07T14:00"), mentor_name: "A", room: null }),
      updateText({ kind: "remind", booking_id: BOOKING, channel_id: CHANNEL, slot: at("2026-12-07T14:00"), mentor_name: "A", room: 3 }),
      ...Object.values(MENTOR.errors),
    ];
    for (const line of lines) {
      expect(line).not.toMatch(/[—–]/);
      expect(line).not.toContain("น้องๆ");
    }
    expect(MENTOR.description.length).toBeLessThanOrEqual(100);
  });

  test("a mentor name can't inject markdown or mentions into the channel post", () => {
    expect(MENTOR.yesPost(at("2026-12-07T14:00"), "**x** @everyone", null)).toContain("\\*\\*x\\*\\*");
  });
});

describe("staff totals", () => {
  test("accepted talks per team, the share with 2 or more, and the cancel rate", async () => {
    const api = {
      call: jest.fn(async () => ({ teams: 4, confirmed: 6, pending: 2, cancelled: 2, zero: 1, one: 1, two_plus: 2, mentors: 5, open_slots: 30 })),
    } as unknown as ElementalApi;
    const text = await mentorTotalsText(api, GUILD);
    expect(text).toContain("accepted 6 (1.5 per team)");
    expect(text).toContain("teams with 2+: 2/4 (50%)");
    expect(text).toContain("cancelled 2 (20% of bookings)");
  });

  test("a failure reads as unavailable, never as an error to staff", async () => {
    const api = { call: jest.fn(async () => Promise.reject(new ElementalDbError(FN.totals, "42883"))) } as unknown as ElementalApi;
    const log = jest.spyOn(console, "error").mockImplementation(() => undefined);
    expect(await mentorTotalsText(api, GUILD)).toBe(MENTOR_STAFF.unavailable);
    log.mockRestore();
  });
});
