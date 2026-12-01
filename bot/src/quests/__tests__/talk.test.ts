/**
 * @jest-environment node
 *
 * "คุยกับพี่" in Discord (../talk.ts, ../handlers/talk.ts,
 * 20261201220000_shift_quest_talk): the staff card pings the mentors and
 * carries "ไปเลย"; the help channel post pings the student (and the team only
 * when the database says so) and links the room; the first tap goes to the
 * emptiest work room and greys the button; /admin talk shows the week and who
 * answered.
 */
import { ButtonStyle, ChannelType, MessageFlags } from "discord.js";

import { questCommands } from "../commands";
import { talk, talkAdminView, talkWarnings, type TalkAdmin } from "../handlers/talk";
import { WORKROOMS } from "../workroomsCopy";
import { parseCid } from "../ids";
import { renderDelivery, outboxView } from "../outbox";
import { markGone, pickTalkRoom, pickWorkRoom, renderTalk, roomUrl, talkAnswerFrom, talkAnsweredParams, talkRows, talkStep, type RoomLike } from "../talk";
import { TALK_ADMIN, TALK_ANSWERED, TALK_CARD, TALK_GO, TALK_MISSED } from "../talkCopy";
import { renderView } from "../ui";
import { QuestDbError, QuestError, type QuestApi } from "../api";
import { customIds, viewText } from "../test-helpers/view";

const STUDENT = "300000000000000001";
const MATE = "300000000000000002";
const MENTOR = "300000000000000003";
const ROLE = "300000000000000009";
const GUILD = "300000000000000100";
const CATEGORY = "300000000000000200";
const ROOM1 = "300000000000000201";
const ROOM2 = "300000000000000202";
const TALK = "11111111-2222-4333-8444-555555555555";
const CAMPFIRE = "300000000000000300";
const STUDENT_ROLE = "300000000000000010";

/** A voice channel that the given roles may see and join (permissionsFor as discord.js answers it). */
function voice(id: string, open: string[], type: ChannelType = ChannelType.GuildVoice): RoomLike {
  return { id, name: "กองไฟ", type, parentId: null, permissionsFor: (role) => ({ has: () => open.includes(role) }) };
}

function workrooms(people: [number, number]): RoomLike[] {
  return [
    { id: CATEGORY, name: WORKROOMS.category, type: ChannelType.GuildCategory, parentId: null },
    { id: ROOM1, name: WORKROOMS.rooms[0], type: ChannelType.GuildVoice, parentId: CATEGORY, members: { size: people[0] } },
    { id: ROOM2, name: WORKROOMS.rooms[1], type: ChannelType.GuildVoice, parentId: CATEGORY, members: { size: people[1] } },
  ];
}

function fakeApi(answers: Record<string, unknown>): QuestApi & { call: jest.Mock } {
  const call = jest.fn(async (fn: string) => {
    const a = answers[fn];
    if (a instanceof Error) throw a;
    return a;
  });
  return { call, rows: jest.fn() } as unknown as QuestApi & { call: jest.Mock };
}

describe("the staff card (talk_request)", () => {
  const params = { kind: "progress", talk_id: TALK, summary: "ทำหน้าแรกเสร็จแล้ว", pings: { roleId: ROLE, userIds: [MENTOR] } };

  it("names the student, quotes their line, and pings only the mentors", () => {
    const post = renderTalk("talk_request", params, STUDENT, null)!;
    expect(post.title).toBe(TALK_CARD.title("progress"));
    expect(post.body).toContain(`<@${STUDENT}>`);
    expect(post.body).toContain("> ทำหน้าแรกเสร็จแล้ว");
    expect(post.body).toContain(`<@&${ROLE}>`);
    expect(post.mentionRoleIds).toEqual([ROLE]);
    expect(post.mentionUserIds).toEqual([MENTOR]);
    expect(post.mentionUserIds).not.toContain(STUDENT);
  });

  it("carries one green ไปเลย button for this request", () => {
    const rows = talkRows("talk_request", params, GUILD);
    const card = renderView(outboxView("talk_request", renderDelivery("talk_request", params, STUDENT, null)!, null, rows), { ephemeral: false });
    const ids = customIds(card);
    expect(ids).toHaveLength(1);
    expect(parseCid(ids[0])).toEqual({ action: "tk_go", args: [TALK] });
    expect(card.flags).toBe(MessageFlags.IsComponentsV2);
    expect(talkRows("talk_request", { talk_id: "not-a-uuid" }, GUILD)).toEqual([]);
  });

  it("escapes the student's line", () => {
    const post = renderTalk("talk_request", { ...params, summary: "@everyone <@&1> **x**" }, STUDENT, null)!;
    expect(post.body).not.toContain("@everyone ");
    expect(post.body).not.toContain("<@&1>");
  });
});

describe("the help channel post (talk_answered)", () => {
  it("pings the student and the team the database allowed, names the mentor without a ping, links the room", () => {
    const post = renderTalk("talk_answered", { room_channel_id: ROOM1, team_user_ids: [MATE, STUDENT] }, STUDENT, MENTOR)!;
    expect(post.title).toBe(TALK_ANSWERED.title);
    expect(post.body).toContain(`<@${STUDENT}> <@${MATE}>`);
    expect(post.body).toContain(`<@${MENTOR}>`);
    expect(post.body).toContain(`<#${ROOM1}>`);
    expect(post.body).toContain(TALK_ANSWERED.team);
    expect(post.mentionUserIds).toEqual([STUDENT, MATE]);
    const rows = talkRows("talk_answered", { room_channel_id: ROOM1 }, GUILD);
    const card = renderView(outboxView("talk_answered", post, null, rows), { ephemeral: false });
    expect(JSON.stringify(card.components)).toContain(`https://discord.com/channels/${GUILD}/${ROOM1}`);
  });

  it("asks the student to bring their team when the team is not pinged", () => {
    const post = renderTalk("talk_answered", { room_channel_id: ROOM1, team_user_ids: [] }, STUDENT, MENTOR)!;
    expect(post.mentionUserIds).toEqual([STUDENT]);
    expect(post.body).toContain(TALK_ANSWERED.bringTeam);
  });

  it("reads the teammates at send time; a failed read pings only the student; a gone request is permanent", async () => {
    expect(await talkAnsweredParams(fakeApi({ shift_quest_talk_post: { team_user_ids: [MATE, "bad"] } }), { talk_id: TALK }))
      .toEqual({ talk_id: TALK, team_user_ids: [MATE] });
    expect(await talkAnsweredParams(fakeApi({ shift_quest_talk_post: new Error("boom") }), { talk_id: TALK }))
      .toEqual({ talk_id: TALK, team_user_ids: [] });
    await expect(talkAnsweredParams(fakeApi({ shift_quest_talk_post: null }), { talk_id: TALK })).rejects.toMatchObject({ permanent: true });
  });
});

describe("the note when nobody went (talk_missed)", () => {
  it("pings only the student, blames nobody", () => {
    const post = renderTalk("talk_missed", { kind: "stuck" }, STUDENT, null)!;
    expect(post.body).toBe(`<@${STUDENT}> ${TALK_MISSED.body}`);
    expect(post.mentionUserIds).toEqual([STUDENT]);
    expect(`${post.title}${post.body}${post.note}`).not.toMatch(/—|น้องๆ/);
  });
});

describe("the room", () => {
  it("picks the emptiest work room, the first on a tie", () => {
    expect(pickWorkRoom(workrooms([0, 0]))).toBe(ROOM1);
    expect(pickWorkRoom(workrooms([3, 1]))).toBe(ROOM2);
  });

  it("has no room without the work rooms", () => {
    expect(pickWorkRoom([{ id: ROOM1, name: "general", type: ChannelType.GuildVoice, parentId: null }])).toBeNull();
  });

  it("goes to a work room whenever one exists, even with a campfire", () => {
    const campfire = { id: CAMPFIRE, studentRoleIds: [STUDENT_ROLE], everyoneId: GUILD };
    expect(pickTalkRoom([...workrooms([4, 4]), voice(CAMPFIRE, [STUDENT_ROLE])], campfire)).toEqual({ id: ROOM1, campfire: false });
  });

  it("falls back to the campfire's voice channel when no work room exists", () => {
    const campfire = { id: CAMPFIRE, studentRoleIds: [STUDENT_ROLE], everyoneId: GUILD };
    expect(pickTalkRoom([voice(CAMPFIRE, [STUDENT_ROLE])], campfire)).toEqual({ id: CAMPFIRE, campfire: true });
    // A stage channel is a voice room too; @everyone counts while no student role is set.
    expect(pickTalkRoom([voice(CAMPFIRE, [GUILD], ChannelType.GuildStageVoice)], { ...campfire, studentRoleIds: [] })).toEqual({ id: CAMPFIRE, campfire: true });
  });

  it("never falls back to a campfire students cannot open, a text channel, one the bot cannot see, or none", () => {
    const campfire = { id: CAMPFIRE, studentRoleIds: [STUDENT_ROLE], everyoneId: GUILD };
    expect(pickTalkRoom([voice(CAMPFIRE, ["staff-only"])], campfire)).toBeNull();
    expect(pickTalkRoom([voice(CAMPFIRE, [STUDENT_ROLE], ChannelType.GuildText)], campfire)).toBeNull();
    expect(pickTalkRoom([{ id: CAMPFIRE, name: "กองไฟ", type: ChannelType.GuildVoice, parentId: null }], campfire)).toBeNull();
    expect(pickTalkRoom([], campfire)).toBeNull();
    expect(pickTalkRoom([voice(CAMPFIRE, [STUDENT_ROLE])], { ...campfire, id: null })).toBeNull();
    expect(pickTalkRoom([voice(CAMPFIRE, [STUDENT_ROLE])], null)).toBeNull();
  });

  it("builds a Discord link only from ids", () => {
    expect(roomUrl(GUILD, ROOM1)).toBe(`https://discord.com/channels/${GUILD}/${ROOM1}`);
    expect(roomUrl(GUILD, "x")).toBeNull();
    expect(roomUrl(null, ROOM1)).toBeNull();
  });
});

describe("ไปเลย (tk_go)", () => {
  function interaction(components: unknown[]) {
    const i = {
      customId: `sq|tk_go|${TALK}`,
      guild: { id: GUILD, channels: { cache: new Map(workrooms([2, 0]).map((c) => [c.id, c])) } },
      message: { components: components.map((c) => ({ toJSON: () => c })) },
      replied: false,
      deferred: false,
      isButton: () => true,
      isMessageComponent: () => true,
      isChatInputCommand: () => false,
      update: jest.fn(async () => {
        i.replied = true;
      }),
      reply: jest.fn(async () => {
        i.replied = true;
      }),
      followUp: jest.fn(async () => undefined),
    };
    return i;
  }
  const card = [{ type: 17, components: [{ type: 10, content: "card" }, { type: 1, components: [{ type: 2, custom_id: `sq|tk_go|${TALK}`, label: TALK_CARD.go, style: ButtonStyle.Success }] }] }];
  const ctx = (api: QuestApi, roles: string[] = ["reviewer"], campfire: string | null = null) =>
    ({
      api,
      userId: MENTOR,
      name: "พี่ทดสอบ",
      memberRoleIds: [],
      session: { roles, settings: { student_role_ids: [STUDENT_ROLE] } },
      campfire: () => ({ channel: campfire, sitters: 0 }),
    }) as never;

  it("records the answer in the emptiest room, greys the button, and sends the mentor the room privately", async () => {
    const api = fakeApi({ shift_quest_talk_answer: { first: true, room_channel_id: ROOM2, answered_by_user_id: MENTOR, answered_at: 1 } });
    const i = interaction(card);
    await talk.actions!.tk_go(i as never, ctx(api), [TALK]);
    expect(api.call).toHaveBeenCalledWith("shift_quest_talk_answer", MENTOR, TALK, ROOM2);
    const update = (i.update.mock.calls as unknown as [Record<string, any>][])[0][0];
    expect(update.allowedMentions).toEqual({ parse: [] });
    const button = update.components[0].components[1].components[0];
    expect(button).toMatchObject({ disabled: true, label: TALK_CARD.gone("พี่ทดสอบ") });
    const followUp = (i.followUp.mock.calls as unknown as [unknown][])[0][0];
    expect(viewText(followUp)).toContain(`<#${ROOM2}>`);
    expect((followUp as { flags: number }).flags & MessageFlags.Ephemeral).toBeTruthy();
  });

  it("a later tap changes nothing on the card and says who went", async () => {
    const api = fakeApi({ shift_quest_talk_answer: { first: false, room_channel_id: ROOM1, answered_by_user_id: "300000000000000004" } });
    const i = interaction(card);
    await talk.actions!.tk_go(i as never, ctx(api), [TALK]);
    expect(i.update).not.toHaveBeenCalled();
    const reply = (i.reply.mock.calls as unknown as [unknown][])[0][0];
    expect(viewText(reply)).toContain(TALK_GO.taken("300000000000000004", ROOM1));
  });

  it("is for mentors only, and needs a work room or an open campfire", async () => {
    const api = fakeApi({});
    await expect(talk.actions!.tk_go(interaction(card) as never, ctx(api, []), [TALK])).rejects.toThrow();
    const noRooms = interaction(card);
    noRooms.guild.channels.cache = new Map();
    await expect(talk.actions!.tk_go(noRooms as never, ctx(api), [TALK])).rejects.toThrow(TALK_GO.noRoom);
    // A campfire students cannot open is no fallback.
    const locked = interaction(card);
    locked.guild.channels.cache = new Map([[CAMPFIRE, voice(CAMPFIRE, ["staff-only"])]]);
    await expect(talk.actions!.tk_go(locked as never, ctx(api, ["reviewer"], CAMPFIRE), [TALK])).rejects.toThrow(TALK_GO.noRoom);
    expect(api.call).not.toHaveBeenCalled();
  });

  it("goes to the campfire's voice channel when no work room exists, and tells only the mentor why", async () => {
    const api = fakeApi({ shift_quest_talk_answer: { first: true, room_channel_id: CAMPFIRE, answered_by_user_id: MENTOR, answered_at: 1 } });
    const i = interaction(card);
    i.guild.channels.cache = new Map([[CAMPFIRE, voice(CAMPFIRE, [STUDENT_ROLE])]]);
    await talk.actions!.tk_go(i as never, ctx(api, ["reviewer"], CAMPFIRE), [TALK]);
    expect(api.call).toHaveBeenCalledWith("shift_quest_talk_answer", MENTOR, TALK, CAMPFIRE);
    const followUp = (i.followUp.mock.calls as unknown as [unknown][])[0][0];
    expect(viewText(followUp)).toContain(`<#${CAMPFIRE}>`);
    expect(viewText(followUp)).toContain(TALK_GO.campfire);
  });

  it("does not mention the campfire when a later tap is told about a work room", async () => {
    const api = fakeApi({ shift_quest_talk_answer: { first: false, room_channel_id: ROOM1, answered_by_user_id: "300000000000000004" } });
    const i = interaction(card);
    i.guild.channels.cache = new Map([[CAMPFIRE, voice(CAMPFIRE, [STUDENT_ROLE])]]);
    await talk.actions!.tk_go(i as never, ctx(api, ["reviewer"], CAMPFIRE), [TALK]);
    const reply = (i.reply.mock.calls as unknown as [unknown][])[0][0];
    expect(viewText(reply)).not.toContain(TALK_GO.campfire);
  });

  it("turns only the tapped button grey", () => {
    const other = { type: 2, custom_id: "sq|other", label: "x" };
    const out = markGone([{ type: 1, components: [other, { type: 2, custom_id: "sq|tk_go|a", label: "go" }] }], "sq|tk_go|a", "done") as any[];
    expect(out[0].components[0]).toEqual(other);
    expect(out[0].components[1]).toMatchObject({ label: "done", disabled: true });
  });

  it("checks the database's answer", () => {
    expect(talkAnswerFrom({ first: true, room_channel_id: ROOM1, answered_by_user_id: MENTOR })).toEqual({ first: true, roomId: ROOM1, answeredBy: MENTOR });
    expect(talkAnswerFrom({ first: "yes", room_channel_id: ROOM1 })).toBeNull();
    expect(talkAnswerFrom({ first: true, room_channel_id: "x" })).toBeNull();
  });
});

describe("/admin talk", () => {
  const admin: TalkAdmin = {
    enabled: true,
    from: "19:00",
    to: "22:00",
    open: false,
    week: { asked: 5, answered: 3, answered_late: 1, missed: 2, waiting: 0, median_minutes: "6.5" },
    recent: [
      { asked_at: 1796124600, kind: "progress", status: "answered", minutes: "6.0", student_user_id: STUDENT, answered_by_user_id: MENTOR },
      { asked_at: 1796124000, kind: "stuck", status: "missed", minutes: null, student_user_id: MATE, answered_by_user_id: null },
    ],
  };

  it("shows the switch, the hours, the week with the median, and who answered when", () => {
    const text = viewText(renderView(talkAdminView(admin)));
    expect(text).toContain(TALK_ADMIN.on("19:00", "22:00", false));
    expect(text).toContain(TALK_ADMIN.week(5, 3, 1, 2, 0));
    expect(text).toContain(TALK_ADMIN.median(6.5));
    expect(text).toContain(`<@${MENTOR}> ใน 6 นาที`);
    expect(text).toContain(TALK_ADMIN.status.missed);
  });

  it("lists what still blocks it", () => {
    expect(talkWarnings({}, [])).toEqual([TALK_ADMIN.warnStaff, TALK_ADMIN.warnHelp, TALK_ADMIN.warnRole, TALK_ADMIN.warnRooms]);
    expect(talkWarnings({ staff_channel_id: "1", help_channel_id: "2", reviewer_role_set: true }, workrooms([0, 0]))).toEqual([]);
    // No work room but a campfire: a note that ไปเลย goes to the campfire, not a warning.
    expect(talkWarnings({ staff_channel_id: "1", help_channel_id: "2", reviewer_role_set: true, coworking_channel_id: CAMPFIRE }, [])).toEqual([TALK_ADMIN.noteCampfire]);
  });

  it("is registered with state, from and to, and talk is a feature switch", () => {
    const adminCommand = questCommands().find((c) => c.name === "admin") as { options: { name: string; options?: { name: string; choices?: { value: string }[] }[] }[] };
    const sub = adminCommand.options.find((o) => o.name === "talk");
    expect(sub?.options?.map((o) => o.name)).toEqual(["state", "from", "to"]);
    const feature = adminCommand.options.find((o) => o.name === "feature");
    expect(feature?.options?.[0].choices?.map((c) => c.value)).toContain("talk");
    expect(adminCommand.options.length).toBeLessThanOrEqual(25);
  });
});

describe("the minute sweep", () => {
  it("is quiet before the migration and logs a failure once per reason", async () => {
    const log = jest.fn();
    const missing = fakeApi({ shift_quest_talk_sweep: new QuestDbError("shift_quest_talk_sweep", "42883") });
    await talkStep(missing, log)();
    expect(log).not.toHaveBeenCalled();
    const failing = fakeApi({ shift_quest_talk_sweep: new QuestError("db_error", "x") });
    const step = talkStep(failing, log);
    await step();
    await step();
    expect(log).toHaveBeenCalledTimes(1);
  });
});
