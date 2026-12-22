import type { SupabaseClient, User } from "@supabase/supabase-js";

import { loadMeFacts } from "@/lib/me/load";
import { homePayTokenFor } from "@/lib/supabase/hackathon-event-registrations";
import { getAlumniMember } from "@/lib/supabase/shift-alumni-members";
import { enrollmentsFor } from "@/lib/supabase/shift-high-enrollments";
import { listSubmissions, teamForUser, teamShipSeed } from "@/lib/supabase/shift-high-teams";
import { createServiceRoleClient } from "@/utils/supabase/server";

jest.mock("server-only", () => ({}));
jest.mock("@/utils/supabase/server", () => ({ createServiceRoleClient: jest.fn() }));
jest.mock("@/lib/supabase/hackathon-event-registrations", () => ({ homePayTokenFor: jest.fn() }));
jest.mock("@/lib/supabase/shift-alumni-members", () => ({ getAlumniMember: jest.fn() }));
jest.mock("@/lib/supabase/shift-high-enrollments", () => ({ enrollmentsFor: jest.fn() }));
jest.mock("@/lib/supabase/shift-high-teams", () => ({ listSubmissions: jest.fn(), teamForUser: jest.fn(), teamShipSeed: jest.fn() }));

/** A client whose every query on a table resolves to that table's rows (or error). */
function client(tables: Record<string, { data?: unknown; count?: number; error?: { code: string } }>): SupabaseClient {
  return {
    from: (table: string) => {
      const result = { data: [], error: null, ...tables[table] };
      const query: Record<string, unknown> = { then: (ok: (r: unknown) => unknown) => Promise.resolve(result).then(ok) };
      for (const step of ["select", "eq", "neq", "not", "limit"]) query[step] = () => query;
      return query;
    },
  } as unknown as SupabaseClient;
}

const user = { id: "user-a", identities: [] } as unknown as User;
const noRoles = client({});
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
});
afterAll(() => {
  if (KEY === undefined) delete process.env.SUPABASE_SERVICE_ROLE_KEY;
  else process.env.SUPABASE_SERVICE_ROLE_KEY = KEY;
});

const TEAM = { id: "t", name: "A", station: 3, whiteboardId: null, dangerSince: null };

test("without the service key (previews, staging) it still answers, with the roles only", async () => {
  delete process.env.SUPABASE_SERVICE_ROLE_KEY;
  const facts = await loadMeFacts(user, client({ user_roles: { data: [{ role: "instructor" }] } }));
  expect(facts).toMatchObject({ roles: ["instructor"], incomplete: true, highTeam: null });
  expect(createServiceRoleClient).not.toHaveBeenCalled();
});

test("nothing found is not a failure", async () => {
  expect(await loadMeFacts(user, noRoles)).toMatchObject({ incomplete: false, highTeam: null, highEnrolled: false, elemental: false, shift: [] });
});

test("one failed lookup leaves the others standing", async () => {
  (teamForUser as jest.Mock).mockResolvedValue(TEAM);
  (homePayTokenFor as jest.Mock).mockRejectedValue(new Error("db down"));
  const facts = await loadMeFacts(user, noRoles);
  expect(facts.highTeam).toMatchObject({ name: "A", station: 3 });
  expect(facts).toMatchObject({ elemental: false, incomplete: true });
});

test("the answer is the newest live one for the team's own station, not for the station ahead", async () => {
  (teamForUser as jest.Mock).mockResolvedValue(TEAM);
  (listSubmissions as jest.Mock).mockResolvedValue([
    { status: "pending", station: 4 },
    { status: "withdrawn", station: 3 },
    { status: "returned", station: 3 },
  ]);
  expect((await loadMeFacts(user, noRoles)).highTeam?.answer).toBe("returned");
  (listSubmissions as jest.Mock).mockRejectedValue(new Error("db down"));
  expect((await loadMeFacts(user, noRoles)).highTeam?.answer).toBe("none");
});

test("unpaid enrolment counts as being in SHIFT High; only a contest place says so", async () => {
  (enrollmentsFor as jest.Mock).mockResolvedValue(new Map([["user-a", "unpaid"]]));
  expect(await loadMeFacts(user, noRoles)).toMatchObject({ highEnrolled: true, contestWinner: false });
  (enrollmentsFor as jest.Mock).mockResolvedValue(new Map([["user-a", "free_contest"]]));
  expect(await loadMeFacts(user, noRoles)).toMatchObject({ highEnrolled: true, contestWinner: true });
});

test("mentors get how many teams wait, each team once; others never cause the read", async () => {
  (createServiceRoleClient as jest.Mock).mockReturnValue(
    client({ shift_high_submissions: { data: [{ team_id: "t" }, { team_id: "t" }, { team_id: "u" }] }, shift_high_teams: { count: 1 } }),
  );
  expect((await loadMeFacts(user, client({ user_roles: { data: [{ role: "TA" }] } }))).review).toEqual({ waiting: 2, stuck: 1 });
  expect((await loadMeFacts(user, noRoles)).review).toBeNull();
});

test("SHIFT seats come from applications and from the alumni page", async () => {
  (createServiceRoleClient as jest.Mock).mockReturnValue(
    client({ shift_applications: { data: [{ cohort: "SHIFT[3]", status: "new", paid_at: null, join_token: "j" }] } }),
  );
  (getAlumniMember as jest.Mock).mockResolvedValue({ cohort: "SHIFT[1]", status: "pending" });
  expect((await loadMeFacts(user, noRoles)).shift).toEqual([
    { cohort: "SHIFT[3]", joinToken: "j", confirmed: false },
    { cohort: "SHIFT[1]", joinToken: null, confirmed: false, claimed: true },
  ]);
});
