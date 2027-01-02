import type { SupabaseClient, User } from "@supabase/supabase-js";

import { loadMeFacts } from "@/lib/me/load";
import { homePayTokenFor } from "@/lib/supabase/hackathon-event-registrations";
import { getAlumniMember } from "@/lib/supabase/shift-alumni-members";
import { enrollmentsFor } from "@/lib/supabase/shift-high-enrollments";
import { listSubmissions, teamForUser, teamShipSeed } from "@/lib/supabase/shift-high-teams";
import { getRegistrationForResearch } from "@/lib/supabase/hackathon-research";
import { loadCertificateOwner } from "@/lib/supabase/elemental-feedback";
import { listBoards } from "@/lib/supabase/whiteboards";
import { createServiceRoleClient } from "@/utils/supabase/server";

jest.mock("server-only", () => ({}));
jest.mock("@/utils/supabase/server", () => ({ createServiceRoleClient: jest.fn() }));
jest.mock("@/lib/supabase/hackathon-event-registrations", () => ({ homePayTokenFor: jest.fn() }));
jest.mock("@/lib/supabase/hackathon-research", () => ({ getRegistrationForResearch: jest.fn() }));
jest.mock("@/lib/supabase/elemental-feedback", () => ({ loadCertificateOwner: jest.fn() }));
jest.mock("@/lib/supabase/whiteboards", () => ({ listBoards: jest.fn(), profilesById: jest.fn(async () => ({ "user-b": { name: "Bee Example", avatarUrl: null } })) }));
jest.mock("@/lib/supabase/shift-alumni-members", () => ({ getAlumniMember: jest.fn() }));
jest.mock("@/lib/supabase/shift-high-enrollments", () => ({ enrollmentsFor: jest.fn() }));
jest.mock("@/lib/supabase/shift-high-teams", () => ({ listSubmissions: jest.fn(), teamForUser: jest.fn(), teamShipSeed: jest.fn() }));

/** A client whose every query on a table resolves to that table's rows (or error). */
function client(tables: Record<string, { data?: unknown; count?: number; error?: { code: string } }>): SupabaseClient {
  return {
    from: (table: string) => {
      const result = { data: [], error: null, ...tables[table] };
      const query: Record<string, unknown> = { then: (ok: (r: unknown) => unknown) => Promise.resolve(result).then(ok) };
      for (const step of ["select", "eq", "neq", "not", "limit", "order", "maybeSingle"]) query[step] = () => query;
      return query;
    },
  } as unknown as SupabaseClient;
}

const user = { id: "user-a", identities: [] } as unknown as User;
const NOW = new Date("2027-01-12T17:00:00+07:00");
const load = (session = client({})) => loadMeFacts(user, session, NOW);
const KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

beforeEach(() => {
  process.env.SUPABASE_SERVICE_ROLE_KEY = "test";
  jest.spyOn(console, "error").mockImplementation(() => {});
  (createServiceRoleClient as jest.Mock).mockReturnValue(client({}));
  (homePayTokenFor as jest.Mock).mockResolvedValue(null);
  (getAlumniMember as jest.Mock).mockResolvedValue(null);
  (enrollmentsFor as jest.Mock).mockResolvedValue(new Map());
  (teamForUser as jest.Mock).mockResolvedValue(null);
  (listSubmissions as jest.Mock).mockResolvedValue([]);
  (teamShipSeed as jest.Mock).mockResolvedValue(7);
  (listBoards as jest.Mock).mockResolvedValue([]);
  (getRegistrationForResearch as jest.Mock).mockResolvedValue({ id: "reg", teamId: "team" });
  (loadCertificateOwner as jest.Mock).mockResolvedValue(null);
});
afterAll(() => {
  if (KEY === undefined) delete process.env.SUPABASE_SERVICE_ROLE_KEY;
  else process.env.SUPABASE_SERVICE_ROLE_KEY = KEY;
});

const TEAM = { id: "t", name: "A", station: 3, whiteboardId: "wb", dangerSince: null };
const mentorSession = client({ user_roles: { data: [{ role: "TA" }] } });

test("without the service key (previews, staging) it still answers, with the roles only", async () => {
  delete process.env.SUPABASE_SERVICE_ROLE_KEY;
  expect(await load(mentorSession)).toMatchObject({ roles: ["TA"], incomplete: true, high: null, discord: null });
  expect(createServiceRoleClient).not.toHaveBeenCalled();
});

test("nothing found is not a failure, and the round's Discord stays private", async () => {
  expect(await load()).toMatchObject({ incomplete: false, high: null, highEnrolled: false, elemental: false, shift: [], discord: null });
});

test("one failed lookup leaves the others standing", async () => {
  (teamForUser as jest.Mock).mockResolvedValue(TEAM);
  (homePayTokenFor as jest.Mock).mockRejectedValue(new Error("db down"));
  const facts = await load();
  expect(facts.high?.team.name).toBe("A");
  expect(facts).toMatchObject({ elemental: false, incomplete: true });
});

test("the team stands without its answers, and gives first names only", async () => {
  (teamForUser as jest.Mock).mockResolvedValue(TEAM);
  (listSubmissions as jest.Mock).mockRejectedValue(new Error("db down"));
  (createServiceRoleClient as jest.Mock).mockReturnValue(
    client({ shift_high_team_members: { data: [{ user_id: "user-b", joined_at: "2027-01-05T20:00:00+07:00" }] } }),
  );
  const { high, incomplete } = await load();
  expect(high?.answers).toEqual([]);
  expect(high?.people.map((p) => p.name)).toEqual(["Bee"]);
  expect(incomplete).toBe(false);
});

test("an answer sent back brings the place on the board it came from", async () => {
  (teamForUser as jest.Mock).mockResolvedValue(TEAM);
  (listSubmissions as jest.Mock).mockResolvedValue([{ id: "s", status: "returned", station: 3, submittedAt: "2027-01-11T20:00:00+07:00" }]);
  (createServiceRoleClient as jest.Mock).mockReturnValue(client({ shift_high_submissions: { data: { first: "el" } } }));
  expect((await load()).high?.sentBackElement).toBe("el");
});

test("the team's own board is opened from the team, not listed again", async () => {
  (teamForUser as jest.Mock).mockResolvedValue(TEAM);
  (listBoards as jest.Mock).mockResolvedValue(["wb", "other"].map((id) => ({ id, title: id, updatedAt: "2027-01-11T20:00:00+07:00", thumbnail: null })));
  expect((await load()).things.boards).toEqual([{ href: "/whiteboard/other", title: "other", when: "แก้ล่าสุด เมื่อวาน", thumbnail: null }]);
});

test("unpaid enrolment counts as being in SHIFT High; only a contest place says so", async () => {
  (enrollmentsFor as jest.Mock).mockResolvedValue(new Map([["user-a", "unpaid"]]));
  expect(await load()).toMatchObject({ highEnrolled: true, contestWinner: false, discord: expect.any(String) });
  (enrollmentsFor as jest.Mock).mockResolvedValue(new Map([["user-a", "free_contest"]]));
  expect(await load()).toMatchObject({ highEnrolled: true, contestWinner: true });
});

test("only mentors read the queue", async () => {
  (createServiceRoleClient as jest.Mock).mockReturnValue(
    client({ shift_high_submissions: { data: [{ team_id: "t", station: 1, submitted_at: "x" }] }, shift_high_teams: { data: [{ id: "t", name: "A", station: 1, danger_since: null, danger_note: null }] } }),
  );
  expect((await load(mentorSession)).mentor?.pending).toEqual([{ teamId: "t", station: 1, submittedAt: "x" }]);
  expect((await load()).mentor).toBeNull();
});

test("SHIFT seats come from applications and from the alumni page", async () => {
  (createServiceRoleClient as jest.Mock).mockReturnValue(
    client({ shift_applications: { data: [{ cohort: "SHIFT[3]", status: "new", paid_at: null, join_token: "j" }] } }),
  );
  (getAlumniMember as jest.Mock).mockResolvedValue({ cohort: "SHIFT[1]", status: "pending" });
  expect((await load()).shift).toEqual([
    { cohort: "SHIFT[3]", joinToken: "j", confirmed: false },
    { cohort: "SHIFT[1]", joinToken: null, confirmed: false, claimed: true },
  ]);
});

test("the TCAS year is their own answer, else the SHIFT application's", async () => {
  const applied = [{ cohort: "SHIFT[3]", status: "new", paid_at: null, join_token: null, grade: "m5", created_at: "2026-11-01T10:00:00+07:00" }];
  (createServiceRoleClient as jest.Mock).mockReturnValue(client({ shift_applications: { data: applied } }));
  expect((await load()).tcasYear).toBe(71);
  const chosen = { ...user, user_metadata: { tcas_year: 72 } } as unknown as User;
  expect((await loadMeFacts(chosen, client({}), NOW)).tcasYear).toBe(72);
  delete process.env.SUPABASE_SERVICE_ROLE_KEY;
  expect((await loadMeFacts(chosen, client({}), NOW)).tcasYear).toBe(72);
  expect((await load()).tcasYear).toBeNull();
});

describe("what a hackathon student keeps", () => {
  const handIn = { id: "h", project_name: "P", problem_th: "why", description: "d", cover_image_url: null, prototype_url: "https://p.example/", is_published: true };
  beforeEach(() => (homePayTokenFor as jest.Mock).mockResolvedValue("token"));

  test("the project, with a gallery page only once staff published it, and only a web address as a link", async () => {
    (createServiceRoleClient as jest.Mock).mockReturnValue(client({ hackathon_event_handins: { data: handIn } }));
    expect((await load()).things.projects[0]).toMatchObject({ name: "P", about: "why", gallery: "/hackathon/elemental/gallery/h", prototype: "https://p.example/" });
    (createServiceRoleClient as jest.Mock).mockReturnValue(
      client({ hackathon_event_handins: { data: { ...handIn, is_published: false, prototype_url: "javascript:alert(1)" } } }),
    );
    expect((await load()).things.projects[0]).toMatchObject({ gallery: null, prototype: null });
  });

  test.each([
    ["ready", { gate: "open", feedback: { submittedAt: "x", certificateName: "N" } }, { todo: null, image: expect.any(String) }],
    ["form not answered", { gate: "open", feedback: null }, { todo: expect.any(String), image: null }],
    ["parent not asked yet", { gate: "parent", feedback: null }, { todo: expect.stringContaining("ผู้ปกครอง"), image: null }],
  ])("the certificate: %s", async (_, state, expected) => {
    (loadCertificateOwner as jest.Mock).mockResolvedValue({ state });
    expect((await load()).things.certificates[0]).toMatchObject(expected);
  });

  test("no certificate when the team never handed in", async () => {
    (loadCertificateOwner as jest.Mock).mockResolvedValue({ state: { gate: "no_handin" } });
    expect((await load()).things.certificates).toEqual([]);
  });
});
