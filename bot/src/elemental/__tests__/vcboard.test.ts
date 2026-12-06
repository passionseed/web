/**
 * @jest-environment node
 */
import type { TeamJson } from "../channels";
import { normalizeSettings } from "../context";
import { parseElementalEnv } from "../env";
import { VCBOARD } from "../copy/vcBoard";
import {
  DM_EVERY_MS,
  StaffDms,
  dmBody,
  feature,
  isTeamVoiceRoom,
  staffJoined,
  teamNotesUrl,
  type DmPorts,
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
const TEAM_2 = "11111111-1111-4111-8111-111111111112";
const WEB_TEAM = "33333333-3333-4333-8333-333333333333";
const VOICE = "400000000000000001";
const VOICE_2 = "400000000000000003";
const TEXT = "400000000000000002";
const OTHER_VOICE = "400000000000000009";
const STAFF = "200000000000000001";
const STUDENT = "200000000000000002";
const BOARD = "https://passionseed.org/whiteboard/22222222-2222-4222-8222-222222222222?focus=frame_1";
const NOTES = `https://www.passionseed.org/hackathon/elemental/team-notes/${WEB_TEAM}`;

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

function setup(over: Partial<DmPorts> = {}, notesLive = true) {
  const sent: { userId: string; content: string }[] = [];
  let clock = 1_000_000;
  const ports: DmPorts = {
    settings: async () => settings,
    teamOfVoice: async (_g, channelId) =>
      channelId === VOICE ? team() : channelId === VOICE_2 ? team({ team_id: TEAM_2, voice_channel_id: VOICE_2, slot: 8 }) : null,
    boardUrl: async () => BOARD,
    hackathonTeamId: async () => WEB_TEAM,
    dm: async (userId, body) => void sent.push({ userId, content: String(body.content) }),
    ...over,
  };
  const dms = new StaffDms(ports, { notesLive, everyMs: DM_EVERY_MS, now: () => clock });
  return { dms, sent, advance: (ms: number) => (clock += ms) };
}

describe("staff dm: who and where", () => {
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

  test("the feature adds no button and no slash command", () => {
    expect(feature.actions).toBeUndefined();
    expect(feature.commands).toBeUndefined();
  });
});

describe("staff dm: content", () => {
  test("the notes page url follows the web contract", () => {
    expect(teamNotesUrl(WEB_TEAM)).toBe(NOTES);
  });

  test("the dm names the team and carries both links, pings nobody, no em dash", () => {
    const body = dmBody({ project: "Rocket", slot: 7, boardUrl: BOARD, notesUrl: NOTES });
    expect(body.content).toBe(VCBOARD.dm({ project: "Rocket", slot: 7, boardUrl: BOARD, notesUrl: NOTES }));
    expect(body.content).toContain("**Rocket**");
    expect(body.content).toContain(`<${BOARD}>`);
    expect(body.content).toContain(`<${NOTES}>`);
    expect(body.content).not.toContain("—");
    expect(body.allowed_mentions).toEqual({ parse: [] });
  });

  test("a project name cannot break the formatting", () => {
    expect(dmBody({ project: "**x**", slot: null, boardUrl: null, notesUrl: null }).content).toContain("\\*\\*x\\*\\*");
  });
});

describe("staff dm: sending and debounce", () => {
  test("a Mentor joining a team voice room gets one DM with the team, whiteboard and notes", async () => {
    const { dms, sent } = setup();
    expect(await dms.onMove(move())).toBe("sent");
    expect(sent).toEqual([{ userId: STAFF, content: dmBody({ project: "Rocket", slot: 7, boardUrl: BOARD, notesUrl: NOTES }).content }]);
  });

  test("a student, Judge, bot, or another channel gets nothing, and a student never reaches the team lookup", async () => {
    const teamOfVoice = jest.fn(async () => team());
    const { dms, sent } = setup({ teamOfVoice });
    expect(await dms.onMove(move({ userId: STUDENT, roleIds: [ROLE.paid, ROLE.fire] }))).toBe("ignored");
    expect(await dms.onMove(move({ roleIds: [ROLE.judge] }))).toBe("ignored");
    expect(await dms.onMove(move({ isBot: true, roleIds: [ROLE.host] }))).toBe("ignored");
    expect(teamOfVoice).not.toHaveBeenCalled();
    const other = setup();
    expect(await other.dms.onMove(move({ to: OTHER_VOICE }))).toBe("ignored");
    expect([...sent, ...other.sent]).toEqual([]);
  });

  test("leaving and rejoining within 10 minutes sends nothing new; after that it sends again", async () => {
    const { dms, sent, advance } = setup();
    await dms.onMove(move());
    await dms.onMove(move({ from: VOICE, to: null }));
    advance(DM_EVERY_MS - 1);
    expect(await dms.onMove(move({ from: null, to: VOICE }))).toBe("debounced");
    advance(1);
    expect(await dms.onMove(move({ from: OTHER_VOICE, to: VOICE }))).toBe("sent");
    expect(sent).toHaveLength(2);
  });

  test("debounce is per (staff member, team)", async () => {
    const { dms, sent } = setup();
    await dms.onMove(move());
    expect(await dms.onMove(move({ userId: "200000000000000003", roleIds: [ROLE.helper] }))).toBe("sent");
    expect(await dms.onMove(move({ from: VOICE, to: VOICE_2 }))).toBe("sent");
    expect(sent).toHaveLength(3);
  });

  test("closed DMs (50007) log ids only, never throw, and do not retry on rejoin", async () => {
    const warn = jest.spyOn(console, "warn").mockImplementation(() => undefined);
    const dm = jest.fn(async () => {
      throw Object.assign(new Error("Cannot send messages to this user"), { code: 50007 });
    });
    const { dms } = setup({ dm });
    expect(await dms.onMove(move())).toBe("closed");
    expect(warn.mock.calls).toEqual([[`[elemental] staff dm closed (guild ${GUILD}, user ${STAFF})`]]);
    expect(await dms.onMove(move({ from: OTHER_VOICE, to: VOICE }))).toBe("debounced");
    expect(dm).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });

  test("no notes page (team made in Discord, or the function not deployed) and no whiteboard: the DM says so", async () => {
    const warn = jest.spyOn(console, "warn").mockImplementation(() => undefined);
    const { dms, sent } = setup({
      hackathonTeamId: async () => {
        throw Object.assign(new Error("function does not exist"), { code: "42883" });
      },
      boardUrl: async () => null,
    });
    expect(await dms.onMove(move())).toBe("sent");
    expect(sent[0].content).toBe(dmBody({ project: "Rocket", slot: 7, boardUrl: null, notesUrl: null }).content);
    expect(warn.mock.calls.flat().join(" ")).not.toContain("Rocket");
    const none = setup({ hackathonTeamId: async () => null });
    await none.dms.onMove(move());
    expect(none.sent[0].content).toContain("โน้ตทีมงาน: ทีมนี้ยังไม่มีหน้าโน้ต");
    warn.mockRestore();
  });

  test("ELEMENTAL_TEAM_NOTES_LIVE off (the default): team name and whiteboard only, no notes line, nothing read", async () => {
    const hackathonTeamId = jest.fn(async () => WEB_TEAM);
    const { dms, sent } = setup({ hackathonTeamId }, false);
    expect(await dms.onMove(move())).toBe("sent");
    expect(sent[0].content).toBe(dmBody({ project: "Rocket", slot: 7, boardUrl: BOARD }).content);
    expect(sent[0].content).toContain("**Rocket**");
    expect(sent[0].content).toContain(`<${BOARD}>`);
    expect(sent[0].content).not.toContain("โน้ตทีมงาน");
    expect(sent[0].content).not.toContain("team-notes");
    expect(hackathonTeamId).not.toHaveBeenCalled();
  });

  test("ELEMENTAL_TEAM_NOTES_LIVE on: the notes link is in", async () => {
    const { dms, sent } = setup({}, true);
    await dms.onMove(move());
    expect(sent[0].content).toContain(`โน้ตทีมงาน: <${NOTES}>`);
  });

  test("the env switch: only exactly 1 turns the notes link on", () => {
    const base = { ELEMENTAL_GUILD_IDS: "100000000000000001", ELEMENTAL_DATABASE_URL: "postgres://elemental_bot:x@db.example.invalid:5432/postgres" };
    expect(parseElementalEnv({ ...base, ELEMENTAL_TEAM_NOTES_LIVE: "1" }).teamNotesLive).toBe(true);
    expect(parseElementalEnv(base).teamNotesLive).toBeUndefined();
    expect(parseElementalEnv({ ...base, ELEMENTAL_TEAM_NOTES_LIVE: "0" }).teamNotesLive).toBeUndefined();
    expect(parseElementalEnv({ ...base, ELEMENTAL_TEAM_NOTES_LIVE: "true" }).teamNotesLive).toBeUndefined();
  });

  test("stop forgets every pair", async () => {
    const { dms } = setup();
    await dms.onMove(move());
    dms.stop();
    expect(dms.size).toBe(0);
  });
});
