/** @jest-environment node */
import { POST } from "./route";
import { checkRateLimit } from "@/lib/expert-interview/rate-limiter";
import { loginAccounts } from "@/lib/supabase/profile-contacts";

const mockInsert = jest.fn();
let mockRows: Record<string, unknown> = {};
const chain = (table: string) => {
  const query = {
    select: () => query,
    eq: () => query,
    limit: async () => ({ data: mockRows[table] ?? [], error: null }),
    maybeSingle: async () => ({ data: mockRows[table] ?? null }),
    insert: mockInsert,
  };
  return query;
};
jest.mock("@/lib/security/route-guards", () => ({
  requireUser: async () => ({ ok: true, value: { supabase: { from: chain }, userId: "me" } }),
  safeServerError: (error: string) => Response.json({ error }, { status: 500 }),
}));
jest.mock("@/lib/expert-interview/rate-limiter", () => ({ checkRateLimit: jest.fn() }));
jest.mock("@/utils/supabase/admin", () => ({ createAdminClient: () => ({ from: chain }) }));
jest.mock("@/lib/supabase/profile-contacts", () => ({ loginAccounts: jest.fn() }));

const add = (email: unknown) =>
  POST(new Request("http://x/api", { method: "POST", body: JSON.stringify({ email }) }), {
    params: Promise.resolve({ mapId: "m" }),
  });

beforeEach(() => {
  jest.mocked(checkRateLimit).mockResolvedValue({ allowed: true, remaining: 1, resetAt: new Date() });
  mockInsert.mockReset().mockResolvedValue({ error: null });
  mockRows = { learning_maps: { creator_id: "me" }, profiles: [{ id: "first" }, { id: "second" }] };
  const emails: Record<string, string> = { first: "other@example.invalid", second: "friend@example.invalid" };
  jest.mocked(loginAccounts).mockImplementation(
    async (ids) => new Map(ids.map((id) => [id as string, { email: emails[id as string], discordId: null }]))
  );
});

it("adds the account that signs in with the email", async () => {
  expect((await add(" Friend@Example.invalid ")).status).toBe(200);
  expect(mockInsert).toHaveBeenCalledWith({ map_id: "m", user_id: "second", granted_by: "me" });
});

it("finds nobody when no account signs in with the email", async () => {
  mockRows.profiles = [{ id: "first" }];
  expect((await add("friend@example.invalid")).status).toBe(404);
  expect(mockInsert).not.toHaveBeenCalled();
});

it("is only for the map's creator and instructors", async () => {
  mockRows.learning_maps = { creator_id: "someone" };
  expect((await add("friend@example.invalid")).status).toBe(403);
  mockRows.user_roles = [{ role: "instructor" }];
  expect((await add("friend@example.invalid")).status).toBe(200);
});

it("allows 20 tries an hour", async () => {
  jest.mocked(loginAccounts).mockClear();
  jest.mocked(checkRateLimit).mockResolvedValue({ allowed: false, remaining: 0, resetAt: new Date() });
  expect((await add("friend@example.invalid")).status).toBe(429);
  expect(checkRateLimit).toHaveBeenCalledWith("map-editors:me", 20);
  expect(loginAccounts).not.toHaveBeenCalled();
});
