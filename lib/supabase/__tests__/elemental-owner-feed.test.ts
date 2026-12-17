/**
 * The loader reads only the columns the owner privacy rule lets through, and
 * matches bookings to teams. A fake Supabase client records every query.
 */

type Query = { table: string; columns: string; filters: unknown[][] };
const queries: Query[] = [];
let tables: Record<string, unknown[]> = {};
let failing: Record<string, { code: string; message: string }> = {};
const rpcs: { fn: string; args: unknown }[] = [];

function fakeClient() {
  return {
    rpc(fn: string, args: unknown) {
      rpcs.push({ fn, args });
      return Promise.resolve(failing[fn] ? { data: null, error: failing[fn] } : { data: tables[fn] ?? [], error: null });
    },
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
      chain.then = (resolve: (v: unknown) => void) =>
        resolve(failing[table] ? { data: null, error: failing[table] } : { data: tables[table] ?? [], error: null });
      return chain;
    },
  };
}

jest.mock("@/utils/supabase/admin", () => ({ createAdminClient: () => fakeClient() }));

import { loadOwnerFeed } from "../elemental-owner-feed";

const NOW = new Date("2026-12-08T02:00:00Z");

beforeEach(() => {
  queries.length = 0;
  rpcs.length = 0;
  failing = {};
  tables = {
    elemental_teams: [
      { id: "e1", hackathon_team_id: "h1", handin_at: null },
      { id: "e2", hackathon_team_id: null, handin_at: "2026-12-07T10:00:00Z" },
    ],
    hackathon_event_teams: [{ id: "h1", board_name: "Rainmakers", leaderboard_hidden: false }],
    elemental_checkins: [{ team_id: "e1", day: "2026-12-08" }],
    elemental_tester_entries: [{ team_id: "e1", created_at: "2026-12-07T10:00:00Z", tried: "ลองถัง", changed: "เพิ่มตะแกรง" }],
    hackathon_event_handins: [],
    elemental_board_edit_days: [],
    mentor_bookings: [
      { slot_datetime: "2026-12-08T07:30:00Z", status: "confirmed", student_id: "p1" },
      { slot_datetime: "2026-12-09T07:30:00Z", status: "pending", student_id: "p2" },
    ],
    hackathon_participants: [
      { id: "p1", email: "Student@Example.com" },
      { id: "p2", email: "other@example.com" },
    ],
    hackathon_event_registrations: [{ contact_email: "student@example.com", team_id: "h1" }],
  };
});

describe("loadOwnerFeed", () => {
  it("never selects who, quote, names, Discord ids, schools or booking notes", async () => {
    await loadOwnerFeed("water", "m1", NOW);
    const selected = queries.map((q) => `${q.table}: ${q.columns}`).join("\n");
    for (const banned of ["who", "quote", "full_name", "nickname", "school", "discord", "logger", "notes", "name,", "project_name", "consent", "research"]) {
      expect(selected).not.toMatch(new RegExp(`\\b${banned}`));
    }
    const testers = queries.find((q) => q.table === "elemental_tester_entries")!;
    expect(testers.columns).toBe("team_id, created_at, tried, changed");
    expect(testers.filters).toContainEqual(["is", "removed_at", null]);
  });

  it("builds the feed for the element, matching bookings to teams by sign-up email", async () => {
    const feed = await loadOwnerFeed("water", "m1", NOW);
    expect(feed).not.toBeNull();
    const teamsQuery = queries.find((q) => q.table === "elemental_teams")!;
    expect(teamsQuery.filters).toEqual(expect.arrayContaining([["eq", "element", "water"], ["neq", "status", "archived"]]));
    const rain = feed!.teams.find((t) => t.id === "e1")!;
    expect(rain.label).toBe("Rainmakers");
    expect(rain.checkedInToday).toBe(true);
    expect(rain.bookings).toEqual([{ slot: "2026-12-08T07:30:00Z", status: "confirmed" }]);
    expect(feed!.teams.find((t) => t.id === "e2")!.handedIn).toBe(true);
    expect(feed!.unmatchedBookings).toBe(1);
  });

  it("still loads without the hand-in table, and returns null when the island tables are missing", async () => {
    failing = { hackathon_event_handins: { code: "42P01", message: 'relation "hackathon_event_handins" does not exist' } };
    expect(await loadOwnerFeed("water", null, NOW)).not.toBeNull();
    failing = { elemental_teams: { code: "42P01", message: 'relation "elemental_teams" does not exist' } };
    const error = jest.spyOn(console, "error").mockImplementation(() => {});
    expect(await loadOwnerFeed("water", null, NOW)).toBeNull();
    expect(JSON.stringify(error.mock.calls)).not.toContain("relation");
    error.mockRestore();
  });

  it("counts a member's board edit as a check-in, for this element's teams only", async () => {
    tables.elemental_checkins = [];
    tables.elemental_tester_entries = [];
    tables.elemental_board_edit_days = [
      { team_id: "e2", day: "2026-12-07" },
      { team_id: "other-element", day: "2026-12-08" },
    ];
    const feed = await loadOwnerFeed("water", null, NOW);
    expect(rpcs).toEqual([{ fn: "elemental_board_edit_days", args: { p_edition: expect.any(String), p_from: "2026-12-07", p_to: "2026-12-08" } }]);
    const e2 = feed!.teams.find((t) => t.id === "e2")!;
    expect(e2.checkedInYesterday).toBe(true);
    expect(e2.checkedInToday).toBe(false);
    expect(feed!.teams.find((t) => t.id === "e1")!.checkedInYesterday).toBe(false);
  });

  it("still loads when the board-edit function is missing", async () => {
    failing = { elemental_board_edit_days: { code: "42883", message: "function does not exist" } };
    const error = jest.spyOn(console, "error").mockImplementation(() => {});
    const feed = await loadOwnerFeed("water", null, NOW);
    expect(feed!.teams.find((t) => t.id === "e1")!.checkedInToday).toBe(true);
    error.mockRestore();
  });
});
