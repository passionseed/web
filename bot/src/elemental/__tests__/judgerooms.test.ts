/**
 * @jest-environment node
 */
import type { Client, MessageCreateOptions } from "discord.js";

import type { ChannelInfo, PlannedOverwrite } from "../channels";
import { normalizeSettings, type ComponentOrModal, type ElCtx, type ElementalRuntime, type ElementalSettings } from "../context";
import { JUDGE } from "../copy/judgeRooms";
import {
  ACTIONS,
  CLOSE_AFTER_MS,
  JUDGE_PAID_DENY,
  WAITING_TEAM_ALLOW,
  buildPlans,
  callNext,
  feature,
  forgetJudgeState,
  judgeStaffRoleIds,
  loadRoom,
  panelPayload,
  parsePanel,
  parseSchedule,
  pickTeam,
  setJudgePortFactory,
  setupJudgeRooms,
  tickRoom,
  waitingRoomOf,
  type JudgeRoomPort,
  type PanelMessage,
  type RoomDeps,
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
const TEAM_A = "400000000000000001"; // team text channels
const TEAM_B = "400000000000000002";
const TEAM_C = "400000000000000003";
const A1 = "300000000000000001";
const A2 = "300000000000000002";
const B1 = "300000000000000003";
const C1 = "300000000000000004";
const JUDGE_1 = "300000000000000010";

/** Bangkok wall clock on Tue 8 Dec 2026 (UTC+7). */
const at = (hh: number, mm: number, ss = 0) => Date.UTC(2026, 11, 8, hh - 7, mm, ss);
const DAY = "2026-12-08";

const CSV = ["room,time,channel_id,name", `1,19:00,${TEAM_A},Alpha, the first`, `1,19:05,${TEAM_B},Beta`, `1,19:10,${TEAM_C},Gamma`, "2,19:30,MISSING,ss"].join("\n");

function settingsOf(): ElementalSettings {
  return normalizeSettings({ guild_id: GUILD, edition: "elemental-2026", edition_kind: "event", roles: { host: ROLE.host, judge: ROLE.judge, paid: ROLE.paid, mentor: ROLE.mentor } }, GUILD)!;
}

const student = (id: string) => ({ id, roleIds: [ROLE.paid] });

class FakeJudgeGuild implements JudgeRoomPort {
  channels: ChannelInfo[] = [];
  overwrites = new Map<string, PlannedOverwrite[]>();
  sent: { id: string; channelId: string; payload: MessageCreateOptions }[] = [];
  deletedMessages = new Set<string>();
  voice = new Map<string, { id: string; roleIds: string[] }[]>();
  members = new Map<string, string[]>([
    [TEAM_A, [A1, A2]],
    [TEAM_B, [B1]],
    [TEAM_C, [C1]],
  ]);
  missing: string[] = [];
  private next = 0;

  id(): string {
    this.next += 1;
    return `5000000000000${String(this.next).padStart(5, "0")}`;
  }
  byName(name: string) {
    return this.channels.find((c) => c.name === name)!;
  }
  botUserId() {
    return BOT;
  }
  async list() {
    return this.channels.map((c) => ({ ...c }));
  }
  async roleIdByName(name: string) {
    return name === "staff" ? ROLE.staff : null;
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
  async deleteChannel(channelId: string) {
    this.channels = this.channels.filter((c) => c.id !== channelId);
    this.voice.delete(channelId);
  }
  async send(channelId: string, payload: MessageCreateOptions) {
    const id = this.id();
    this.sent.push({ id, channelId, payload });
    return id;
  }
  async deleteMessage(_channelId: string, messageId: string) {
    this.deletedMessages.add(messageId);
  }
  async recentPanels(channelId: string): Promise<PanelMessage[]> {
    return this.panels(channelId)
      .reverse()
      .map((m) => {
        const e = m.payload.embeds![0] as { title?: string; description?: string };
        const rows = (m.payload.components ?? []) as unknown as { components: { custom_id: string }[] }[];
        return { id: m.id, title: e.title ?? null, description: e.description ?? null, customIds: rows.flatMap((r) => r.components.map((x) => x.custom_id)) };
      });
  }
  async voiceMembers(channelId: string) {
    return this.channels.some((c) => c.id === channelId && c.kind === "voice") ? [...(this.voice.get(channelId) ?? [])] : null;
  }
  async move(userId: string, from: string, to: string | null) {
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
  async teamMembers() {
    return new Map(this.members);
  }
  private panels(channelId: string) {
    return this.sent.filter((m) => m.channelId === channelId && !this.deletedMessages.has(m.id) && m.payload.embeds?.length);
  }
  /** The newest live panel in a chat. */
  panel(channelId: string) {
    return this.panels(channelId).at(-1)!;
  }
  tags(channelId: string) {
    return this.sent.filter((m) => m.channelId === channelId);
  }
}

async function built(now = at(18, 0)) {
  const rt = {};
  const guild = new FakeJudgeGuild();
  const { rows } = parseSchedule(CSV);
  await setupJudgeRooms(rt, guild, GUILD, settingsOf(), rows, now);
  const judgeId = guild.byName(JUDGE.judgeRoomName(1)).id;
  const live = (await loadRoom(rt, guild, GUILD, judgeId, now))!;
  const categoryId = guild.byName(JUDGE.categoryName).id;
  const staffIds = judgeStaffRoleIds(settingsOf(), ROLE.staff);
  const deps: RoomDeps = {
    port: guild,
    settings: settingsOf(),
    staffIds,
    categoryId,
    overwriteInput: { guildId: GUILD, paidRoleId: ROLE.paid, staffIds, botUserId: BOT },
    members: () => guild.teamMembers(),
  };
  const tick = async (t: number) => tickRoom(deps, live, await guild.list(), t);
  const waiting = (k: number) => waitingRoomOf(guild.channels, categoryId, 1, k);
  return { rt, guild, judgeId, live, deps, tick, waiting, categoryId };
}

describe("the schedule file", () => {
  test("reads room,time,channel,name; names may hold commas; MISSING means no team channel", () => {
    const { rows, errors } = parseSchedule(CSV);
    expect(errors).toEqual([]);
    expect(rows.map((r) => [r.room, r.time, r.teamChannelId, r.name])).toEqual([
      [1, "19:00", TEAM_A, "Alpha, the first"],
      [1, "19:05", TEAM_B, "Beta"],
      [1, "19:10", TEAM_C, "Gamma"],
      [2, "19:30", null, "ss"],
    ]);
  });

  test("bad lines are named, and a team twice is refused", () => {
    const { errors } = parseSchedule([`0,19:00,${TEAM_A},X`, `1,7pm,${TEAM_A},X`, "1,19:00,abc,X", `1,19:00,${TEAM_B},Y`, `2,19:05,${TEAM_B},Y`, "1,19:00"].join("\n"));
    expect(errors).toEqual([
      "Line 1: room must be 1 to 10",
      "Line 2: time must be HH:MM",
      "Line 3: channel_id must be a Discord channel id or MISSING",
      "Line 5: this team channel is already on an earlier line",
      "Line 6: expected room,time,channel_id,name",
    ]);
  });

  test("the panel holds the whole state and reads back the same", () => {
    const plan = buildPlans(parseSchedule(CSV).rows, DAY).get(1)!;
    plan.slots[0].status = "done";
    plan.slots[0].calledAt = at(19, 1);
    plan.slots[1].status = "in";
    plan.slots[1].calledAt = at(19, 7);
    plan.upNext = 3;
    const e = panelPayload(plan).embeds![0] as { title: string; description: string };
    expect(parsePanel(e.title, e.description)).toEqual(plan);
  });
});

describe("setup", () => {
  test("builds a locked judge room per room and posts a panel; no shared waiting room", async () => {
    const { guild, judgeId } = await built();
    const judge2 = guild.byName(JUDGE.judgeRoomName(2)).id;
    expect(guild.channels.filter((c) => c.kind === "voice").map((c) => c.name)).toEqual([JUDGE.judgeRoomName(1), JUDGE.judgeRoomName(2)]);
    const paid = guild.overwrites.get(judgeId)!.find((o) => o.id === ROLE.paid)!;
    expect(paid.deny & JUDGE_PAID_DENY).toBe(JUDGE_PAID_DENY);
    expect(guild.panel(judgeId)).toBeDefined();
    expect(guild.panel(judge2)).toBeDefined();
  });

  test("deletes the old empty shared waiting room, keeps one with people in it", async () => {
    const guild = new FakeJudgeGuild();
    const cat = await guild.createCategory({ name: JUDGE.categoryName, overwrites: [] });
    const w1 = await guild.createVoice({ name: JUDGE.oldWaitingRoomName(1), parentId: cat.id, overwrites: [] });
    const w2 = await guild.createVoice({ name: JUDGE.oldWaitingRoomName(2), parentId: cat.id, overwrites: [] });
    guild.voice.set(w2.id, [student(B1)]);
    const result = await setupJudgeRooms({}, guild, GUILD, settingsOf(), parseSchedule(CSV).rows, at(18, 0));
    expect(result.removedOld).toBe(1);
    expect(guild.channels.some((c) => c.id === w1.id)).toBe(false);
    expect(guild.channels.some((c) => c.id === w2.id)).toBe(true);
  });

  test("a team channel that is not a live team stops setup before anything changes", async () => {
    const guild = new FakeJudgeGuild();
    guild.members.delete(TEAM_C);
    await expect(setupJudgeRooms({}, guild, GUILD, settingsOf(), parseSchedule(CSV).rows, at(18, 0))).rejects.toThrow("Line 4: Gamma is not a live team channel");
    expect(guild.channels).toEqual([]);
  });

  test("running it again keeps who has pitched and replaces the panel", async () => {
    const { rt, guild, judgeId, live, deps } = await built();
    await callNext(deps, live, at(19, 0));
    guild.sent.push({ id: guild.id(), channelId: judgeId, payload: panelPayload(live.plan) });
    const before = guild.panel(judgeId).id;
    forgetJudgeState(rt);
    await setupJudgeRooms(rt, guild, GUILD, settingsOf(), parseSchedule(CSV).rows, at(19, 2));
    const again = (await loadRoom(rt, guild, GUILD, judgeId))!;
    expect(again.plan.slots[0].status).toBe("in");
    expect(again.plan.upNext).toBe(2);
    expect(guild.deletedMessages.has(before)).toBe(true);
  });
});

describe("the clock", () => {
  test("a team's waiting room opens 5 minutes before its time, only for that team, and the team is tagged once", async () => {
    const { guild, tick, waiting } = await built();
    await tick(at(18, 54, 59));
    expect(waiting(1)).toBeUndefined();
    await tick(at(18, 55));
    const room = waiting(1)!;
    expect(room.name).toBe("⏳ 1-01 Alpha, the first");
    expect(waiting(2)).toBeUndefined();
    const team = guild.overwrites.get(room.id)!.filter((o) => o.type === "member" && o.id !== BOT);
    expect(team.map((o) => o.id)).toEqual([A1, A2]);
    expect(team.every((o) => (o.allow & WAITING_TEAM_ALLOW) === WAITING_TEAM_ALLOW)).toBe(true);
    expect(guild.overwrites.get(room.id)!.some((o) => o.id === ROLE.paid)).toBe(false);
    const tag = guild.tags(TEAM_A);
    expect(tag).toHaveLength(1);
    expect(tag[0].payload.content).toContain(`<@${A1}> <@${A2}>`);
    expect(tag[0].payload.allowedMentions).toEqual({ users: [A1, A2] });

    await tick(at(18, 56));
    expect(guild.tags(TEAM_A)).toHaveLength(1);
  });

  test("rooms open by the clock even when the judge is running late", async () => {
    const { tick, waiting } = await built();
    await tick(at(19, 6));
    expect(waiting(1)).toBeDefined();
    expect(waiting(2)).toBeDefined();
    expect(waiting(3)).toBeDefined();
  });

  test("a team with no channel gets a room any Paid student may join, and nobody is tagged", async () => {
    const { rt, guild, deps } = await built();
    const judge2 = guild.byName(JUDGE.judgeRoomName(2)).id;
    const live2 = (await loadRoom(rt, guild, GUILD, judge2))!;
    await tickRoom(deps, live2, await guild.list(), at(19, 25));
    const room = waitingRoomOf(guild.channels, deps.categoryId, 2, 1)!;
    expect(guild.overwrites.get(room.id)!.some((o) => o.id === ROLE.paid)).toBe(true);
    expect(guild.sent.filter((m) => m.payload.allowedMentions && "users" in m.payload.allowedMentions)).toHaveLength(0);
  });

  test("a called team's room pulls in late members, then closes 5 minutes after the call", async () => {
    const { guild, judgeId, live, deps, tick, waiting } = await built();
    await tick(at(18, 55));
    guild.voice.set(waiting(1)!.id, [student(A1)]);
    await callNext(deps, live, at(19, 0));
    expect(guild.voice.get(judgeId)!.map((m) => m.id)).toEqual([A1]);

    guild.voice.set(waiting(1)!.id, [student(A2)]);
    await tick(at(19, 2));
    expect(guild.voice.get(judgeId)!.map((m) => m.id)).toEqual([A1, A2]);
    expect(waiting(1)).toBeDefined();

    await tick(at(19, 0) + CLOSE_AFTER_MS);
    expect(waiting(1)).toBeUndefined();
  });
});

describe("Next and Select", () => {
  test("Next disconnects the team in the room (staff stay) and moves the next team in", async () => {
    const { guild, judgeId, live, deps, tick, waiting } = await built();
    await tick(at(19, 0));
    guild.voice.set(waiting(1)!.id, [student(A1), student(A2)]);
    guild.voice.set(judgeId, [{ id: JUDGE_1, roleIds: [ROLE.judge] }]);
    const first = await callNext(deps, live, at(19, 0));
    expect(first).toMatchObject({ out: 0, moved: 2, team: "Alpha, the first", roomWasOpen: true });

    guild.voice.set(waiting(2)!.id, [student(B1)]);
    const second = await callNext(deps, live, at(19, 5));
    expect(second).toMatchObject({ out: 2, moved: 1, team: "Beta" });
    expect(guild.voice.get(judgeId)!.map((m) => m.id)).toEqual([JUDGE_1, B1]);
    expect(live.plan.slots.map((s) => s.status)).toEqual(["done", "in", "pending"]);
    expect(live.plan.upNext).toBe(3);
  });

  test("a judge ahead of the clock: Next opens the team's room right away and tags them", async () => {
    const { guild, live, deps } = await built();
    const r = await callNext(deps, live, at(18, 30));
    expect(r).toMatchObject({ moved: 0, team: "Alpha, the first", roomWasOpen: false });
    expect(guild.tags(TEAM_A)).toHaveLength(1);
  });

  test("called early in a gap: the room stays until 5 minutes after the team's own time, and pulls them in when they come", async () => {
    const { guild, judgeId, live, deps, tick, waiting } = await built();
    await callNext(deps, live, at(18, 40)); // Alpha's time is 19:00
    expect(waiting(1)).toBeDefined();
    await tick(at(18, 40) + CLOSE_AFTER_MS + 1000);
    expect(waiting(1)).toBeDefined();
    guild.voice.set(waiting(1)!.id, [student(A1)]);
    await tick(at(18, 58));
    expect(guild.voice.get(judgeId)!.map((m) => m.id)).toEqual([A1]);
    await tick(at(19, 0) + CLOSE_AFTER_MS - 1000);
    expect(waiting(1)).toBeDefined();
    await tick(at(19, 0) + CLOSE_AFTER_MS);
    expect(waiting(1)).toBeUndefined();
  });

  test("a mistaken Next: the team cut off goes back in the queue, and Select calls the earlier team back", async () => {
    const { guild, judgeId, live, deps, tick, waiting } = await built();
    await tick(at(19, 5));
    guild.voice.set(waiting(1)!.id, [student(A1)]);
    await callNext(deps, live, at(19, 0)); // Alpha pitching
    guild.voice.set(waiting(2)!.id, [student(B1)]);
    await callNext(deps, live, at(19, 3)); // oops: Alpha cut off, Beta in
    await tick(at(19, 0) + CLOSE_AFTER_MS + 1000); // Alpha's room has closed by now
    expect(waiting(1)).toBeUndefined();

    const picked = (await pickTeam(deps, live, 1))!;
    expect(picked.slot.name).toBe("Alpha, the first");
    expect(waiting(1)).toBeDefined();
    expect(guild.tags(TEAM_A).at(-1)!.payload.content).toContain("อีกครั้ง");
    expect(live.plan.upNext).toBe(1);

    guild.voice.set(waiting(1)!.id, [student(A1)]);
    await callNext(deps, live, at(19, 4)); // Beta was in for under 2 minutes: back in the queue
    expect(guild.voice.get(judgeId)!.map((m) => m.id)).toEqual([A1]);
    expect(live.plan.slots.map((s) => s.status)).toEqual(["in", "pending", "pending"]);
    expect(live.plan.upNext).toBe(2);
  });

  test("Next after the last team clears the room and says the queue is empty", async () => {
    const { live, deps } = await built();
    for (const s of live.plan.slots) s.status = "done";
    live.plan.upNext = null;
    expect(await callNext(deps, live, at(20, 0))).toMatchObject({ team: null });
  });
});

describe("the buttons", () => {
  function press(rt: object, guild: FakeJudgeGuild, o: { roles: string[]; channelId: string; action: string }) {
    const runtime = rt as ElementalRuntime;
    (runtime as { client: Client }).client = {} as Client;
    setJudgePortFactory(runtime, () => guild);
    const replies: string[] = [];
    const i = {
      deferred: false,
      replied: false,
      isStringSelectMenu: () => false,
      reply: async (p: { content: string }) => void replies.push(p.content),
      followUp: async (p: { content: string }) => void replies.push(p.content),
      editReply: async (p: { content: string }) => void replies.push(p.content),
    } as unknown as ComponentOrModal;
    const ctx = { rt: runtime, guildId: GUILD, userId: JUDGE_1, channelId: o.channelId, memberRoleIds: o.roles, settings: settingsOf() } as unknown as ElCtx;
    return { run: () => feature.actions![o.action].run(i, ctx, ["1"]), replies };
  }

  test("students and mentors can't press; Judge, Host and Staff can; Start works once", async () => {
    for (const role of [ROLE.judge, ROLE.host, ROLE.staff]) {
      const { rt, guild, judgeId } = await built();
      const no = press(rt, guild, { roles: [ROLE.mentor], channelId: judgeId, action: ACTIONS.start });
      await no.run();
      expect(no.replies).toEqual([JUDGE.notAllowed]);

      const yes = press(rt, guild, { roles: [role], channelId: judgeId, action: ACTIONS.start });
      await yes.run();
      expect(yes.replies[0]).toContain("Alpha, the first");
      expect(guild.panel(judgeId).payload.content).toContain(`<@${JUDGE_1}>`);

      forgetJudgeState(rt); // also skips the cooldown
      const again = press(rt, guild, { roles: [role], channelId: judgeId, action: ACTIONS.start });
      await again.run();
      expect(again.replies).toEqual([JUDGE.alreadyStarted]);
    }
  });

  test("a bot restart picks up from the newest panel", async () => {
    const { rt, guild, judgeId, live, deps } = await built();
    await callNext(deps, live, at(19, 0));
    await callNext(deps, live, at(19, 6));
    guild.sent.push({ id: guild.id(), channelId: judgeId, payload: panelPayload(live.plan) });
    forgetJudgeState(rt);
    const back = (await loadRoom(rt, guild, GUILD, judgeId))!;
    expect(back.plan.slots.map((s) => s.status)).toEqual(["done", "in", "pending"]);
    expect(back.plan.upNext).toBe(3);
    expect(back.plan.slots[1].calledAt).toBe(at(19, 6));
  });

  test("a button in a room with no schedule, or an old v1 button, says what to do", async () => {
    const { rt, guild } = await built();
    const p = press(rt, guild, { roles: [ROLE.judge], channelId: "999999999999999999", action: ACTIONS.next });
    await p.run();
    expect(p.replies).toEqual([JUDGE.notJudgeRoom]);
    const old = press(rt, guild, { roles: [ROLE.judge], channelId: "999999999999999999", action: ACTIONS.old });
    await old.run();
    expect(old.replies).toEqual([JUDGE.oldButton]);
  });

  test("/el judge-rooms is registered, Host only, with every button", () => {
    const reg = buildRegistry(FEATURES);
    const el = reg.commands.find((c) => c.name === "el")!;
    expect(el.options?.some((o) => o.name === "judge-rooms")).toBe(true);
    expect(reg.commandHandlers.get("el judge-rooms")?.gate).toEqual([]);
    for (const a of Object.values(ACTIONS)) expect(reg.actions.has(a)).toBe(true);
  });
});
