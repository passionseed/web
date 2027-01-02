/** @jest-environment node */
import { NextRequest } from "next/server";

import { bornYearsAgo } from "@/lib/consent/fakeSupabase.fixtures";

import { POST } from "./route";

let mockStored: string | null = null;
const mockWrites: Array<{ table: string; values: Record<string, unknown> }> = [];

const mockAdmin = () => ({
  from: (table: string) => {
    let columns = "";
    const q: Record<string, unknown> = {
      select: (value: string) => ((columns = value), q),
      maybeSingle: async () => ({ data: columns === "date_of_birth" ? { date_of_birth: mockStored } : null, error: null }),
      then: (done: (value: unknown) => unknown) => Promise.resolve({ data: null, error: null }).then(done),
    };
    for (const step of ["eq", "neq", "delete"]) q[step] = () => q;
    for (const write of ["upsert", "insert"]) q[write] = (values: Record<string, unknown>) => (mockWrites.push({ table, values }), q);
    return q;
  },
});
jest.mock("@/utils/supabase/admin", () => ({ createAdminClient: () => mockAdmin() }));
jest.mock("@/utils/supabase/server", () => ({
  createClient: async () => ({
    auth: { getUser: async () => ({ data: { user: { id: "user-1", email: "a@example.invalid", app_metadata: {} } }, error: null }) },
  }),
}));

const finish = (date_of_birth: string, guardian = {}) =>
  POST(
    new NextRequest("http://localhost/api/onboarding/complete", {
      method: "POST",
      body: JSON.stringify({ username: "abc", date_of_birth, education_level: "high_school", preferred_language: "th", interests: [], ...guardian }),
    })
  );
const savedBirthDate = () => mockWrites.find((write) => write.table === "profiles")?.values.date_of_birth;
const parent = { guardian_phone: "0800000000", guardian_relationship: "แม่", guardian_approved: true };

beforeEach(() => {
  mockWrites.length = 0;
  mockStored = null;
});

it("someone on record as 16 can't come back as 25", async () => {
  mockStored = bornYearsAgo(16);
  const response = await finish(bornYearsAgo(25));
  expect(response.status).toBe(409);
  await expect(response.json()).resolves.toMatchObject({ code: "birth_date_on_record" });
  expect(mockWrites).toEqual([]);
});

it("the same birth date with a parent goes through", async () => {
  mockStored = bornYearsAgo(16);
  expect((await finish(mockStored, parent)).status).toBe(200);
  expect(savedBirthDate()).toBe(mockStored);
});

it.each([
  ["nothing on record", null],
  ["an impossible date on record", new Date().toISOString().slice(0, 10)],
  ["an adult fixing a typo", bornYearsAgo(30)],
])("%s can be filled in", async (_name, stored) => {
  mockStored = stored;
  expect((await finish(bornYearsAgo(25))).status).toBe(200);
  expect(savedBirthDate()).toBe(bornYearsAgo(25));
});
