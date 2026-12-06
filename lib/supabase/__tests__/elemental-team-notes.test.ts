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

import { loadTeamNotes, resolveTeamNotesViewer, type TeamNotesDeps } from "../elemental-team-notes";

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
    { id: "n2", body: "ลองคุยกับผู้ใช้จริง", created_at: "2026-12-06T10:00:00Z", author_name: "Mentor A" },
    { id: "n1", body: "เริ่มดี", created_at: "2026-12-06T09:00:00Z", author_name: "Host B" },
  ];
  const scores = [
    { staff_user_id: "user-1", score: 80 },
    { staff_user_id: "user-2", score: 50 },
  ];

  beforeEach(() => {
    const query = (rows: unknown[]) => {
      const q: Record<string, unknown> = {};
      for (const m of ["select", "eq", "order"]) q[m] = () => q;
      q.limit = () => Promise.resolve({ data: rows, error: null });
      q.then = (ok: (v: unknown) => unknown) => Promise.resolve({ data: rows, error: null }).then(ok);
      return q;
    };
    (createAdminClient as jest.Mock).mockReturnValue({
      from: (table: string) => query(table === "elemental_team_notes" ? notes : scores),
    });
  });

  it("gives staff every note with its author, the average and their own value", async () => {
    const data = await loadTeamNotes(TEAM, { role: "staff", userId: "user-1", authorName: "Staff One" });
    expect(data.notes.map((n) => n.authorName)).toEqual(["Mentor A", "Host B"]);
    expect(data.onsite).toEqual({ average: 65, count: 2 });
    expect(data.yourScore).toBe(80);
  });

  it("gives the team the notes and the average, without staff names or anyone's own value", async () => {
    const data = await loadTeamNotes(TEAM, { role: "team", userId: "user-1" });
    expect(data.notes.map((n) => n.body)).toEqual(["ลองคุยกับผู้ใช้จริง", "เริ่มดี"]);
    expect(data.notes.every((n) => n.authorName === null)).toBe(true);
    expect(data.onsite).toEqual({ average: 65, count: 2 });
    expect(data.yourScore).toBeNull();
  });
});
