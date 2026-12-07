/**
 * @jest-environment node
 */
import { PermissionFlagsBits, type Client, type MessageCreateOptions } from "discord.js";

import type { ChannelInfo, PlannedOverwrite } from "../channels";
import { normalizeSettings, type ComponentOrModal, type ElCtx, type ElementalRuntime, type ElementalSettings } from "../context";
import { JUDGE } from "../copy/judgeRooms";
import {
  JUDGE_PAID_DENY,
  NEXT_ACTION,
  callNextTeam,
  feature,
  judgeStaffRoleIds,
  nextButtonId,
  ownCustomIds,
  setJudgePortFactory,
  setupJudgeRooms,
  type JudgeRoomPort,
} from "../features/judgerooms";
import { buildRegistry, FEATURES } from "../registry";

const GUILD = "100000000000000001";
const BOT = "100000000000000002";
const ROLE = {
  host: "200000000000000001",
  judge: "200000000000000002",
  paid: "200000000000000003",
  mentor: "200000000000000004",
  staff: "200000000000000009", // the Discord role named "Staff", not an Elemental role key
};
const STUDENT_A = "300000000000000001";
const STUDENT_B = "300000000000000002";
const STUDENT_C = "300000000000000003";
const JUDGE_1 = "300000000000000010";
const STAFF_1 = "300000000000000011";

function settingsOf(roles: Record<string, string> = { host: ROLE.host, judge: ROLE.judge, paid: ROLE.paid, mentor: ROLE.mentor }): ElementalSettings {
  return normalizeSettings({ guild_id: GUILD, edition: "elemental-2026", edition_kind: "event", roles }, GUILD)!;
}

class FakeJudgeGuild implements JudgeRoomPort {
  channels: ChannelInfo[] = [];
  overwrites = new Map<string, PlannedOverwrite[]>();
  pins = new Map<string, string[]>();
  sent: { channelId: string; content: string }[] = [];
  /** voice room id -> people in it */
  voice = new Map<string, { id: string; roleIds: string[] }[]>();
  missing: string[] = [];
  staffRole: string | null = ROLE.staff;
  failMoveFor = new Set<string>();
  private next = 0;

  private id(): string {
    this.next += 1;
    return `5000000000000${String(this.next).padStart(5, "0")}`;
  }
  botUserId() {
    return BOT;
  }
  async list() {
    return this.channels.map((c) => ({ ...c }));
  }
  async roleIdByName(name: string) {
    return name === "staff" ? this.staffRole : null;
  }
  async botMissing() {
    return this.missing;
  }
  async createCategory(input: { name: string; overwrites: PlannedOverwrite[] }) {
    const c: ChannelInfo = { id: this.id(), name: input.name, parentId: null, kind: "category" };
    this.channels.push(c);
    this.overwrites.set(c.id, input.overwrites);
    return c;
  }
  async createVoice(input: { name: string; parentId: string; overwrites: PlannedOverwrite[] }) {
    const c: ChannelInfo = { id: this.id(), name: input.name, parentId: input.parentId, kind: "voice" };
    this.channels.push(c);
    this.overwrites.set(c.id, input.overwrites);
    return c;
  }
  async setOverwrites(channelId: string, overwrites: PlannedOverwrite[]) {
    this.overwrites.set(channelId, overwrites);
  }
  async pinnedCustomIds(channelId: string) {
    return this.pins.get(channelId) ?? [];
  }
  async sendAndPin(channelId: string, payload: MessageCreateOptions) {
    const row = (payload.components?.[0] ?? { components: [] }) as { components: { custom_id: string }[] };
    this.pins.set(channelId, [...(this.pins.get(channelId) ?? []), ...row.components.map((b) => b.custom_id)]);
    this.sent.push({ channelId, content: String(payload.content) });
  }
  async send(channelId: string, payload: MessageCreateOptions) {
    this.sent.push({ channelId, content: String(payload.content) });
  }
  async voiceMembers(channelId: string) {
    const c = this.channels.find((x) => x.id === channelId);
    if (!c || c.kind !== "voice") return null;
    return [...(this.voice.get(channelId) ?? [])];
  }
  async move(userId: string, from: string, to: string | null) {
    if (this.failMoveFor.has(userId)) throw Object.assign(new Error("Missing Permissions"), { code: 50013 });
    const inFrom = this.voice.get(from) ?? [];
    const who = inFrom.find((m) => m.id === userId);
    if (!who) return false;
    this.voice.set(
      from,
      inFrom.filter((m) => m.id !== userId),
    );
    if (to) this.voice.set(to, [...(this.voice.get(to) ?? []), who]);
    return true;
  }
  byName(name: string) {
    return this.channels.find((c) => c.name === name)!;
  }
}

const student = (id: string) => ({ id, roleIds: [ROLE.paid] });

describe("judge rooms setup", () => {
  test("builds a category, 6 judge rooms and 6 waiting rooms, and pins one button per judge room", async () => {
    const guild = new FakeJudgeGuild();
    const result = await setupJudgeRooms(guild, GUILD, settingsOf(), 6);
    expect(result).toMatchObject({ rooms: 6, created: 13, fixed: 0, posted: 6, staffRole: true, judgeRole: true });
    expect(guild.channels.filter((c) => c.kind === "voice")).toHaveLength(12);
    for (let n = 1; n <= 6; n += 1) {
      const judge = guild.byName(JUDGE.judgeRoomName(n));
      const waiting = guild.byName(JUDGE.waitingRoomName(n));
      expect(guild.pins.get(judge.id)).toEqual([nextButtonId(waiting.id)]);
    }
  });

  test("a judge room is visible to students but locked, its chat closed; judges, host and Staff may connect", async () => {
    const guild = new FakeJudgeGuild();
    await setupJudgeRooms(guild, GUILD, settingsOf(), 1);
    const ow = guild.overwrites.get(guild.byName(JUDGE.judgeRoomName(1)).id)!;
    const of = (id: string) => ow.find((o) => o.id === id)!;
    expect(of(GUILD).deny & PermissionFlagsBits.Connect).toBeTruthy();
    expect(of(ROLE.paid).allow & PermissionFlagsBits.ViewChannel).toBeTruthy();
    expect(of(ROLE.paid).deny).toBe(JUDGE_PAID_DENY);
    expect(of(ROLE.paid).deny & PermissionFlagsBits.ReadMessageHistory).toBeTruthy();
    for (const id of [ROLE.judge, ROLE.host, ROLE.staff]) expect(of(id).allow & PermissionFlagsBits.Connect).toBeTruthy();
    expect(of(BOT).allow & PermissionFlagsBits.MoveMembers).toBeTruthy();
    // Mentors are not judge staff here.
    expect(ow.some((o) => o.id === ROLE.mentor)).toBe(false);

    const waiting = guild.overwrites.get(guild.byName(JUDGE.waitingRoomName(1)).id)!;
    expect(waiting.find((o) => o.id === ROLE.paid)!.allow & PermissionFlagsBits.Connect).toBeTruthy();
  });

  test("running it again makes no duplicates and only resets permissions", async () => {
    const guild = new FakeJudgeGuild();
    await setupJudgeRooms(guild, GUILD, settingsOf(), 6);
    const again = await setupJudgeRooms(guild, GUILD, settingsOf(), 6);
    expect(again).toMatchObject({ created: 0, fixed: 13, posted: 0 });
    expect(guild.channels).toHaveLength(13);
  });

  test("a recreated waiting room gets a new button in its judge room", async () => {
    const guild = new FakeJudgeGuild();
    await setupJudgeRooms(guild, GUILD, settingsOf(), 2);
    guild.channels = guild.channels.filter((c) => c.name !== JUDGE.waitingRoomName(2));
    const again = await setupJudgeRooms(guild, GUILD, settingsOf(), 2);
    expect(again).toMatchObject({ created: 1, posted: 1 });
  });

  test("refuses without a Paid role, or when the bot lacks permissions", async () => {
    const guild = new FakeJudgeGuild();
    await expect(setupJudgeRooms(guild, GUILD, settingsOf({ host: ROLE.host }), 6)).rejects.toThrow(JUDGE.noPaidRole);
    guild.missing = ["MoveMembers"];
    await expect(setupJudgeRooms(guild, GUILD, settingsOf(), 6)).rejects.toThrow(/MoveMembers/);
    expect(guild.channels).toHaveLength(0);
  });

  test("warns when there is no Staff role", async () => {
    const guild = new FakeJudgeGuild();
    guild.staffRole = null;
    const result = await setupJudgeRooms(guild, GUILD, settingsOf(), 1);
    expect(result.staffRole).toBe(false);
    expect(JUDGE.setupDone(result)).toMatch(/Staff/);
  });
});

describe("call next team", () => {
  async function built() {
    const guild = new FakeJudgeGuild();
    await setupJudgeRooms(guild, GUILD, settingsOf(), 2);
    const judgeId = guild.byName(JUDGE.judgeRoomName(1)).id;
    const waitingId = guild.byName(JUDGE.waitingRoomName(1)).id;
    return { guild, judgeId, waitingId };
  }

  test("disconnects everyone but judge staff, then moves the waiting room in", async () => {
    const { guild, judgeId, waitingId } = await built();
    guild.voice.set(judgeId, [student(STUDENT_A), { id: JUDGE_1, roleIds: [ROLE.judge] }, { id: STAFF_1, roleIds: [ROLE.staff] }]);
    guild.voice.set(waitingId, [student(STUDENT_B), student(STUDENT_C)]);
    const staffIds = judgeStaffRoleIds(settingsOf(), ROLE.staff);

    const result = await callNextTeam(guild, settingsOf(), staffIds, { judgeId, waitingId, n: 1 });
    expect(result).toEqual({ out: 1, moved: 2, failed: 0 });
    expect(guild.voice.get(judgeId)!.map((m) => m.id).sort()).toEqual([JUDGE_1, STAFF_1, STUDENT_B, STUDENT_C].sort());
    expect(guild.voice.get(waitingId)).toEqual([]);
  });

  test("any Elemental staff role (a mentor) stays in the room", async () => {
    const { guild, judgeId, waitingId } = await built();
    guild.voice.set(judgeId, [{ id: STAFF_1, roleIds: [ROLE.mentor] }, student(STUDENT_A)]);
    const result = await callNextTeam(guild, settingsOf(), judgeStaffRoleIds(settingsOf(), ROLE.staff), { judgeId, waitingId, n: 1 });
    expect(result.out).toBe(1);
    expect(guild.voice.get(judgeId)!.map((m) => m.id)).toEqual([STAFF_1]);
  });

  test("an empty waiting room still clears the finished team", async () => {
    const { guild, judgeId, waitingId } = await built();
    guild.voice.set(judgeId, [student(STUDENT_A)]);
    const result = await callNextTeam(guild, settingsOf(), [ROLE.judge], { judgeId, waitingId, n: 1 });
    expect(result).toEqual({ out: 1, moved: 0, failed: 0 });
    expect(JUDGE.done(1, 0, 0)).toContain("ห้องรอ");
  });

  test("a move that fails is counted, the others still happen", async () => {
    const { guild, judgeId, waitingId } = await built();
    guild.voice.set(waitingId, [student(STUDENT_B), student(STUDENT_C)]);
    guild.failMoveFor.add(STUDENT_C);
    const result = await callNextTeam(guild, settingsOf(), [ROLE.judge], { judgeId, waitingId, n: 1 });
    expect(result).toEqual({ out: 0, moved: 1, failed: 1 });
  });
});

describe("the button", () => {
  function press(guild: FakeJudgeGuild, o: { roles: string[]; channelId: string; waitingId: string; user?: string }) {
    const rt = { client: {} as Client } as ElementalRuntime;
    setJudgePortFactory(rt, () => guild);
    const replies: string[] = [];
    const i = {
      deferred: false,
      replied: false,
      reply: async (p: { content: string }) => void replies.push(p.content),
      followUp: async (p: { content: string }) => void replies.push(p.content),
      editReply: async (p: { content: string }) => void replies.push(p.content),
    } as unknown as ComponentOrModal;
    const ctx = { rt, guildId: GUILD, userId: o.user ?? JUDGE_1, channelId: o.channelId, memberRoleIds: o.roles, settings: settingsOf() } as unknown as ElCtx;
    const run = () => feature.actions![NEXT_ACTION].run(i, ctx, [o.waitingId]);
    return { run, replies };
  }

  async function built() {
    const guild = new FakeJudgeGuild();
    await setupJudgeRooms(guild, GUILD, settingsOf(), 1);
    return { guild, judgeId: guild.byName(JUDGE.judgeRoomName(1)).id, waitingId: guild.byName(JUDGE.waitingRoomName(1)).id };
  }

  test("a student or mentor can't press it", async () => {
    const { guild, judgeId, waitingId } = await built();
    guild.voice.set(waitingId, [student(STUDENT_B)]);
    for (const roles of [[ROLE.paid], [ROLE.mentor]]) {
      const p = press(guild, { roles, channelId: judgeId, waitingId });
      await p.run();
      expect(p.replies).toEqual([JUDGE.notAllowed]);
    }
    expect(guild.voice.get(waitingId)).toHaveLength(1);
  });

  test("Judge, Host and Staff can press it; a second press right after is held back", async () => {
    for (const role of [ROLE.judge, ROLE.host, ROLE.staff]) {
      const { guild, judgeId, waitingId } = await built();
      guild.voice.set(waitingId, [student(STUDENT_B)]);
      const p = press(guild, { roles: [role], channelId: judgeId, waitingId });
      await p.run();
      expect(p.replies).toEqual([JUDGE.done(0, 1, 0)]);
      expect(guild.sent.at(-1)).toEqual({ channelId: judgeId, content: JUDGE.pressedBy(JUDGE_1, 0, 1) });

      // A double click: the team that just came in is not thrown out.
      await p.run();
      expect(p.replies.at(-1)).toMatch(/วินาที/);
      expect(guild.voice.get(judgeId)!.map((m) => m.id)).toEqual([STUDENT_B]);
    }
  });

  test("a stale button (its waiting room gone) says to run setup again", async () => {
    const { guild, judgeId } = await built();
    const p = press(guild, { roles: [ROLE.judge], channelId: judgeId, waitingId: "999999999999999999" });
    await p.run();
    expect(p.replies).toEqual([JUDGE.notJudgeRoom]);
  });

  test("/el judge-rooms is registered, Host only", () => {
    const reg = buildRegistry(FEATURES);
    const el = reg.commands.find((c) => c.name === "el")!;
    expect(el.options?.some((o) => o.name === "judge-rooms")).toBe(true);
    expect(reg.commandHandlers.get("el judge-rooms")?.gate).toEqual([]);
    expect(reg.actions.has(NEXT_ACTION)).toBe(true);
  });
});

describe("ownCustomIds (finding the button when the pin was refused)", () => {
  const button = (customId: string) => ({ components: [{ customId }] });

  test("reads the bot's own buttons, pinned or not, each id once", () => {
    const messages = [
      { author: { id: "bot" }, components: [button("el:judge:next:w1")] },
      { author: { id: "bot" }, components: [button("el:judge:next:w1")] },
      { author: { id: "bot" }, components: [] },
      { author: { id: "bot" }, components: [button("el:judge:next:w2"), { components: [{ label: "no id" }] }] },
    ];
    expect(ownCustomIds(messages, "bot")).toEqual(["el:judge:next:w1", "el:judge:next:w2"]);
  });

  test("ignores other people's messages, odd rows and an unknown bot id", () => {
    const messages = [
      { author: { id: "someone" }, components: [button("el:judge:next:w1")] },
      { author: { id: "bot" }, components: [null, "text", { components: "nope" }, { components: [null, { customId: 7 }, { customId: "" }] }] },
    ];
    expect(ownCustomIds(messages, "bot")).toEqual([]);
    expect(ownCustomIds([{ author: { id: "bot" }, components: [button("x")] }], undefined)).toEqual([]);
  });
});
