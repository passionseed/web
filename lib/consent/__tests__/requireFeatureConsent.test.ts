/** @jest-environment node */
import { requireFeatureConsent } from "../requireFeatureConsent";
import { APPROVED_GUARDIAN, bornYearsAgo, fakeSupabase, type FakeRecord } from "../fakeSupabase.fixtures";

jest.mock("server-only", () => ({}));
const mockClient = jest.fn();
jest.mock("@/utils/supabase/server", () => ({ createClient: async () => mockClient() }));

async function check(record: FakeRecord) {
  mockClient.mockReturnValue(fakeSupabase(record).client);
  return requireFeatureConsent("ai");
}

it("lets an adult with a birth date through", async () => {
  expect(await check({ dateOfBirth: bornYearsAgo(25) })).toEqual({ ok: true, userId: "user-1" });
});

it("lets a minor with a parent's approval through", async () => {
  expect(await check({ dateOfBirth: bornYearsAgo(16), guardian: APPROVED_GUARDIAN })).toMatchObject({ ok: true });
});

it.each([{}, { dateOfBirth: bornYearsAgo(16) }])("answers 403 consent_required for %p", async (record) => {
  const result = await check(record);
  if (result.ok) throw new Error("should refuse");
  expect(result.response.status).toBe(403);
  expect(result.response.headers.get("cache-control")).toBe("no-store");
  expect(await result.response.json()).toEqual(result.refusal);
  expect(result.refusal).toMatchObject({ code: "consent_required", feature: "ai" });
});

it("answers 401 when signed out", async () => {
  const result = await check({ userId: null });
  expect(!result.ok && result.response.status).toBe(401);
});

it("answers 503, never yes, when the record can't be read", async () => {
  const error = jest.spyOn(console, "error").mockImplementation(() => {});
  const result = await check({ failRead: true });
  expect(!result.ok && result.response.status).toBe(503);
  expect(!result.ok && result.refusal.code).toBe("consent_unavailable");
  error.mockRestore();
});

it("checks the client it is given, for a request signed in by token", async () => {
  mockClient.mockReturnValue(fakeSupabase({ userId: null }).client);
  const { client } = fakeSupabase({ userId: "token-user", dateOfBirth: bornYearsAgo(25) });
  expect(await requireFeatureConsent("direction_finder", client)).toEqual({ ok: true, userId: "token-user" });
});
