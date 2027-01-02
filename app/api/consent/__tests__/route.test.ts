/** @jest-environment node */
import { NextRequest } from "next/server";

import { bornYearsAgo, fakeSupabase, type FakeRecord } from "@/lib/consent/fakeSupabase.fixtures";

import { GET, POST } from "../route";

const mockClient = jest.fn();
jest.mock("@/utils/supabase/server", () => ({ createClient: async () => mockClient() }));

function as(record: FakeRecord) {
  const fake = fakeSupabase(record);
  mockClient.mockReturnValue(fake.client);
  return fake.writes;
}

const post = (body: unknown) =>
  POST(new NextRequest("https://passionseed.org/api/consent", { method: "POST", body: typeof body === "string" ? body : JSON.stringify(body) }));

it("says what is missing, and never what is on record", async () => {
  as({ dateOfBirth: bornYearsAgo(16) });
  const response = await GET();
  expect(await response.json()).toEqual({ needs: { birthDate: false, guardian: true } });
  expect(response.headers.get("cache-control")).toContain("no-store");
});

it("needs a signed-in person for both", async () => {
  const writes = as({ userId: null });
  expect((await GET()).status).toBe(401);
  expect((await post({ dateOfBirth: bornYearsAgo(25) })).status).toBe(401);
  expect(writes).toEqual([]);
});

it("saves a good answer", async () => {
  const writes = as({});
  const guardian = { phone: "0800000000", relationship: "พ่อ", approved: true };
  const response = await post({ dateOfBirth: bornYearsAgo(16), guardian });
  expect(response.status).toBe(200);
  expect(writes).toHaveLength(2);
});

it.each([
  ["not json", "invalid_birth_date"],
  [{ dateOfBirth: 5 }, "invalid_birth_date"],
  [{ dateOfBirth: bornYearsAgo(16) }, "invalid_guardian"],
  [{ dateOfBirth: bornYearsAgo(16), guardian: { phone: "0800000000", relationship: "แม่", approved: "yes" } }, "invalid_guardian"],
])("refuses %p and saves nothing", async (body, code) => {
  const writes = as({});
  const response = await post(body);
  expect(response.status).toBe(422);
  expect((await response.json()).code).toBe(code);
  expect(writes).toEqual([]);
});
