/**
 * The team evidence loader: an owner's view reads only its element's teams,
 * never selects names, Discord ids, "who" or "quote", and never carries the
 * board link unless asked (mentors and staff).
 */

type Query = { table: string; columns: string; filters: unknown[][] };
const queries: Query[] = [];
let tables: Record<string, unknown[]> = {};

function fakeClient() {
  return {
    from(table: string) {
      const q: Query = { table, columns: "", filters: [] };
      queries.push(q);
      const chain: Record<string, unknown> = {};
      for (const m of ["eq", "neq", "in", "is", "gte", "not", "order", "range"]) {
        chain[m] = (...args: unknown[]) => {
          q.filters.push([m, ...args]);
          return chain;
        };
      }
      chain.select = (columns: string) => {
        q.columns = columns;
        return chain;
      };
      chain.then = (resolve: (v: unknown) => void) => {
        let rows = tables[table] ?? [];
        for (const [m, col, val] of q.filters as [string, string, unknown][]) {
          if (m === "in") rows = rows.filter((r) => (val as unknown[]).includes((r as Record<string, unknown>)[col]));
        }
        resolve({ data: rows, error: null });
      };
      return chain;
    },
  };
}

jest.mock("@/utils/supabase/admin", () => ({ createAdminClient: () => fakeClient() }));
jest.mock("server-only", () => ({}));

import { FRAME_TAG } from "@/lib/elemental/board/contract";
import { loadTeamEvidence } from "../elemental-team-evidence";

const NOW = new Date("2026-12-07T12:00:00Z");
const AUTHOR = "99999999-8888-4777-8666-555555555555";

function boardFor(team: string, text: string): unknown[] {
  return [
    { id: `f-${team}`, type: "frame", x: 0, y: 0, width: 1000, height: 500, customData: { [FRAME_TAG.team]: team, [FRAME_TAG.label]: "x" } },
    { id: `z-${team}`, type: "rectangle", x: 0, y: 0, width: 400, height: 400, frameId: `f-${team}`, customData: { zone: "target" } },
    { id: `n-${team}`, type: "rectangle", x: 100, y: 100, width: 100, height: 80, frameId: `f-${team}`, updated: NOW.getTime() - 60_000, customData: { updatedBy: AUTHOR } },
    { id: `t-${team}`, type: "text", x: 100, y: 100, width: 90, height: 60, frameId: `f-${team}`, containerId: `n-${team}`, text, originalText: text },
  ];
}

beforeEach(() => {
  queries.length = 0;
  tables = {
    elemental_teams: [
      { id: "team-w1", edition: "elemental-2026", element: "water", slot: 1, status: "active", hackathon_team_id: "hack-w1" },
      { id: "team-w2", edition: "elemental-2026", element: "water", slot: 2, status: "channel_pending", hackathon_team_id: null },
      { id: "team-f1", edition: "elemental-2026", element: "fire", slot: 1, status: "active", hackathon_team_id: "hack-f1" },
    ],
    elemental_boards: [
      { board_id: "board-w1", team_id: "team-w1" },
      { board_id: "board-f1", team_id: "team-f1" },
    ],
    whiteboards: [
      { id: "board-w1", elements: boardFor("team-w1", "แม่ค้าในตลาด") },
      { id: "board-f1", elements: boardFor("team-f1", "FIRE-ONLY-NOTE") },
    ],
    hackathon_event_teams: [
      { id: "hack-w1", board_name: "Rainmakers", leaderboard_hidden: false },
      { id: "hack-f1", board_name: "Firestarters", leaderboard_hidden: false },
    ],
    elemental_tester_entries: [
      { team_id: "team-w1", created_at: "2026-12-07T10:00:00Z", tried: "ลองถังพับ", changed: null },
      { team_id: "team-f1", created_at: "2026-12-07T10:00:00Z", tried: "FIRE-TESTER", changed: null },
    ],
  };
});

describe("loadTeamEvidence", () => {
  it("returns only the asked element's teams (an owner sees only their element)", async () => {
    const res = await loadTeamEvidence({ edition: "elemental-2026", element: "water", audience: "owner", now: NOW });
    expect(res.status).toBe("ok");
    if (res.status !== "ok") return;
    expect(res.teams.map((t) => t.plot)).toEqual(["water-01", "water-02"]);
    expect(res.counts).toMatchObject({ water: 2, fire: 1, earth: 0 });
    const json = JSON.stringify(res);
    expect(json).not.toMatch(/FIRE-ONLY-NOTE|FIRE-TESTER|Firestarters/);
    // Boards and tester entries of other elements' teams are never even read.
    const wb = queries.find((q) => q.table === "whiteboards")!;
    expect(wb.filters).toContainEqual(["in", "id", ["board-w1"]]);
    const testers = queries.find((q) => q.table === "elemental_tester_entries")!;
    expect(testers.filters).toContainEqual(["in", "team_id", ["team-w1", "team-w2"]]);
  });

  it("gives owners counts only: no note or tester text, author, team id or board link", async () => {
    const res = await loadTeamEvidence({ edition: "elemental-2026", element: "water", audience: "owner", now: NOW });
    if (res.status !== "ok") throw new Error("not ok");
    const w1 = res.teams[0];
    expect(w1.label).toBe("Rainmakers");
    expect(w1.blocks.find((b) => b.zone === "target")).toMatchObject({ count: 1, notes: [] });
    expect(w1.testers).toEqual([]);
    expect(w1.testerCount).toBe(1);
    const json = JSON.stringify(res);
    for (const leak of [AUTHOR, "team-w1", "hack-w1", "board-w1", "updatedBy", "แม่ค้าในตลาด", "ลองถังพับ"]) expect(json).not.toContain(leak);
    expect(res.teams.every((t) => t.boardHref === null)).toBe(true);
  });

  it("reads notes and tester entries for mentors and staff, never the author", async () => {
    const res = await loadTeamEvidence({ edition: "elemental-2026", element: "water", audience: "mentor", now: NOW });
    if (res.status !== "ok") throw new Error("not ok");
    const w1 = res.teams[0];
    expect(w1.blocks.find((b) => b.zone === "target")?.notes.map((n) => n.text)).toEqual(["แม่ค้าในตลาด"]);
    expect(w1.testers).toEqual([{ at: "2026-12-07T10:00:00Z", tried: "ลองถังพับ", changed: null }]);
    const json = JSON.stringify(res);
    // The mentors' board link names the frame (f-team-w1), so only the author and sign-up ids are checked here.
    for (const leak of [AUTHOR, "hack-w1", "updatedBy"]) expect(json).not.toContain(leak);
  });

  it("links each real board for mentors and staff", async () => {
    const res = await loadTeamEvidence({ edition: "elemental-2026", element: "water", audience: "mentor", now: NOW });
    if (res.status !== "ok") throw new Error("not ok");
    expect(res.teams[0].boardHref).toBe("/whiteboard/board-w1?focus=f-team-w1");
    expect(res.teams[1].boardHref).toBeNull();
  });

  it("never selects project names, members, Discord ids, 'who' or 'quote'", async () => {
    await loadTeamEvidence({ edition: "elemental-2026", element: "water", audience: "mentor", now: NOW });
    const selected = queries.map((q) => `${q.table}: ${q.columns}`).join("\n");
    for (const banned of ["project_name", "discord", "school", "full_name", "nickname", "who", "quote", "logger", "created_by", "email"]) {
      expect(selected).not.toMatch(new RegExp(`\\b${banned}`));
    }
  });
});
