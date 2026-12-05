/** @jest-environment node */
const call = jest.fn();
const available = jest.fn();
jest.mock("../canvas", () => ({ linkedCanvasAvailable: (...args: unknown[]) => available(...args) }));

jest.mock("../db", () => ({
  questApi: () => ({ call, rows: jest.fn() }),
}));

// 20261130100000's reads and the open record have their own tests (daily.test.ts): kept out of the call lists here.
const recordIslandOpen = jest.fn();
jest.mock("../daily", () => ({
  recordIslandOpen: (...args: unknown[]) => recordIslandOpen(...args),
  dailyOf: async () => null,
  adminOpensOf: async () => null,
}));

// The SHIFT cohort calendar (shift-voice's): no round in session unless a test says so.
const mockRounds = { live: new Set<string>() };
jest.mock("@/lib/shift/voiceWindow", () => ({ roundsInSession: () => mockRounds.live }));

// The SHIFT application lookup (service-role Supabase) behind consentOf: nothing new on file.
const importShiftConsent = jest.fn();
jest.mock("@/lib/shift-island/consent/shiftImport", () => ({
  importShiftConsent: (...args: unknown[]) => importShiftConsent(...args),
  ShiftImportError: class ShiftImportError extends Error {},
}));

import { QuestDbError, QuestError } from "@/bot/src/quests/api";

import { getIslandMap, getIslandPage } from "../page";
import type { ReadyViewer } from "../types";

const ACTOR = "123456789012345678";

const USER_ID = "0b7f4a52-5c1e-4c9b-9f27-6f0f3c1d2e3a";

const viewer: ReadyViewer = {
  state: "ready",
  me: { name: "Mint", avatarUrl: null, staff: false },
  actor: ACTOR,
  userId: USER_ID,
  session: {
    member_id: "m1",
    onboarded: true,
    roles: [],
    current_project_id: null,
    unread: 3,
    prefs: null,
    settings: {
      student_role_ids: ["r"],
      awards: false,
      redemption: false,
      sharing: false,
      reminders: false,
      reward_terms: null,
      redemption_terms: null,
    },
  },
};

const project = {
  id: "p1",
  name: "Lamp",
  route: "software",
  slot: 4,
  stage: 1,
  milestones_done: [2],
  next_milestone: 1,
  show_name: false,
  name_visible: false,
};

const map = {
  plots: [{ slot: 4, stage: 1, visitor: false, key: false, helper: false, lantern: false, name: null, mine: true }],
  goal: null,
  season: null,
};

const GUILD = "111111111111111111";
const CHANNEL = "222222222222222222";
/** shift_quest_campfire with names = false, as the database answers while the bot beats. */
const FIRE = { channel_id: CHANNEL, guild_id: GUILD, live: true, count: 2, names: null };
const JOIN_URL = `https://discord.com/channels/${GUILD}/${CHANNEL}`;
/** shift_quest_island_links: the suggestions forum an admin set. */
const ENV_GUILD = "444444444444444444";
const SUGGEST = "555555555555555555";
const LINKS = { suggest_channel_id: SUGGEST };
const SUGGEST_URL = `https://discord.com/channels/${ENV_GUILD}/${SUGGEST}`;
const savedGuild = process.env.DISCORD_SHIFT_GUILD_ID;

/** shift_quest_character: counts only, snake_case. */
const CHARACTER_ROW = {
  stage: 3,
  main: { team: 3, mine: 2 },
  side: { team: 4, mine: 1 },
  community: { milestones: 1, mine: 2, thanks: 5 },
  checkins: { days_active: 12, this_week: 3, run: 4 },
  coins: { live: true, shop_live: false, balance: 1300, reserved: 0 },
};
const CHARACTER = {
  stage: 3,
  main: { team: 3, mine: 2 },
  side: { team: 4, mine: 1 },
  community: { milestones: 1, mine: 2, thanks: 5 },
  checkins: { daysActive: 12, thisWeek: 3, run: 4 },
  coins: { live: true, shopLive: false, balance: 1300, reserved: 0 },
};
/** shift_quest_consent_get: a parent link waiting. */
const CONSENT_ROW = { required: true, state: "waiting", basis: null, ai: false, ok: false, link_expires_at: "2026-11-25T08:00:00Z", adult_age: 20 };
const CONSENT = { required: true, state: "waiting", basis: null, ai: false, ok: false, linkExpiresAt: "2026-11-25T08:00:00Z", adultAge: 20, parentSaidNo: false };
/** shift_quest_island_news with the digest on. */
const NEWS_ROW = {
  enabled: true,
  day: "2026-11-11",
  week_of: null,
  teams: [{ slot: 4, name: "Lamp", day: { summary: "ทีมทดสอบโคมไฟกับผู้ใช้ 3 คน", no_update: false, created_at: "2026-11-11T13:00:00Z" }, week: null }],
};
const NEWS = {
  enabled: true,
  day: "2026-11-11",
  weekOf: null,
  teams: [{ slot: 4, name: "Lamp", day: { summary: "ทีมทดสอบโคมไฟกับผู้ใช้ 3 คน", noUpdate: false, at: "2026-11-11T13:00:00Z", day: null }, week: null }],
};
/** The player round's reads, answered. */
const PLAYER = { shift_quest_character: CHARACTER_ROW, shift_quest_consent_get: CONSENT_ROW, shift_quest_island_news: NEWS_ROW };

function respond(responses: Record<string, unknown>) {
  call.mockImplementation(async (fn: string) => {
    if (fn === "shift_quest_project_list" && !(fn in responses)) return [];
    if (!(fn in responses)) throw new Error(`unexpected ${fn}`);
    const value = responses[fn];
    if (value instanceof Error) throw value;
    return value;
  });
}

beforeEach(() => {
  call.mockReset();
  available.mockReset().mockResolvedValue(true);
  importShiftConsent.mockReset().mockResolvedValue(null);
  process.env.DISCORD_SHIFT_GUILD_ID = ENV_GUILD;
  jest.spyOn(console, "error").mockImplementation(() => undefined);
});

afterEach(() => {
  jest.restoreAllMocks();
  if (savedGuild === undefined) delete process.env.DISCORD_SHIFT_GUILD_ID;
  else process.env.DISCORD_SHIFT_GUILD_ID = savedGuild;
});

describe("getIslandPage", () => {
  it("loads the island, the map, the board and the canvas link for a student with a project", async () => {
    const board = { project: { id: "p1", route: "software", stage: 1, milestones_done: [2] }, main: [], side: [], proposed: [], help_open: [] };
    respond({
      shift_quest_island: { project, milestones: [], taps_today: 1, resting: false, season: null },
      shift_quest_island_map: map,
      shift_quest_board: board,
      shift_quest_canvas_get: null,
      shift_quest_campfire: FIRE,
      shift_quest_island_links: LINKS,
      ...PLAYER,
    });

    const page = await getIslandPage(viewer);
    expect(call.mock.calls.map(([fn, ...args]) => [fn, args])).toEqual([
      ["shift_quest_island", [ACTOR]],
      ["shift_quest_island_map", [ACTOR]],
      ["shift_quest_island_links", [ACTOR]],
      ["shift_quest_character", [ACTOR]],
      ["shift_quest_consent_get", [ACTOR]],
      ["shift_quest_island_news", [ACTOR]],
      // Roots (schema 10): the version first; this database does not answer it, so no roots are read.
      ["shift_quest_schema_version", []],
      // The deep fire (schema 22): read straight away (no version check); unanswered here, so none.
      ["shift_quest_deepfire", [ACTOR]],
      // The away state (schema 23): read straight away too; unanswered here, so none.
      ["shift_quest_away_state", [ACTOR]],
      // Builds (20261130110000): read straight away too; unanswered here, so none.
      ["shift_quest_builds", [ACTOR]],
      // People on the island (20261130120000): read straight away too; unanswered here, so none.
      ["shift_quest_social", [ACTOR]],
      // The update round (20261130140000): read straight away too; unanswered here, so none.
      ["shift_quest_update_round", [ACTOR]],
      // Time together (20261130150000): read straight away too; unanswered here, so none.
      ["shift_quest_together", [ACTOR]],
      // P'Seed's encounter (20261130160000): read straight away too; unanswered here, so none.
      ["shift_quest_encounters", [ACTOR]],
      // คุยกับพี่ (20261201220000): read straight away too; unanswered here, so no button.
      ["shift_quest_talk_state", [ACTOR]],
      // Tree styles (schema 13): the same unanswered version read, retried by each optional reader.
      ["shift_quest_schema_version", []],
      // Photos (schema 14): asked once more; unanswered, so no photos.
      ["shift_quest_schema_version", []],
      ["shift_quest_board", [ACTOR]],
      ["shift_quest_canvas_get", [ACTOR]],
      ["shift_quest_campfire", [ACTOR, false]],
      ["shift_quest_project_list", [ACTOR]],
      // Retry after the optional public roots schema read failed.
      ["shift_quest_schema_version", []],
    ]);
    expect(page.canvasLink).toEqual({ linked: false });
    expect(page.photos).toBe(false);
    expect(page.peer).toBe(false);
    expect(page.campfire).toEqual({ count: 2, joinUrl: JOIN_URL });
    expect(page.deepfire).toBeNull();
    expect(page.away).toBeNull();
    expect(page.builds).toBeNull();
    expect(page.round).toBeNull();
    expect(page.talk).toBeNull();
    expect(page.cohortWeek).toBe(false);
    expect(page.suggestUrl).toBe(SUGGEST_URL);
    expect(page.character).toEqual(CHARACTER);
    expect(page.consent).toEqual(CONSENT);
    expect(page.news).toEqual(NEWS);
    expect(page.me).toBe(viewer.me);
    // The member uuid keys the private day intention on this device; never the Discord id.
    expect(page.memberId).toBe("m1");
    expect(JSON.stringify(page)).not.toContain(ACTOR);
    expect(page.unread).toBe(3);
    expect(page.island.project?.name).toBe("Lamp");
    expect(page.board).toEqual(board);
    expect(page.invites).toEqual([]);
    // plain defaults to false when the database leaves it out.
    expect(page.map.plots[0].plain).toBe(false);
  });

  it("records today's open with the link's src (once per load) and carries no daily state without the read", async () => {
    respond({
      shift_quest_island: { project: null, milestones: null, taps_today: 0, resting: false, season: null },
      shift_quest_island_map: { plots: null, goal: null, season: null },
      shift_quest_campfire: FIRE,
      shift_quest_island_links: LINKS,
      ...PLAYER,
    });
    const page = await getIslandPage(viewer, { src: "reminder" });
    expect(recordIslandOpen).toHaveBeenCalledTimes(1);
    expect(recordIslandOpen).toHaveBeenCalledWith(expect.anything(), ACTOR, "reminder");
    expect(page.daily).toBeNull();
    recordIslandOpen.mockClear();
    await getIslandPage(viewer);
    expect(recordIslandOpen).toHaveBeenCalledWith(expect.anything(), ACTOR, null);
  });

  it("keeps incoming invitations visible when the student already owns a plot", async () => {
    respond({
      shift_quest_island: { project, milestones: [] },
      shift_quest_island_map: map,
      shift_quest_board: { main: [], side: [], proposed: [] },
      shift_quest_project_list: [{ id: "friend-plot", name: "Garden", route: "service", status: "invited", inviter: "Ploy" }],
      shift_quest_canvas_get: null,
      shift_quest_campfire: FIRE,
      shift_quest_island_links: LINKS,
      ...PLAYER,
    });
    expect((await getIslandPage(viewer)).invites).toEqual([
      { projectId: "friend-plot", name: "Garden", route: "service", inviter: "Ploy" },
    ]);
  });

  it("loads pending invites instead of a board when there is no project", async () => {
    respond({
      shift_quest_island: { project: null, milestones: null, taps_today: 0, resting: false, season: null },
      shift_quest_island_map: { plots: null, goal: null, season: null },
      shift_quest_project_list: [
        { id: "a", name: "Garden", route: "service", status: "invited", is_current: false, inviter: "Ploy" },
        { id: "b", name: "Old", route: "other", status: "active", is_current: false, inviter: null },
        { id: "c", name: "Zine", route: "creative", status: "invited", is_current: false, inviter: null },
      ],
      shift_quest_campfire: FIRE,
      shift_quest_island_links: LINKS,
    });

    const page = await getIslandPage(viewer);
    expect(call).not.toHaveBeenCalledWith("shift_quest_board", expect.anything());
    expect(call).not.toHaveBeenCalledWith("shift_quest_canvas_get", expect.anything());
    expect(call).toHaveBeenCalledWith("shift_quest_campfire", ACTOR, false);
    expect(call).toHaveBeenCalledWith("shift_quest_island_links", ACTOR);
    expect(page.canvasLink).toEqual({ linked: false });
    expect(page.campfire).toEqual({ count: 2, joinUrl: JOIN_URL });
    expect(page.suggestUrl).toBe(SUGGEST_URL);
    expect(page.board).toBeNull();
    expect(page.invites).toEqual([
      { projectId: "a", name: "Garden", route: "service", inviter: "Ploy" },
      { projectId: "c", name: "Zine", route: "creative", inviter: null },
    ]);
    expect(page.island.milestones).toEqual([]);
    expect(page.map.plots).toEqual([]);
  });

  describe("canvasLink", () => {
    const board = { project: { id: "p1", route: "software", stage: 1, milestones_done: [] }, main: [], side: [], proposed: [], help_open: [] };
    const base = {
      shift_quest_island: { project, milestones: [], taps_today: 0, resting: false, season: null },
      shift_quest_island_map: map,
      shift_quest_board: board,
    };

    it("offers reconnecting when the saved board or canvas is gone", async () => {
      available.mockResolvedValue(false);
      respond({ ...base, shift_quest_canvas_get: {
        board_id: "deleted-board", frame_id: "deleted-frame", canvas_project: "proj-1", linked_at: "2026-11-11T08:00:00Z",
      } });
      const result = await getIslandPage(viewer);
      expect(result.canvasLink).toEqual({ linked: false });
      expect(result.board).toEqual(board);
      expect(available).toHaveBeenCalledWith(USER_ID, expect.objectContaining({ board_id: "deleted-board" }));
    });

    it("is linked with only the time, never the board, frame or canvas project id", async () => {
      const boardId = "9d1f2c3b-4a5e-4f60-8a7b-1c2d3e4f5a6b";
      respond({
        ...base,
        shift_quest_canvas_get: { board_id: boardId, frame_id: "frame-1", canvas_project: "proj-1", linked_at: "2026-11-11T08:00:00Z" },
        shift_quest_campfire: FIRE,
      });
      const page = await getIslandPage(viewer);
      expect(page.canvasLink).toEqual({ linked: true, linkedAt: "2026-11-11T08:00:00Z" });
      const json = JSON.stringify(page);
      expect(json).not.toContain(boardId);
      expect(json).not.toContain("frame-1");
      expect(json).not.toContain("proj-1");
    });

    it.each([
      ["a refusal", new QuestError("not_started")],
      ["a database failure", new QuestDbError("shift_quest_canvas_get", "42883")],
      ["an unexpected error", new Error("student text in a message")],
    ])("falls back to unlinked on %s and logs only a code", async (_label, error) => {
      respond({ ...base, shift_quest_canvas_get: error });
      const page = await getIslandPage(viewer);
      expect(page.canvasLink).toEqual({ linked: false });
      expect(page.board).toEqual(board);
      const logged = (console.error as jest.Mock).mock.calls.flat().map(String).join("\n");
      expect(logged).toContain("canvas link read failed");
      expect(logged).not.toContain("student text");
    });

    it("treats a malformed row as unlinked", async () => {
      respond({ ...base, shift_quest_canvas_get: { board_id: "x" } });
      expect((await getIslandPage(viewer)).canvasLink).toEqual({ linked: false });
    });
  });

  describe("campfire", () => {
    const board = { project: { id: "p1", route: "software", stage: 1, milestones_done: [] }, main: [], side: [], proposed: [], help_open: [] };
    const withProject = {
      shift_quest_island: { project, milestones: [], taps_today: 0, resting: false, season: null },
      shift_quest_island_map: map,
      shift_quest_board: board,
      shift_quest_canvas_get: null,
    };
    const noProject = {
      shift_quest_island: { project: null, milestones: [], taps_today: 0, resting: false, season: null },
      shift_quest_island_map: map,
      shift_quest_project_list: [],
    };

    it.each([
      ["with a project", withProject],
      ["without a project", noProject],
    ])("is read %s, with names = false", async (_label, base) => {
      respond({ ...base, shift_quest_campfire: { ...FIRE, count: 0 } });
      const page = await getIslandPage(viewer);
      expect(call).toHaveBeenCalledWith("shift_quest_campfire", ACTOR, false);
      expect(page.campfire).toEqual({ count: 0, joinUrl: JOIN_URL });
    });

    it.each([
      ["with a project", withProject],
      ["without a project", noProject],
    ])("is null %s when no coworking channel is set", async (_label, base) => {
      respond({ ...base, shift_quest_campfire: { channel_id: null, guild_id: null, live: false, count: 0, names: null } });
      expect((await getIslandPage(viewer)).campfire).toBeNull();
    });

    it.each([
      ["the function missing (before the migration)", new QuestDbError("shift_quest_campfire", "42883")],
      ["no grant", new QuestDbError("shift_quest_campfire", "42501")],
      ["a refusal", new QuestError("not_started")],
      ["an unexpected error", new Error("student text in a message")],
      ["malformed data", "not an object"],
    ])("is null on %s, and the rest of the page still loads", async (_label, failure) => {
      respond({ ...withProject, shift_quest_campfire: failure });
      const page = await getIslandPage(viewer);
      expect(page.campfire).toBeNull();
      expect(page.board).toEqual(board);
      expect((console.error as jest.Mock).mock.calls.flat().map(String).join("\n")).not.toContain("student text");
    });

    it("carries only the count and the join link, never names or ids", async () => {
      // Even if the database sent names with names = false, the payload has none.
      respond({ ...withProject, shift_quest_campfire: { ...FIRE, names: ["Mint", "ครูพลอย"], discord_user_id: "333333333333333333" } });
      const page = await getIslandPage(viewer);
      expect(Object.keys(page.campfire ?? {}).sort()).toEqual(["count", "joinUrl"]);
      const json = JSON.stringify(page.campfire);
      for (const secret of ["Mint", "ครูพลอย", "333333333333333333", ACTOR]) expect(json).not.toContain(secret);
    });
  });

  describe("deep fire", () => {
    const board = { project: { id: "p1", route: "software", stage: 1, milestones_done: [] }, main: [], side: [], proposed: [], help_open: [] };
    const LOBBY = "666666666666666666";
    const DEEP = { channel_id: LOBBY, guild_id: GUILD, live: true };
    const withProject = {
      shift_quest_island: { project, milestones: [], taps_today: 0, resting: false, season: null },
      shift_quest_island_map: map,
      shift_quest_board: board,
      shift_quest_canvas_get: null,
      shift_quest_campfire: FIRE,
    };
    const noProject = {
      shift_quest_island: { project: null, milestones: [], taps_today: 0, resting: false, season: null },
      shift_quest_island_map: map,
      shift_quest_project_list: [],
      shift_quest_campfire: FIRE,
    };

    afterEach(() => {
      mockRounds.live = new Set();
    });

    it.each([
      ["with a project", withProject],
      ["without a project", noProject],
    ])("carries the lobby's link and whether its keeper is there %s, and nothing else", async (_label, base) => {
      respond({ ...base, shift_quest_deepfire: { ...DEEP, member_id: "m9", discord_user_id: "333333333333333333" } });
      const page = await getIslandPage(viewer);
      expect(call).toHaveBeenCalledWith("shift_quest_deepfire", ACTOR);
      expect(page.deepfire).toEqual({ joinUrl: `https://discord.com/channels/${GUILD}/${LOBBY}`, live: true });
      const json = JSON.stringify(page.deepfire);
      for (const secret of ["m9", "333333333333333333", ACTOR]) expect(json).not.toContain(secret);
    });

    it("keeps the fire, asleep, while the bot is away", async () => {
      respond({ ...withProject, shift_quest_deepfire: { ...DEEP, live: false } });
      expect((await getIslandPage(viewer)).deepfire).toEqual({ joinUrl: `https://discord.com/channels/${GUILD}/${LOBBY}`, live: false });
    });

    it("is null when no lobby is set", async () => {
      respond({ ...withProject, shift_quest_deepfire: { channel_id: null, guild_id: null, live: false } });
      expect((await getIslandPage(viewer)).deepfire).toBeNull();
    });

    it.each([
      ["the function missing (before the migration)", new QuestDbError("shift_quest_deepfire", "42883")],
      ["a refusal", new QuestError("not_started")],
      ["malformed data", "not an object"],
    ])("is null on %s, and the rest of the page still loads", async (_label, failure) => {
      respond({ ...withProject, shift_quest_deepfire: failure });
      const page = await getIslandPage(viewer);
      expect(page.deepfire).toBeNull();
      expect(page.board).toEqual(board);
      expect(page.campfire).toEqual({ count: 2, joinUrl: JOIN_URL });
    });

    it("says whether a SHIFT cohort round is in session (shift-voice records voice time that week)", async () => {
      respond({ ...withProject, shift_quest_deepfire: DEEP });
      expect((await getIslandPage(viewer)).cohortWeek).toBe(false);
      mockRounds.live = new Set(["SHIFT[3]"]);
      expect((await getIslandPage(viewer)).cohortWeek).toBe(true);
    });
  });

  describe("away (the come-back DM and the return card)", () => {
    const board = { project: { id: "p1", route: "software", stage: 1, milestones_done: [] }, main: [], side: [], proposed: [], help_open: [] };
    const withProject = {
      shift_quest_island: { project, milestones: [], taps_today: 0, resting: false, season: null },
      shift_quest_island_map: map,
      shift_quest_board: board,
      shift_quest_canvas_get: null,
      shift_quest_campfire: FIRE,
    };
    const noProject = {
      shift_quest_island: { project: null, milestones: [], taps_today: 0, resting: false, season: null },
      shift_quest_island_map: map,
      shift_quest_project_list: [],
      shift_quest_campfire: FIRE,
    };
    const STATE = { enabled: true, days: 7, dm: null, ask_consent: true, ask_return: { gap_from: "2026-11-10" } };

    it.each([
      ["with a project", withProject],
      ["without a project", noProject],
    ])("carries the switch, the choice and what to ask %s, and nothing else", async (_label, base) => {
      respond({ ...base, shift_quest_away_state: { ...STATE, member_id: "m9", last_active: "2026-11-10T08:00:00Z" } });
      const page = await getIslandPage(viewer);
      expect(call).toHaveBeenCalledWith("shift_quest_away_state", ACTOR);
      expect(page.away).toEqual({ enabled: true, days: 7, dm: null, askConsent: true, askReturn: { gapFrom: "2026-11-10" } });
      const json = JSON.stringify(page.away);
      for (const secret of ["m9", "08:00", ACTOR]) expect(json).not.toContain(secret);
    });

    it.each([
      ["the function missing (before the migration)", new QuestDbError("shift_quest_away_state", "42883")],
      ["a refusal", new QuestError("not_started")],
      ["malformed data", "not an object"],
    ])("is null on %s, and the rest of the page still loads", async (_label, failure) => {
      respond({ ...withProject, shift_quest_away_state: failure });
      const page = await getIslandPage(viewer);
      expect(page.away).toBeNull();
      expect(page.board).toEqual(board);
      expect(page.campfire).toEqual({ count: 2, joinUrl: JOIN_URL });
    });
  });

  describe("builds (pieces on the plots)", () => {
    const board = { project: { id: "p1", route: "software", stage: 1, milestones_done: [] }, main: [], side: [], proposed: [], help_open: [] };
    const twoPlots = {
      ...map,
      plots: [
        ...map.plots,
        { slot: 7, stage: 0, visitor: false, key: false, helper: false, lantern: false, name: null, mine: false, plain: true },
      ],
    };
    const withProject = {
      shift_quest_island: { project, milestones: [], taps_today: 0, resting: false, season: null },
      shift_quest_island_map: twoPlots,
      shift_quest_board: board,
      shift_quest_canvas_get: null,
      shift_quest_campfire: FIRE,
    };
    const STATE = {
      open: true,
      project: true,
      spots: 6,
      earned: 3,
      placed: 1,
      pieces: [{ piece: "flowers", level: 1, spot: 1 }],
      undo: { piece: "flowers", level: 1 },
      // A plain plot never draws pieces, even if a read ever sent some.
      island: [
        { slot: 4, pieces: [{ piece: "flowers", level: 1, spot: 1 }] },
        { slot: 7, pieces: [{ piece: "hut", level: 2, spot: 1 }] },
      ],
    };

    it("carries the counts and merges each shown plot's pieces into the map, never on a plain plot", async () => {
      respond({ ...withProject, shift_quest_builds: STATE });
      const page = await getIslandPage(viewer);
      expect(call).toHaveBeenCalledWith("shift_quest_builds", ACTOR);
      expect(page.builds).toMatchObject({ open: true, project: true, earned: 3, placed: 1, undo: { piece: "flowers", level: 1 } });
      expect(page.map.plots.find((p) => p.slot === 4)?.builds).toEqual([{ piece: "flowers", level: 1, spot: 1 }]);
      expect(page.map.plots.find((p) => p.slot === 7)?.builds).toBeUndefined();
    });

    it.each([
      ["the function missing (before the migration)", new QuestDbError("shift_quest_builds", "42883")],
      ["a refusal", new QuestError("not_started")],
      ["malformed data", "not an object"],
    ])("is null on %s, and the rest of the page still loads", async (_label, failure) => {
      respond({ ...withProject, shift_quest_builds: failure });
      const page = await getIslandPage(viewer);
      expect(page.builds).toBeNull();
      expect(page.map.plots.every((p) => p.builds === undefined)).toBe(true);
      expect(page.board).toEqual(board);
    });
  });

  describe("suggestUrl", () => {
    const board = { project: { id: "p1", route: "software", stage: 1, milestones_done: [] }, main: [], side: [], proposed: [], help_open: [] };
    const withProject = {
      shift_quest_island: { project, milestones: [], taps_today: 0, resting: false, season: null },
      shift_quest_island_map: map,
      shift_quest_board: board,
      shift_quest_canvas_get: null,
      shift_quest_campfire: FIRE,
    };
    const noProject = {
      shift_quest_island: { project: null, milestones: [], taps_today: 0, resting: false, season: null },
      shift_quest_island_map: map,
      shift_quest_project_list: [],
      shift_quest_campfire: FIRE,
    };

    it.each([
      ["with a project", withProject],
      ["without a project", noProject],
    ])("links the suggestions channel %s", async (_label, base) => {
      respond({ ...base, shift_quest_island_links: LINKS });
      const page = await getIslandPage(viewer);
      expect(call).toHaveBeenCalledWith("shift_quest_island_links", ACTOR);
      expect(page.suggestUrl).toBe(SUGGEST_URL);
    });

    it.each([
      ["with a project", withProject],
      ["without a project", noProject],
    ])("is null %s when no suggestions channel is set", async (_label, base) => {
      respond({ ...base, shift_quest_island_links: { suggest_channel_id: null } });
      expect((await getIslandPage(viewer)).suggestUrl).toBeNull();
    });

    it("is null without a guild configured", async () => {
      delete process.env.DISCORD_SHIFT_GUILD_ID;
      respond({ ...withProject, shift_quest_island_links: LINKS });
      expect((await getIslandPage(viewer)).suggestUrl).toBeNull();
    });

    it.each([
      ["the function missing (before the migration)", new QuestDbError("shift_quest_island_links", "42883")],
      ["no grant", new QuestDbError("shift_quest_island_links", "42501")],
      ["a refusal", new QuestError("not_started")],
      ["an unexpected error", new Error("student text in a message")],
      ["malformed data", "not an object"],
    ])("is null on %s, and the rest of the page still loads", async (_label, failure) => {
      respond({ ...withProject, shift_quest_island_links: failure });
      const page = await getIslandPage(viewer);
      expect(page.suggestUrl).toBeNull();
      expect(page.board).toEqual(board);
      expect(page.campfire).toEqual({ count: 2, joinUrl: JOIN_URL });
      expect((console.error as jest.Mock).mock.calls.flat().map(String).join("\n")).not.toContain("student text");
    });
  });

  describe("character, consent and news", () => {
    const board = { project: { id: "p1", route: "software", stage: 1, milestones_done: [] }, main: [], side: [], proposed: [], help_open: [] };
    const withProject = {
      shift_quest_island: { project, milestones: [], taps_today: 0, resting: false, season: null },
      shift_quest_island_map: map,
      shift_quest_board: board,
      shift_quest_canvas_get: null,
      shift_quest_campfire: FIRE,
      shift_quest_island_links: LINKS,
    };
    const noProject = {
      shift_quest_island: { project: null, milestones: [], taps_today: 0, resting: false, season: null },
      shift_quest_island_map: map,
      shift_quest_project_list: [],
      shift_quest_campfire: FIRE,
      shift_quest_island_links: LINKS,
    };

    it.each([
      ["with a project", withProject],
      ["without a project", noProject],
    ])("are read for every ready viewer %s", async (_label, base) => {
      respond({ ...base, ...PLAYER });
      const page = await getIslandPage(viewer);
      expect(page.character).toEqual(CHARACTER);
      expect(page.consent).toEqual(CONSENT);
      expect(page.news).toEqual(NEWS);
      // The SHIFT lookup for consent gets the actor and the user id from getUser(), never anything from the client.
      expect(importShiftConsent).toHaveBeenCalledWith(expect.anything(), { actor: ACTOR, userId: USER_ID }, CONSENT);
    });

    it("carries no ids or names in the character stats", async () => {
      respond({ ...withProject, ...PLAYER, shift_quest_character: { ...CHARACTER_ROW, member_id: "m1", name: "Mint" } });
      const page = await getIslandPage(viewer);
      const json = JSON.stringify(page.character);
      for (const secret of ["m1", "Mint", ACTOR]) expect(json).not.toContain(secret);
    });

    it("leaves the news out while the digest is off", async () => {
      respond({ ...withProject, ...PLAYER, shift_quest_island_news: { enabled: false, day: "2026-11-11", week_of: null, teams: [] } });
      expect((await getIslandPage(viewer)).news).toBeNull();
    });

    it.each([
      ["the functions missing (before the migration)", (fn: string) => new QuestDbError(fn, "42883")],
      ["no grant", (fn: string) => new QuestDbError(fn, "42501")],
      ["a refusal", () => new QuestError("not_started")],
      ["an unexpected error", () => new Error("student text in a message")],
      ["malformed data", () => "not an object"],
    ])("are null on %s, and the rest of the page still loads", async (_label, failure) => {
      respond({
        ...withProject,
        shift_quest_character: failure("shift_quest_character"),
        shift_quest_consent_get: failure("shift_quest_consent_get"),
        shift_quest_island_news: failure("shift_quest_island_news"),
      });
      const page = await getIslandPage(viewer);
      expect(page.character).toBeNull();
      expect(page.consent).toBeNull();
      expect(page.news).toBeNull();
      expect(page.board).toEqual(board);
      expect(page.campfire).toEqual({ count: 2, joinUrl: JOIN_URL });
      expect(page.suggestUrl).toBe(SUGGEST_URL);
      expect((console.error as jest.Mock).mock.calls.flat().map(String).join("\n")).not.toContain("student text");
    });

    it("keeps the consent on file when the SHIFT lookup fails", async () => {
      importShiftConsent.mockRejectedValue(new Error("network"));
      respond({ ...withProject, ...PLAYER });
      expect((await getIslandPage(viewer)).consent).toEqual(CONSENT);
    });
  });

  it("passes refusals through", async () => {
    respond({ shift_quest_island: new QuestError("not_started"), shift_quest_island_map: map });
    await expect(getIslandPage(viewer)).rejects.toBeInstanceOf(QuestError);
  });
});

describe("getIslandMap", () => {
  beforeEach(() => {
    jest.spyOn(console, "warn").mockImplementation(() => undefined);
  });

  it("calls shift_quest_island_map for the actor and normalizes plots", async () => {
    respond({ shift_quest_island_map: map });
    const result = await getIslandMap(ACTOR);
    expect(call).toHaveBeenCalledWith("shift_quest_island_map", ACTOR);
    expect(result.plots).toEqual([{ ...map.plots[0], plain: false }]);
  });

  it("merges the roots by slot from schema 10, never onto a plain plot", async () => {
    const plots = [
      { ...map.plots[0], slot: 1 },
      { ...map.plots[0], slot: 2, mine: false, plain: true },
      { ...map.plots[0], slot: 3, mine: false },
    ];
    respond({
      shift_quest_island_map: { ...map, plots },
      shift_quest_schema_version: 10,
      shift_quest_island_roots: [{ slot: 1, roots: 2 }, { slot: 2, roots: 3 }, { slot: 9, roots: 1 }],
    });
    const result = await getIslandMap(ACTOR);
    expect(call).toHaveBeenCalledWith("shift_quest_island_roots");
    expect(result.plots.map((p) => [p.slot, p.roots ?? 0])).toEqual([[1, 2], [2, 0], [3, 0]]);
  });

  it("draws no roots below schema 10 and never calls the roots read", async () => {
    respond({ shift_quest_island_map: map, shift_quest_schema_version: 9 });
    const result = await getIslandMap(ACTOR);
    expect(call).not.toHaveBeenCalledWith("shift_quest_island_roots");
    expect(result.plots[0]).not.toHaveProperty("roots");
  });

  it("keeps the map when the roots read fails", async () => {
    respond({
      shift_quest_island_map: map,
      shift_quest_schema_version: 10,
      shift_quest_island_roots: new QuestDbError("shift_quest_island_roots", "42883"),
    });
    const result = await getIslandMap(ACTOR);
    expect(result.plots).toEqual([{ ...map.plots[0], plain: false }]);
  });
});


describe("member roots on web", () => {
  it("uses quiet own-tree roots on both the page and picture, leaving outsiders unchanged", async () => {
    respond({
      shift_quest_island: { project }, shift_quest_board: {},
      shift_quest_island_map: { ...map, plots: [...map.plots, { ...map.plots[0], slot: 5, mine: false, plain: true }] },
      shift_quest_schema_version: 11,
      shift_quest_island_roots: [], shift_quest_island_my_roots: 3,
    });
    for (const result of [(await getIslandPage(viewer)).map, await getIslandMap(ACTOR)]) {
      expect(result.plots.map((p) => p.roots ?? 0)).toEqual([3, 0]);
    }
    expect(call).toHaveBeenCalledWith("shift_quest_island_my_roots", ACTOR);
  });
  it.each([10, 11])("keeps outsider roots if own roots are unavailable at schema %s", async (version) => {
    respond({ shift_quest_island_map: map, shift_quest_schema_version: version,
      shift_quest_island_roots: [{ slot: 4, roots: 1 }],
      shift_quest_island_my_roots: new QuestDbError("shift_quest_island_my_roots", "42883") });
    expect((await getIslandMap(ACTOR)).plots[0].roots).toBe(1);
    if (version === 10) expect(call).not.toHaveBeenCalledWith("shift_quest_island_my_roots", ACTOR);
  });
  it("never requests private roots for an outsider picture", async () => {
    respond({ shift_quest_island_map: { ...map, plots: map.plots.map((p) => ({ ...p, mine: false })) }, shift_quest_schema_version: 11 });
    await getIslandMap(ACTOR);
    expect(call).not.toHaveBeenCalledWith("shift_quest_island_my_roots", ACTOR);
  });
});

describe("tree styles on web", () => {
  const AUTUMN = { shape: "shape:round", leaf: "leaf:autumn", bark: "bark:oak", bloom: "bloom:cream" };
  const BIRCH = { shape: "shape:heart", leaf: "leaf:forest", bark: "bark:birch", bloom: "bloom:sakura" };
  const tree = { seed: "maple", equipped: BIRCH, owned: [], gifts: [], roots: { count: 0, recent: 0 }, stage: 1, ambition: "แอปจองโต๊ะ" };
  const plots = [
    { ...map.plots[0], slot: 4 },
    { ...map.plots[0], slot: 5, mine: false },
    { ...map.plots[0], slot: 6, mine: false, plain: true },
  ];
  const answers = {
    shift_quest_island: { project },
    shift_quest_board: {},
    shift_quest_island_map: { ...map, plots },
    shift_quest_schema_version: 13,
    shift_quest_island_roots: [],
    shift_quest_island_my_roots: 0,
    shift_quest_island_styles: [{ slot: 5, seed: null, equipped: AUTUMN }, { slot: 6, seed: null, equipped: AUTUMN }, { slot: 4, seed: null, equipped: AUTUMN }],
    shift_quest_tree_get: tree,
  };

  it("styles shown plots, uses the caller's own tree for mine, and hands it to the page", async () => {
    respond(answers);
    const page = await getIslandPage(viewer);
    expect(page.tree).toEqual(tree);
    for (const map of [page.map, await getIslandMap(ACTOR)]) {
      expect(map.plots[0]).toMatchObject({ slot: 4, style: BIRCH, seeded: true });
      expect(map.plots[1]).toMatchObject({ slot: 5, style: AUTUMN });
      expect(map.plots[1]).not.toHaveProperty("seeded");
      expect(map.plots[2]).not.toHaveProperty("style");
    }
  });

  it("falls back to default trees when the style reads fail", async () => {
    respond({ ...answers, shift_quest_island_styles: new QuestDbError("shift_quest_island_styles", "42883"), shift_quest_tree_get: new QuestError("no_project") });
    const page = await getIslandPage(viewer);
    expect(page.tree).toBeNull();
    expect(page.map.plots.every((p) => !("style" in p))).toBe(true);
  });

  it.each([12, 10])("makes no style call below schema 13 (%s)", async (version) => {
    respond({ ...answers, shift_quest_schema_version: version });
    const page = await getIslandPage(viewer);
    await getIslandMap(ACTOR);
    expect(call).not.toHaveBeenCalledWith("shift_quest_island_styles");
    expect(call).not.toHaveBeenCalledWith("shift_quest_tree_get", ACTOR);
    expect(page.tree).toBeNull();
    expect(page.map.plots.every((p) => !("style" in p) && !("seeded" in p))).toBe(true);
  });
});

describe("admin oversight privacy", () => {
  const privateMap = { ...map, plots: [{ ...map.plots[0], mine: false, plain: true, stage: 0 }] };
  const overview = { projects: [{ slot: 4, name: "Private team", route: "software", ambition: "Build a lamp", milestones: [1, 3], members: ["Mint"], waitingReview: 1, openHelp: 0, checkinsWeek: 2, lastActivity: "2026-11-15T12:00:00Z" }] };
  const answers = { shift_quest_island: {}, shift_quest_island_map: privateMap, shift_quest_admin_island: overview };

  it.each([false, undefined])("never reads admin data for non-admins (%s)", async (admin) => {
    respond(answers);
    const result = await getIslandPage({ ...viewer, me: { ...viewer.me, staff: true, admin } });
    expect(result.adminOverview).toBeNull();
    expect(result.map.plots[0]).toMatchObject({ name: null, plain: true, stage: 0 });
    expect(call).not.toHaveBeenCalledWith("shift_quest_admin_island", ACTOR);
  });

  it("shows admin names and actual progress without mutating the shared map", async () => {
    respond(answers);
    const result = await getIslandPage({ ...viewer, me: { ...viewer.me, staff: true, admin: true } });
    expect(result.adminOverview).toEqual({ ...overview, opens: null });
    expect(result.map.plots[0]).toMatchObject({ name: "Private team", stage: 2, plain: false, visitor: true });
    expect(privateMap.plots[0]).toMatchObject({ name: null, plain: true, stage: 0 });
    expect((await getIslandMap(ACTOR)).plots[0]).toMatchObject({ name: null, plain: true, stage: 0 });
  });

  it("keeps the restricted map if the database refuses the admin read", async () => {
    respond({ ...answers, shift_quest_admin_island: new QuestError("not_authorized") });
    const result = await getIslandPage({ ...viewer, me: { ...viewer.me, admin: true } });
    expect(result.adminOverview).toBeNull();
    expect(result.map.plots[0]).toMatchObject({ name: null, plain: true, stage: 0 });
  });
});

describe("today's visitors (schema 18)", () => {
  // No project: the island, the map, roots and styles answered, today's visitors on top.
  const answers = {
    shift_quest_island: {},
    shift_quest_island_map: map,
    shift_quest_island_roots: [],
    shift_quest_island_styles: [],
    shift_quest_campfire: FIRE,
  };

  it("reads the island's count and the team's for the viewer, two integers only", async () => {
    respond({ ...answers, shift_quest_schema_version: 18, shift_quest_island_visitors: { count: 7, team: 2 } });
    const page = await getIslandPage(viewer);
    expect(call).toHaveBeenCalledWith("shift_quest_island_visitors", ACTOR);
    expect(page.visitors).toEqual({ count: 7, team: 2 });
    expect(JSON.stringify(page.visitors)).not.toContain(ACTOR);
  });

  it.each([15, 16, 17])("never asks before schema 18 (%s): no figures, and the page loads", async (version) => {
    respond({ ...answers, shift_quest_schema_version: version });
    const page = await getIslandPage(viewer);
    expect(call).not.toHaveBeenCalledWith("shift_quest_island_visitors", ACTOR);
    expect(page.visitors).toBeNull();
    expect(page.campfire).toEqual({ count: 2, joinUrl: JOIN_URL });
  });

  it.each([
    ["the function missing", new QuestDbError("shift_quest_island_visitors", "42883")],
    ["no grant", new QuestDbError("shift_quest_island_visitors", "42501")],
    ["a refusal", new QuestError("not_started")],
    ["malformed data", { count: "seven" }],
    ["no answer", null],
  ])("is null on %s, and the rest of the page still loads", async (_, failure) => {
    respond({ ...answers, shift_quest_schema_version: 18, shift_quest_island_visitors: failure });
    const page = await getIslandPage(viewer);
    expect(page.visitors).toBeNull();
    expect(page.map.plots).toHaveLength(1);
  });

  it("is null when the schema version cannot be read", async () => {
    respond({ ...answers, shift_quest_schema_version: new QuestDbError("shift_quest_schema_version", "08006") });
    const page = await getIslandPage(viewer);
    expect(call).not.toHaveBeenCalledWith("shift_quest_island_visitors", ACTOR);
    expect(page.visitors).toBeNull();
  });
});
