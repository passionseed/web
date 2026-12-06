/**
 * @jest-environment node
 */
import { type Client } from "discord.js";

import type { TeamJson } from "../channels";
import { normalizeSettings, type ElCtx, type ElementalRuntime } from "../context";
import { VCBOARD } from "../copy/vcBoard";
import { parseCid } from "../ids";
import {
  LINE_KEEP_MS,
  RoomLines,
  VCBOARD_ACTION,
  canOpenBoard,
  commentUrl,
  feature,
  isTeamVoiceRoom,
  lineBody,
  staffJoined,
  type LinePorts,
  type LineTimers,
  type VoiceMove,
} from "../features/vcboard";

// Made-up snowflakes and ids only.
const GUILD = "100000000000000001";
const ROLE = {
  host: "300000000000000001",
  helper: "300000000000000002",
  mentor: "300000000000000003",
  judge: "300000000000000004",
  safety: "300000000000000005",
  paid: "300000000000000006",
  fire: "300000000000000013",
};
const settings = normalizeSettings({ guild_id: GUILD, edition: "elemental-dryrun", edition_kind: "rehearsal", roles: ROLE }, GUILD)!;
const TEAM_ID = "11111111-1111-4111-8111-111111111111";
const VOICE = "400000000000000001";
const TEXT = "400000000000000002";
const OTHER_VOICE = "400000000000000009";
const STAFF = "200000000000000001";
const STUDENT = "200000000000000002";
const BOT = "200000000000000099";

const team = (over: Partial<TeamJson> = {}): TeamJson =>
  ({
    team_id: TEAM_ID,
    edition: "elemental-dryrun",
    status: "active",
    slot: 7,
    element: "fire",
    project_name: "Rocket",
    channel_id: TEXT,
    voice_channel_id: VOICE,
    lit: true,
    member_ids: [STUDENT],
    invites: [],
    ...over,
  }) as TeamJson;

const move = (over: Partial<VoiceMove> = {}): VoiceMove => ({
  guildId: GUILD,
  userId: STAFF,
  isBot: false,
  roleIds: [ROLE.mentor],
  from: null,
  to: VOICE,
  ...over,
});

/** Timers that run only when the test says so. */
function fakeTimers() {
  let next = 1;
  const pending = new Map<number, { run: () => void; ms: number }>();
  const timers: LineTimers = {
    set: (run, ms) => {
      const id = next++;
      pending.set(id, { run, ms });
      return id;
    },
    clear: (handle) => void pending.delete(handle as number),
  };
  return {
    timers,
    pending,
    fire() {
      const all = [...pending.values()];
      pending.clear();
      for (const t of all) t.run();
    },
  };
}

function ports(over: Partial<LinePorts> = {}) {
  const posted: { channelId: string; content: unknown }[] = [];
  const removed: string[] = [];
  let n = 0;
  const p: LinePorts = {
    settings: async () => settings,
    teamOfVoice: async (_g, channelId) => (channelId === VOICE ? team() : null),
    post: async (channelId, body) => {
      posted.push({ channelId, content: body.content });
      return `50000000000000000${n++}`;
    },
    remove: async (_c, messageId) => void removed.push(messageId),
    ...over,
  };
  return { p, posted, removed };
}

describe("vc whiteboard: who triggers it", () => {
  test("Host, Helper and Mentor joining trigger; students, Judge, Safety alone and bots do not", () => {
    for (const role of [ROLE.host, ROLE.helper, ROLE.mentor]) expect(staffJoined(move({ roleIds: [role] }), settings)).toBe(VOICE);
    expect(staffJoined(move({ roleIds: [ROLE.paid, ROLE.fire] }), settings)).toBeNull();
    expect(staffJoined(move({ roleIds: [ROLE.judge] }), settings)).toBeNull();
    expect(staffJoined(move({ roleIds: [ROLE.safety] }), settings)).toBeNull();
    expect(staffJoined(move({ isBot: true, roleIds: [ROLE.host] }), settings)).toBeNull();
  });

  test("a leave, or a change within the same channel (mute, camera), is not a join", () => {
    expect(staffJoined(move({ from: VOICE, to: null }), settings)).toBeNull();
    expect(staffJoined(move({ from: VOICE, to: VOICE }), settings)).toBeNull();
    expect(staffJoined(move({ from: OTHER_VOICE, to: VOICE }), settings)).toBe(VOICE);
  });

  test("only a live team's own voice room counts", () => {
    expect(isTeamVoiceRoom(team(), VOICE)).toBe(true);
    expect(isTeamVoiceRoom(team(), TEXT)).toBe(false);
    expect(isTeamVoiceRoom(team({ voice_channel_id: null }), VOICE)).toBe(false);
    expect(isTeamVoiceRoom(team({ status: "archived" }), VOICE)).toBe(false);
    expect(isTeamVoiceRoom(null, VOICE)).toBe(false);
  });

  test("the line mentions without pinging and carries the team's button", () => {
    const body = lineBody(STAFF, TEAM_ID);
    expect(body.content).toBe(VCBOARD.line(STAFF));
    expect(body.content).not.toContain("—");
    expect(body.allowed_mentions).toEqual({ parse: [] });
    const button = (body.components as { components: { custom_id: string; label: string }[] }[])[0].components[0];
    expect(button.label).toBe("เปิดไวท์บอร์ด");
    expect(parseCid(button.custom_id)).toEqual({ action: VCBOARD_ACTION, args: [TEAM_ID] });
  });
});

describe("vc whiteboard: posting and debounce", () => {
  test("a Mentor joining a team voice room posts one line there", async () => {
    const { p, posted } = ports();
    const lines = new RoomLines(p, LINE_KEEP_MS, fakeTimers().timers);
    expect(await lines.onMove(move())).toBe("posted");
    expect(posted).toEqual([{ channelId: VOICE, content: VCBOARD.line(STAFF) }]);
  });

  test("a student, a bot, or another channel posts nothing and never reads the team", async () => {
    const teamOfVoice = jest.fn(async () => team());
    const { p, posted } = ports({ teamOfVoice });
    const lines = new RoomLines(p, LINE_KEEP_MS, fakeTimers().timers);
    expect(await lines.onMove(move({ userId: STUDENT, roleIds: [ROLE.paid] }))).toBe("ignored");
    expect(await lines.onMove(move({ userId: BOT, isBot: true, roleIds: [ROLE.host] }))).toBe("ignored");
    expect(teamOfVoice).not.toHaveBeenCalled();
    const other = ports();
    expect(await new RoomLines(other.p, LINE_KEEP_MS, fakeTimers().timers).onMove(move({ to: OTHER_VOICE }))).toBe("ignored");
    expect([...posted, ...other.posted]).toEqual([]);
  });

  test("leaving and rejoining within the window keeps the old line and posts nothing", async () => {
    const t = fakeTimers();
    const { p, posted, removed } = ports();
    const lines = new RoomLines(p, LINE_KEEP_MS, t.timers);
    await lines.onMove(move());
    await lines.onMove(move({ from: VOICE, to: null }));
    expect(t.pending.size).toBe(1);
    expect([...t.pending.values()][0].ms).toBe(LINE_KEEP_MS);
    expect(await lines.onMove(move({ from: null, to: VOICE }))).toBe("kept");
    expect(t.pending.size).toBe(0);
    expect(posted).toHaveLength(1);
    expect(removed).toEqual([]);
  });

  test("after leaving, the line is deleted once the window passes; a later join posts again", async () => {
    const t = fakeTimers();
    const { p, posted, removed } = ports();
    const lines = new RoomLines(p, LINE_KEEP_MS, t.timers);
    await lines.onMove(move());
    await lines.onMove(move({ from: VOICE, to: OTHER_VOICE }));
    t.fire();
    await Promise.resolve();
    expect(removed).toEqual(["500000000000000000"]);
    expect(lines.size).toBe(0);
    expect(await lines.onMove(move({ from: OTHER_VOICE, to: VOICE }))).toBe("posted");
    expect(posted).toHaveLength(2);
  });

  test("debounce is per staff member: a second Mentor gets their own line", async () => {
    const { p, posted } = ports();
    const lines = new RoomLines(p, LINE_KEEP_MS, fakeTimers().timers);
    await lines.onMove(move());
    expect(await lines.onMove(move({ userId: "200000000000000003", roleIds: [ROLE.helper] }))).toBe("posted");
    expect(posted).toHaveLength(2);
  });

  test("two quick joins while the post is in flight post once", async () => {
    let release: () => void = () => undefined;
    const post = jest.fn(() => new Promise<string>((resolve) => (release = () => resolve("500000000000000000"))));
    const lines = new RoomLines(ports({ post }).p, LINE_KEEP_MS, fakeTimers().timers);
    const first = lines.onMove(move());
    await new Promise((r) => setImmediate(r));
    expect(await lines.onMove(move({ from: VOICE, to: VOICE }))).toBe("ignored");
    expect(await lines.onMove(move({ from: OTHER_VOICE, to: VOICE }))).toBe("kept");
    release();
    expect(await first).toBe("posted");
    expect(post).toHaveBeenCalledTimes(1);
  });

  test("no permission to post: logs ids and a code only, never throws, and does not retry on rejoin", async () => {
    const warn = jest.spyOn(console, "warn").mockImplementation(() => undefined);
    const post = jest.fn(async () => {
      throw Object.assign(new Error("Missing Permissions"), { code: 50013 });
    });
    const lines = new RoomLines(ports({ post }).p, LINE_KEEP_MS, fakeTimers().timers);
    expect(await lines.onMove(move())).toBe("failed");
    expect(warn).toHaveBeenCalledWith(`[elemental] vc whiteboard line not posted (guild ${GUILD}, channel ${VOICE}, 50013)`);
    expect(await lines.onMove(move({ from: OTHER_VOICE, to: VOICE }))).toBe("kept");
    expect(post).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });

  test("stop clears every timer", async () => {
    const t = fakeTimers();
    const lines = new RoomLines(ports().p, LINE_KEEP_MS, t.timers);
    await lines.onMove(move());
    await lines.onMove(move({ from: VOICE, to: null }));
    lines.stop();
    expect(t.pending.size).toBe(0);
    expect(lines.size).toBe(0);
  });
});

describe("vc whiteboard: the button", () => {
  const BOT_USER = "200000000000000098";
  const URL = "https://passionseed.org/whiteboard/22222222-2222-4222-8222-222222222222?focus=frame_1";

  function press(roleIds: string[], pins: unknown[] = [{ message: { id: "600000000000000001", content: `🌱 ${URL}`, author: { id: BOT_USER } } }]) {
    const replies: string[] = [];
    const i = { replied: false, deferred: true, editReply: async (o: { content: string }) => void replies.push(o.content) };
    const get = jest.fn(async () => ({ items: pins }));
    const rt = { client: { rest: { get }, user: { id: BOT_USER } } as unknown as Client } as ElementalRuntime;
    const call = jest.fn(async () => team());
    const ctx = { rt, api: { call }, guildId: GUILD, userId: STAFF, channelId: VOICE, memberRoleIds: roleIds, settings } as unknown as ElCtx;
    const run = () => feature.actions![VCBOARD_ACTION].run(i as never, ctx, [TEAM_ID]);
    return { run, replies, get, call };
  }

  test("only Host, Helper and Mentor may open it", () => {
    expect(canOpenBoard([ROLE.host], settings)).toBe(true);
    expect(canOpenBoard([ROLE.helper], settings)).toBe(true);
    expect(canOpenBoard([ROLE.mentor], settings)).toBe(true);
    expect(canOpenBoard([ROLE.judge], settings)).toBe(false);
    expect(canOpenBoard([ROLE.safety], settings)).toBe(false);
    expect(canOpenBoard([ROLE.paid, ROLE.fire], settings)).toBe(false);
  });

  test("a Mentor gets the team's pinned canvas link, privately", async () => {
    const { run, replies } = press([ROLE.mentor]);
    await run();
    expect(feature.actions![VCBOARD_ACTION].ack).toBe("ephemeral");
    expect(replies).toEqual([VCBOARD.link(7, { board: URL, comment: `${URL}&comment=1` })]);
    expect(replies[0]).toContain(`<${URL}>`);
    expect(replies[0]).toContain(`<${URL}&comment=1>`);
  });

  test("a student is refused and nothing is read", async () => {
    const { run, replies, get, call } = press([ROLE.paid, ROLE.fire]);
    await run();
    expect(replies).toEqual([VCBOARD.notStaff]);
    expect(call).not.toHaveBeenCalled();
    expect(get).not.toHaveBeenCalled();
    expect(replies.join()).not.toContain("whiteboard/");
  });

  test("the comment link keeps the board and frame and adds comment=1", () => {
    expect(commentUrl(URL)).toBe(`${URL}&comment=1`);
    expect(commentUrl("https://passionseed.org/whiteboard/22222222-2222-4222-8222-222222222222")).toBe(
      "https://passionseed.org/whiteboard/22222222-2222-4222-8222-222222222222?comment=1",
    );
  });

  test("a team with no canvas pin says so", async () => {
    const { run, replies } = press([ROLE.helper], []);
    await run();
    expect(replies).toEqual([VCBOARD.none]);
  });
});
