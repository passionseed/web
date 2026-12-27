/**
 * Tests for the staff Elemental team boards loader:
 * - selects only safe columns: team names (project_name) in one query of their own for this staff page,
 *   and never student names, schools, Discord ids, or tester text
 * - summarizes whiteboards with readTeamBoard and merges counted /tester entries
 * - falls back gracefully when elemental_boards.team_id or elemental_teams does not exist yet
 */

type Query = { table: string; columns: string; filters: unknown[][] };
const queries: Query[] = [];
let tables: Record<string, unknown[]> = {};
let failing: Record<string, { code: string; message: string }> = {};

function fakeClient() {
  return {
    from(table: string) {
      const q: Query = { table, columns: "", filters: [] };
      queries.push(q);
      const chain: Record<string, unknown> = {};
      for (const m of ["eq", "neq", "in", "is", "gte", "not", "order", "range", "limit"]) {
        chain[m] = (...args: unknown[]) => {
          q.filters.push([m, ...args]);
          return chain;
        };
      }
      chain.select = (columns: string) => {
        q.columns = columns;
        return chain;
      };
      chain.then = (resolve: (v: unknown) => void) =>
        resolve(failing[table] ? { data: null, error: failing[table] } : { data: tables[table] ?? [], error: null });
      return chain;
    },
  };
}

jest.mock("@/utils/supabase/admin", () => ({ createAdminClient: () => fakeClient() }));
jest.mock("server-only", () => ({}));

import { FRAME_TAG } from "@/lib/elemental/board/contract";
import { loadElementalTeamBoards, loadOwnTeamBoardHref, teamBoardOnOtherAccount } from "../elemental-boards";

const NOW = new Date("2026-12-07T12:00:00Z");
const NOW_MS = NOW.getTime();

beforeEach(() => {
  queries.length = 0;
  failing = {};
  tables = {
    elemental_teams: [
      { id: "team-fire", edition: "elemental-2026", element: "fire", slot: 5, status: "active", project_name: "  " },
      { id: "team-water", edition: "elemental-2026", element: "water", slot: 3, status: "channel_pending", project_name: " Rainmakers " },
    ],
    elemental_boards: [
      { board_id: "board-water", team_id: "team-water" },
    ],
    whiteboards: [
      {
        id: "board-water",
        elements: [
          {
            id: "frame-w3",
            type: "frame",
            x: 0,
            y: 0,
            width: 1500,
            height: 1000,
            isDeleted: false,
            customData: { [FRAME_TAG.team]: "team-water", [FRAME_TAG.label]: "water-03" },
          },
          { id: "z-int", type: "rectangle", x: 0, y: 0, width: 300, height: 300, frameId: "frame-w3", customData: { zone: "interview" } },
          { id: "z-pain", type: "rectangle", x: 350, y: 0, width: 300, height: 300, frameId: "frame-w3", customData: { zone: "problem" } },
          { id: "z-idea", type: "rectangle", x: 700, y: 0, width: 300, height: 300, frameId: "frame-w3", customData: { zone: "idea" } },
          { id: "i1", type: "rectangle", x: 50, y: 50, width: 100, height: 80, frameId: "frame-w3", updated: NOW_MS - 3600_000, customData: { updatedBy: "u1" } },
          { id: "p1", type: "rectangle", x: 400, y: 50, width: 100, height: 80, frameId: "frame-w3", updated: NOW_MS - 1800_000, customData: { updatedBy: "u2" } },
          { id: "f1", type: "rectangle", x: 750, y: 50, width: 100, height: 80, frameId: "frame-w3" },
          { id: "a1", type: "arrow", x: 0, y: 0, width: 50, height: 10, startBinding: { elementId: "i1" }, endBinding: { elementId: "p1" } },
          { id: "a2", type: "arrow", x: 0, y: 0, width: 50, height: 10, startBinding: { elementId: "f1" }, endBinding: { elementId: "p1" } },
        ],
      },
    ],
    elemental_tester_entries: [
      { team_id: "team-water", counted: true, removed_at: null, created_at: "2026-12-07T10:00:00Z" },
      { team_id: "team-water", counted: true, removed_at: null, created_at: "2026-12-07T11:00:00Z" },
      { team_id: "team-water", counted: false, removed_at: null, created_at: "2026-12-07T11:30:00Z" },
    ],
  };
});

describe("loadElementalTeamBoards", () => {
  it("selects team names only in their own query, and never student names, schools, Discord ids or tester free-text", async () => {
    const res = await loadElementalTeamBoards("elemental-2026", NOW);
    expect(res.status).toBe("ok");
    // Team names are for this staff page: one query of their own, id and project_name only.
    const nameQueries = queries.filter((q) => /\bproject_name\b/.test(q.columns));
    expect(nameQueries.map((q) => `${q.table}: ${q.columns}`)).toEqual(["elemental_teams: id, project_name"]);
    const selected = queries
      .filter((q) => !nameQueries.includes(q))
      .map((q) => `${q.table}: ${q.columns}`)
      .join("\n");
    for (const banned of [
      "project_name",
      "discord",
      "school",
      "full_name",
      "nickname",
      "who",
      "quote",
      "tried",
      "changed",
      "logger",
      "created_by",
    ]) {
      expect(selected).not.toMatch(new RegExp(`\\b${banned}`));
    }
  });

  it("reads team boards, sorts by element order then slot, and combines counted tester entries", async () => {
    const res = await loadElementalTeamBoards("elemental-2026", NOW);
    expect(res.status).toBe("ok");
    if (res.status !== "ok") return;
    expect(res.boardsMigrationPending).toBe(false);
    expect(res.rows.map((r) => r.plot)).toEqual(["water-03", "fire-05"]);

    const water = res.rows[0];
    expect(water).toMatchObject({
      plot: "water-03",
      teamName: "Rainmakers",
      boardId: "board-water",
      frameId: "frame-w3",
      columns: { map: 0, target: 0, interview: 1, problem: 1, idea: 1, test: 2, pitch: 0 },
      countedTesters: 2,
      prototypeWritten: false,
      changeWritten: false,
      lastEdited: NOW_MS - 1800_000,
      editorsLast24h: 2,
    });

    const fire = res.rows[1];
    expect(fire).toMatchObject({
      plot: "fire-05",
      // A blank name is no name: the page shows the plot label instead.
      teamName: null,
      boardId: null,
      frameId: null,
      columns: { map: 0, target: 0, interview: 0, problem: 0, idea: 0, test: 0, pitch: 0 },
      lastEdited: null,
      editorsLast24h: 0,
    });
  });

  it("falls back gracefully when elemental_boards.team_id does not exist yet", async () => {
    failing = {
      elemental_boards: { code: "42703", message: 'column elemental_boards.team_id does not exist' },
    };

    // With live teams present, loads teams with boardsMigrationPending = true
    const withTeams = await loadElementalTeamBoards("elemental-2026", NOW);
    expect(withTeams.status).toBe("ok");
    if (withTeams.status !== "ok") return;
    expect(withTeams.boardsMigrationPending).toBe(true);
    expect(withTeams.rows).toHaveLength(2);
    expect(withTeams.rows[0].boardId).toBeNull();

    // With no live teams yet, returns not_set_up (board_team_id)
    tables.elemental_teams = [];
    const empty = await loadElementalTeamBoards("elemental-2026", NOW);
    expect(empty).toEqual({ status: "not_set_up", edition: "elemental-2026", reason: "board_team_id" });
  });

  it("returns not_set_up when elemental_teams table is missing", async () => {
    failing = {
      elemental_teams: { code: "42P01", message: 'relation "elemental_teams" does not exist' },
    };
    const res = await loadElementalTeamBoards("elemental-2026", NOW);
    expect(res).toEqual({ status: "not_set_up", edition: "elemental-2026", reason: "teams_table" });
  });
});

describe("loadOwnTeamBoardHref", () => {
  it("links the team board this account is a member of, focused on the team's frame", async () => {
    tables.whiteboard_members = [{ whiteboard_id: "board-water" }, { whiteboard_id: "some-shift-board" }];
    expect(await loadOwnTeamBoardHref("user-1", "elemental-2026")).toBe("/whiteboard/board-water?focus=elemental-team-water");
    const members = queries.find((q) => q.table === "whiteboard_members")!;
    expect(members.filters).toContainEqual(["eq", "user_id", "user-1"]);
    const boards = queries.find((q) => q.table === "elemental_boards")!;
    expect(boards.filters).toContainEqual(["eq", "edition", "elemental-2026"]);
    expect(boards.filters).toContainEqual(["in", "board_id", ["board-water", "some-shift-board"]]);
  });

  it("is null with no board yet, and on any error", async () => {
    tables.whiteboard_members = [];
    expect(await loadOwnTeamBoardHref("user-1", "elemental-2026")).toBeNull();
    tables.whiteboard_members = [{ whiteboard_id: "board-water" }];
    failing = { elemental_boards: { code: "42703", message: "column elemental_boards.team_id does not exist" } };
    jest.spyOn(console, "error").mockImplementation(() => {});
    expect(await loadOwnTeamBoardHref("user-1", "elemental-2026")).toBeNull();
  });
});

describe("teamBoardOnOtherAccount", () => {
  it("is true when the sign-up's Discord team has a board", async () => {
    tables.hackathon_event_registration_members = [{ id: "member-1" }];
    tables.elemental_members = [{ team_id: "team-water" }];
    tables.elemental_boards = [{ board_id: "board-water" }];
    expect(await teamBoardOnOtherAccount("reg-1", "elemental-2026")).toBe(true);
    const discord = queries.find((q) => q.table === "elemental_members")!;
    expect(discord.filters).toContainEqual(["in", "registration_member_id", ["member-1"]]);
  });

  it("is false with no Discord team, and on any error", async () => {
    tables.hackathon_event_registration_members = [{ id: "member-1" }];
    tables.elemental_members = [];
    expect(await teamBoardOnOtherAccount("reg-1", "elemental-2026")).toBe(false);
    failing = { hackathon_event_registration_members: { code: "XX000", message: "down" } };
    jest.spyOn(console, "error").mockImplementation(() => {});
    expect(await teamBoardOnOtherAccount("reg-1", "elemental-2026")).toBe(false);
  });
});

describe("loadBoardPreviewRow", () => {
  it("reads one board as a team's row, from its frame's plot label", async () => {
    const { loadBoardPreviewRow } = await import("../elemental-boards");
    tables.whiteboards = [
      {
        id: "0f8b7c1e-1111-4222-8333-444455556666",
        elements: [{ id: "fr", type: "frame", x: 0, y: 0, width: 100, height: 100, isDeleted: false, customData: { [FRAME_TAG.team]: "t1", [FRAME_TAG.label]: "water-03" } }],
      },
    ];
    const row = await loadBoardPreviewRow("0f8b7c1e-1111-4222-8333-444455556666", NOW);
    expect(row).toMatchObject({ element: "water", slot: 3, plot: "water-03", frameId: "fr", countedTesters: 0 });
    expect(await loadBoardPreviewRow("not-a-uuid", NOW)).toBeNull();
  });
});
