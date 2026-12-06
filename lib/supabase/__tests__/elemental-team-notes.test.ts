/**
 * Team notes access (HAC-116): staff see the staff view, a student sees only
 * their own team, everyone else (another team, signed out, anonymous, a bad
 * id, a team of another event) is refused, so the page 404s. The team view
 * never gets staff names or their own score.
 */
import type { User } from "@supabase/supabase-js";

jest.mock("server-only", () => ({}));
jest.mock("@/utils/supabase/server", () => ({ createClient: jest.fn() }));
jest.mock("@/utils/supabase/admin", () => ({ createAdminClient: jest.fn() }));
jest.mock("@/lib/supabase/elemental-mentor-access", () => ({ checkMentorAccess: jest.fn() }));

import { createAdminClient } from "@/utils/supabase/admin";

import { loadTeamNotes, loadTeamNotesUnreadForBoard, resolveTeamNotesViewer, type TeamNotesDeps } from "../elemental-team-notes";

const TEAM = "6f1c2a9e-0b8d-4f5e-9a7c-1d2e3f4a5b6c";
const OTHER_TEAM = "7a2d3b0f-1c9e-4a6f-8b8d-2e3f4a5b6c7d";

const user = (over: Partial<User> = {}): User =>
  ({ id: "user-1", is_anonymous: false, user_metadata: { full_name: "Staff One" }, identities: [], ...over }) as unknown as User;

/** Staff ids and the team each student is on. */
const deps = (opts: { staff?: string[]; members?: Record<string, string> } = {}): TeamNotesDeps & { calls: string[] } => {
  const calls: string[] = [];
  return {
    calls,
    teamName: async (id) => (id === TEAM || id === OTHER_TEAM ? `ทีม ${id.slice(0, 4)}` : null),
    isStaff: async (u) => {
      calls.push("isStaff");
      return (opts.staff ?? []).includes(u.id);
    },
    isMember: async (u, id) => {
      calls.push("isMember");
      return opts.members?.[u.id] === id;
    },
  };
};

describe("resolveTeamNotesViewer", () => {
  it("gives staff the staff view with their display name", async () => {
    const found = await resolveTeamNotesViewer(user(), TEAM, deps({ staff: ["user-1"] }));
    expect(found).toEqual({ viewer: { role: "staff", userId: "user-1", authorName: "Staff One" }, teamName: "ทีม 6f1c" });
  });

  it("gives staff any team of the event", async () => {
    const found = await resolveTeamNotesViewer(user(), OTHER_TEAM, deps({ staff: ["user-1"] }));
    expect(found?.viewer.role).toBe("staff");
  });

  it("gives a student the team view of their own team", async () => {
    const found = await resolveTeamNotesViewer(user(), TEAM, deps({ members: { "user-1": TEAM } }));
    expect(found?.viewer).toEqual({ role: "team", userId: "user-1" });
  });

  it("refuses a student of another team", async () => {
    expect(await resolveTeamNotesViewer(user(), OTHER_TEAM, deps({ members: { "user-1": TEAM } }))).toBeNull();
  });

  it("refuses a signed-in person with no role and no team", async () => {
    expect(await resolveTeamNotesViewer(user(), TEAM, deps())).toBeNull();
  });

  it("refuses signed out and anonymous sessions without asking anything", async () => {
    const d = deps({ staff: ["user-1"], members: { "user-1": TEAM } });
    expect(await resolveTeamNotesViewer(null, TEAM, d)).toBeNull();
    expect(await resolveTeamNotesViewer(user({ is_anonymous: true }), TEAM, d)).toBeNull();
    expect(d.calls).toEqual([]);
  });

  it("refuses a bad id or a team that isn't in this event, even for staff", async () => {
    const d = deps({ staff: ["user-1"] });
    expect(await resolveTeamNotesViewer(user(), "not-a-uuid", d)).toBeNull();
    expect(await resolveTeamNotesViewer(user(), "00000000-0000-4000-8000-000000000000", d)).toBeNull();
    expect(d.calls).toEqual([]);
  });

  it("doesn't look up membership for staff", async () => {
    const d = deps({ staff: ["user-1"] });
    await resolveTeamNotesViewer(user(), TEAM, d);
    expect(d.calls).toEqual(["isStaff"]);
  });
});

describe("loadTeamNotes", () => {
  const notes = [
    { id: "n3", kind: "memo", body: "MEMO: ทีมนี้ยังอ่อน", created_at: "2026-12-06T11:00:00Z", author_name: "Host C" },
    { id: "n2", kind: "team", body: "ลองคุยกับผู้ใช้จริง", created_at: "2026-12-06T10:00:00Z", author_name: "Mentor A" },
    { id: "n1", kind: "team", body: "เริ่มดี", created_at: "2026-12-06T09:00:00Z", author_name: "Host B" },
    { id: "n0", kind: "weird", body: "MEMO-ish", created_at: "2026-12-06T08:00:00Z", author_name: "Host D" },
  ];
  const scores = [
    { staff_user_id: "user-1", score: 80 },
    { staff_user_id: "user-2", score: 50 },
  ];
  let eqs: [string, unknown][] = [];

  beforeEach(() => {
    eqs = [];
    // The fake ignores filters on purpose: the team view must stay memo-free even if the query were wrong.
    const query = (rows: unknown[]) => {
      const q: Record<string, unknown> = {};
      for (const m of ["select", "order"]) q[m] = () => q;
      q.eq = (col: string, val: unknown) => {
        eqs.push([col, val]);
        return q;
      };
      q.limit = () => Promise.resolve({ data: rows, error: null });
      q.then = (ok: (v: unknown) => unknown) => Promise.resolve({ data: rows, error: null }).then(ok);
      return q;
    };
    (createAdminClient as jest.Mock).mockReturnValue({
      from: (table: string) => query(table === "elemental_team_notes" ? notes : scores),
    });
  });

  it("gives staff every note with its kind and author, the average and their own value", async () => {
    const data = await loadTeamNotes(TEAM, { role: "staff", userId: "user-1", authorName: "Staff One" });
    expect(data.notes.map((n) => [n.id, n.kind, n.authorName])).toEqual([
      ["n3", "memo", "Host C"],
      ["n2", "team", "Mentor A"],
      ["n1", "team", "Host B"],
      ["n0", "memo", "Host D"],
    ]);
    expect(data.onsite).toEqual({ average: 65, count: 2 });
    expect(data.yourScore).toBe(80);
  });

  it("gives the team team notes only: no memo, no unknown kind, no staff names, no one's own value", async () => {
    const data = await loadTeamNotes(TEAM, { role: "team", userId: "user-1" });
    expect(data.notes.map((n) => n.body)).toEqual(["ลองคุยกับผู้ใช้จริง", "เริ่มดี"]);
    expect(JSON.stringify(data)).not.toContain("MEMO");
    expect(data.notes.every((n) => n.authorName === null && n.kind === "team")).toBe(true);
    expect(data.onsite).toEqual({ average: 65, count: 2 });
    expect(data.yourScore).toBeNull();
  });

  it("asks the database for team notes only in the team view", async () => {
    await loadTeamNotes(TEAM, { role: "team", userId: "user-1" });
    expect(eqs).toContainEqual(["kind", "team"]);
  });
});

describe("loadTeamNotesUnreadForBoard", () => {
  const BOARD = "9c4f5d2b-3e1a-4c8b-8d0f-4a5b6c7d8e9f";
  const ELEMENTAL_TEAM = "0d5a6e3c-4f2b-4d9c-9e1a-5b6c7d8e9f0a";
  type Row = Record<string, unknown>;
  let tables: Record<string, Row[]> = {};

  beforeEach(() => {
    // Two teams and two users, so a missing team or user filter shows up as a wrong count.
    tables = {
      elemental_boards: [{ board_id: BOARD, edition: "elemental-2026", team_id: ELEMENTAL_TEAM }],
      elemental_teams: [{ id: ELEMENTAL_TEAM, hackathon_team_id: TEAM }],
      elemental_team_notes: [
        { hackathon_team_id: TEAM, kind: "team", created_at: "2026-12-07T10:00:00Z" },
        { hackathon_team_id: TEAM, kind: "memo", created_at: "2026-12-07T10:30:00Z", body: "MEMO" },
        { hackathon_team_id: TEAM, kind: "team", created_at: "2026-12-07T08:00:00Z" },
        { hackathon_team_id: OTHER_TEAM, kind: "team", created_at: "2026-12-07T11:00:00Z" },
        { hackathon_team_id: OTHER_TEAM, kind: "team", created_at: "2026-12-07T11:30:00Z" },
      ],
      elemental_team_note_reads: [
        { hackathon_team_id: TEAM, user_id: "user-1", last_read_at: "2026-12-07T09:00:00Z" },
        { hackathon_team_id: TEAM, user_id: "user-2", last_read_at: "2026-12-07T12:00:00Z" },
      ],
    };
    (createAdminClient as jest.Mock).mockReturnValue({
      from: (table: string) => {
        const filters: [string, unknown][] = [];
        const rows = () => (tables[table] ?? []).filter((r) => filters.every(([c, v]) => r[c] === v));
        const q: Record<string, unknown> = {};
        for (const m of ["select", "order", "not", "limit"]) q[m] = () => q;
        q.eq = (col: string, val: unknown) => {
          filters.push([col, val]);
          return q;
        };
        q.maybeSingle = () => Promise.resolve({ data: rows()[0] ?? null, error: null });
        q.then = (ok: (v: unknown) => unknown) => Promise.resolve({ data: rows(), error: null }).then(ok);
        return q;
      },
    });
  });

  it("counts this student's unseen team notes on their own team, never a memo or another team's note", async () => {
    const found = await loadTeamNotesUnreadForBoard(user(), BOARD, deps({ members: { "user-1": TEAM } }));
    expect(found).toEqual({ unread: 1, href: `/hackathon/elemental/team-notes/${TEAM}` });
    expect(JSON.stringify(found)).not.toContain("MEMO");
  });

  it("uses this student's own read time, not a teammate's", async () => {
    const found = await loadTeamNotesUnreadForBoard(user({ id: "user-3" }), BOARD, deps({ members: { "user-3": TEAM } }));
    expect(found?.unread).toBe(2);
  });

  it("says nothing to staff, another team's student, or on a board that is not a team board", async () => {
    expect(await loadTeamNotesUnreadForBoard(user(), BOARD, deps({ staff: ["user-1"] }))).toBeNull();
    expect(await loadTeamNotesUnreadForBoard(user(), BOARD, deps({ members: { "user-1": OTHER_TEAM } }))).toBeNull();
    tables.elemental_boards = [];
    expect(await loadTeamNotesUnreadForBoard(user(), BOARD, deps({ members: { "user-1": TEAM } }))).toBeNull();
  });

  it("says nothing signed out or for a bad board id", async () => {
    expect(await loadTeamNotesUnreadForBoard(null, BOARD, deps())).toBeNull();
    expect(await loadTeamNotesUnreadForBoard(user(), "nope", deps({ members: { "user-1": TEAM } }))).toBeNull();
  });
});
