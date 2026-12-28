/**
 * @jest-environment node
 */
import { handleElementalInteraction } from "../index";
import type { ElementalRuntime } from "../context";
import { NOTE_MAX, noteLine } from "../copy/mentordm";
import {
  FNS,
  KINDS,
  asDue,
  boardUrl,
  dmBody,
  feature,
  handleMentorDmButton,
  mentorDmOn,
  sendDue,
  type DmBody,
  type DmButton,
  type MentorDmPorts,
} from "../features/mentordm";

const G = "800000000000000001";
const MENTOR = "900000000000000098";
const STUDENTS = ["900000000000000061", "900000000000000062", "900000000000000063"];
const VOICE = "700000000000000099";
const B1 = "11111111-1111-4111-8111-111111111111";
const B2 = "22222222-2222-4222-8222-222222222222";

function row(over: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    kind: "brief",
    booking_id: B1,
    mentor_discord_id: MENTOR,
    slot: new Date("2026-12-08T07:00:00Z"),
    duration_minutes: 30,
    notes: "pitch feedback",
    room: 2,
    team_slot: 7,
    element: "fire",
    project_name: "Ember Lab",
    voice_channel_id: VOICE,
    member_ids: STUDENTS,
    ...over,
  };
}

const noSleep = async () => undefined;

describe("mentor DM flag", () => {
  test("off unless ELEMENTAL_MENTOR_DM=on", () => {
    expect(mentorDmOn({} as unknown as NodeJS.ProcessEnv)).toBe(false);
    expect(mentorDmOn({ ELEMENTAL_MENTOR_DM: "off" } as unknown as NodeJS.ProcessEnv)).toBe(false);
    expect(mentorDmOn({ ELEMENTAL_MENTOR_DM: "1" } as unknown as NodeJS.ProcessEnv)).toBe(false);
    expect(mentorDmOn({ ELEMENTAL_MENTOR_DM: " on " } as unknown as NodeJS.ProcessEnv)).toBe(true);
  });

  test("feature does not start while the flag is off", () => {
    const before = process.env.ELEMENTAL_MENTOR_DM;
    delete process.env.ELEMENTAL_MENTOR_DM;
    const rt = { api: { rows: jest.fn(), call: jest.fn() } } as unknown as ElementalRuntime;
    expect(feature.start?.(rt)).toBeUndefined();
    if (before !== undefined) process.env.ELEMENTAL_MENTOR_DM = before;
  });
});

describe("message content", () => {
  test("brief: team, rooms, note, members as mentions, board link, no pings", () => {
    const d = asDue(row())!;
    const body = dmBody(d, G);
    expect(body.allowed_mentions).toEqual({ parse: [] });
    expect(body.components).toEqual([]);
    expect(body.content).toContain("ทีม 07");
    expect(body.content).toContain("Ember Lab");
    expect(body.content).toContain(`<#${VOICE}>`);
    expect(body.content).toContain("ห้อง Discord ที่ 2");
    expect(body.content).toContain("pitch feedback");
    expect(body.content).toContain("สมาชิก 3 คน");
    for (const id of STUDENTS) expect(body.content).toContain(`<@${id}>`);
    expect(body.content).toContain(boardUrl(B1));
    expect(boardUrl(B1)).toBe(`https://passionseed.org/hackathon/mentor/team-board/${B1}`);
    expect(body.content).not.toMatch(/—/);
    expect(body.content.length).toBeLessThanOrEqual(2000);
  });

  test("ask: team, time, note and two buttons carrying guild, booking and answer", () => {
    const body = dmBody(asDue(row({ kind: "ask", room: null }))!, G);
    expect(body.content).toContain("pitch feedback");
    expect(body.content).toContain("30 นาที");
    expect(body.content).not.toMatch(/<@\d/);
    const ids = (body.components[0].components as { custom_id: string }[]).map((c) => c.custom_id);
    expect(ids).toEqual([`el|mdm|${G}|${B1}|yes`, `el|mdm|${G}|${B1}|no`]);
    expect(body.allowed_mentions).toEqual({ parse: [] });
    expect(body.content).not.toMatch(/—/);
  });

  test("a student note is one inert line: no pings, no raw ids, capped", () => {
    expect(noteLine("hi @everyone <@900000000000000061>\nline2 900000000000000062 **bold**")).toBe(
      "hi @\u200beveryone @ line2 # \\*\\*bold\\*\\*"
    );
    expect([...noteLine("ก".repeat(1000))].length).toBeLessThanOrEqual(NOTE_MAX + 1);
  });

  test("stays under 2000 characters with a long note, name and many members", () => {
    const many = Array.from({ length: 40 }, (_, k) => `9000000000000001${String(k).padStart(2, "0")}`);
    const body = dmBody(asDue(row({ notes: "x".repeat(5000), project_name: "y".repeat(500), member_ids: many }))!, G);
    expect(body.content.length).toBeLessThanOrEqual(2000);
  });

  test("rows without a mentor Discord id, a bad kind or a bad booking id are dropped", () => {
    expect(asDue(row({ mentor_discord_id: null }))).toBeNull();
    expect(asDue(row({ mentor_discord_id: "" }))).toBeNull();
    expect(asDue(row({ mentor_discord_id: "not-an-id" }))).toBeNull();
    expect(asDue(row({ kind: "remind" }))).toBeNull();
    expect(asDue(row({ booking_id: "x" }))).toBeNull();
    expect(asDue(row({ member_ids: ["bad", STUDENTS[0]] }))!.members).toEqual([STUDENTS[0]]);
  });
});

function ports(rows: Record<string, unknown>[], opts: { claim?: (k: string, key: string) => boolean; send?: (u: string, b: DmBody) => Promise<string | null> } = {}) {
  const sent: { to: string; body: DmBody }[] = [];
  const marks: unknown[][] = [];
  const claims: string[] = [];
  const p: MentorDmPorts = {
    due: jest.fn(async () => rows),
    claim: jest.fn(async (_g, k, key) => {
      claims.push(`${k}|${key}`);
      return opts.claim ? opts.claim(k, key) : true;
    }),
    mark: jest.fn(async (...args) => {
      marks.push(args);
      return true;
    }),
    send: jest.fn(async (to, body) => {
      sent.push({ to, body });
      return opts.send ? opts.send(to, body) : "600000000000000001";
    }),
  };
  return { p, sent, marks, claims };
}

describe("sending", () => {
  test("claims before sending, sends only to the booking's mentor, marks sent", async () => {
    const x = ports([row(), row({ kind: "ask", booking_id: B2 })]);
    const r = await sendDue(x.p, G, noSleep);
    expect(r).toEqual({ sent: 2, closed: 0, failed: 0, paused: false });
    expect(x.claims).toEqual([`${KINDS.brief}|${B1}`, `${KINDS.ask}|${B2}`]);
    expect(x.sent.map((s) => s.to)).toEqual([MENTOR, MENTOR]);
    for (const s of x.sent) expect(STUDENTS).not.toContain(s.to);
    expect(x.marks).toEqual([
      [G, KINDS.brief, B1, "sent", "600000000000000001"],
      [G, KINDS.ask, B2, "sent", "600000000000000001"],
    ]);
  });

  test("claim once: a row already claimed is never sent", async () => {
    const x = ports([row()], { claim: () => false });
    await sendDue(x.p, G, noSleep);
    expect(x.p.send).not.toHaveBeenCalled();
    expect(x.p.mark).not.toHaveBeenCalled();
  });

  test("skips silently when the mentor has no Discord id", async () => {
    const x = ports([row({ mentor_discord_id: null })]);
    const r = await sendDue(x.p, G, noSleep);
    expect(r.sent).toBe(0);
    expect(x.p.claim).not.toHaveBeenCalled();
    expect(x.p.send).not.toHaveBeenCalled();
  });

  test("DMs closed: marked done, never retried; a rate limit fails the claim and stops the pass", async () => {
    const closed = ports([row()], { send: async () => Promise.reject(Object.assign(new Error("x"), { code: 50007 })) });
    expect(await sendDue(closed.p, G, noSleep)).toEqual({ sent: 0, closed: 1, failed: 0, paused: false });
    expect(closed.marks[0]).toEqual([G, KINDS.brief, B1, "sent", null]);

    const limited = ports([row(), row({ booking_id: B2 })], { send: async () => Promise.reject(Object.assign(new Error("x"), { status: 429 })) });
    const warn = jest.spyOn(console, "warn").mockImplementation(() => undefined);
    expect(await sendDue(limited.p, G, noSleep)).toEqual({ sent: 0, closed: 0, failed: 1, paused: true });
    warn.mockRestore();
    expect(limited.marks).toEqual([[G, KINDS.brief, B1, "failed", null]]);
    expect(limited.p.send).toHaveBeenCalledTimes(1);
  });
});

function button(customId: string, clicker = MENTOR) {
  const calls = { deferUpdate: 0, edits: [] as { content?: string; components?: unknown[] }[], followUps: [] as { content?: string }[] };
  const i = {
    customId,
    user: { id: clicker },
    message: { content: "📩 request" },
    deferUpdate: jest.fn(async () => {
      calls.deferUpdate += 1;
    }),
    editReply: jest.fn(async (x: { content?: string; components?: unknown[] }) => {
      calls.edits.push(x);
    }),
    followUp: jest.fn(async (x: { content?: string }) => {
      calls.followUps.push(x);
    }),
  };
  return { i: i as unknown as DmButton, calls };
}

function rtWith(answer: unknown) {
  const call = jest.fn(async () => {
    if (answer instanceof Error) throw answer;
    return answer;
  });
  return { rt: { api: { call }, env: { guildIds: [G] } } as unknown as ElementalRuntime, call };
}

describe("answer buttons", () => {
  const id = (a = "yes") => `el|mdm|${G}|${B1}|${a}`;

  test("not ours: false, nothing called", async () => {
    const { rt, call } = rtWith({ result: "confirmed" });
    const b = button("el|vnok|" + G);
    expect(await handleMentorDmButton(rt, b.i)).toBe(false);
    expect(call).not.toHaveBeenCalled();
  });

  test("a server not in ELEMENTAL_GUILD_IDS or a bad answer is ignored", async () => {
    const { rt, call } = rtWith({ result: "confirmed" });
    expect(await handleMentorDmButton(rt, button(`el|mdm|800000000000000002|${B1}|yes`).i)).toBe(true);
    expect(await handleMentorDmButton(rt, button(`el|mdm|${G}|${B1}|maybe`).i)).toBe(true);
    expect(call).not.toHaveBeenCalled();
  });

  test("accept: passes the clicker to SQL, edits the DM with the room and drops the buttons", async () => {
    const { rt, call } = rtWith({ result: "confirmed", room: 3 });
    const b = button(id("yes"));
    expect(await handleMentorDmButton(rt, b.i)).toBe(true);
    expect(call).toHaveBeenCalledWith(FNS.answer, G, MENTOR, B1, "yes");
    expect(b.calls.edits).toHaveLength(1);
    expect(b.calls.edits[0].components).toEqual([]);
    expect(b.calls.edits[0].content).toContain("📩 request");
    expect(b.calls.edits[0].content).toContain("ห้อง Discord ที่ 3");
  });

  test("wrong clicker: a private note, the DM is not touched", async () => {
    const { rt, call } = rtWith({ result: "not_yours" });
    const b = button(id("yes"), STUDENTS[0]);
    await handleMentorDmButton(rt, b.i);
    expect(call).toHaveBeenCalledWith(FNS.answer, G, STUDENTS[0], B1, "yes");
    expect(b.calls.edits).toHaveLength(0);
    expect(b.calls.followUps).toHaveLength(1);
  });

  test.each([
    ["already_confirmed", "ตอบรับไปแล้ว"],
    ["already_cancelled", "ยกเลิกไปแล้ว"],
    ["past", "เลยเวลาแล้ว"],
    ["cancelled", "ไม่สะดวก"],
  ])("%s: the outcome replaces the buttons", async (result, text) => {
    const { rt } = rtWith({ result });
    const b = button(id("no"));
    await handleMentorDmButton(rt, b.i);
    expect(b.calls.edits[0].components).toEqual([]);
    expect(b.calls.edits[0].content).toContain(text);
  });

  test("database down: a private busy note, the buttons stay for another try", async () => {
    const { rt } = rtWith(new Error("down"));
    const b = button(id("yes"));
    const err = jest.spyOn(console, "error").mockImplementation(() => undefined);
    await handleMentorDmButton(rt, b.i);
    err.mockRestore();
    expect(b.calls.edits).toHaveLength(0);
    expect(b.calls.followUps).toHaveLength(1);
  });

  test("the dispatcher routes a DM button to it (outside a server)", async () => {
    const { rt, call } = rtWith({ result: "confirmed", room: 1 });
    const b = button(id("yes"));
    const i = Object.assign(b.i, { inGuild: () => false, isButton: () => true });
    await handleElementalInteraction(rt, i as never);
    expect(call).toHaveBeenCalledWith(FNS.answer, G, MENTOR, B1, "yes");
    expect(b.calls.edits).toHaveLength(1);
  });
});
