jest.mock("server-only", () => ({}));
jest.mock("@/utils/supabase/server", () => ({
  createServiceRoleClient: () => {
    if (!process.env.SUPABASE_SERVICE_ROLE_KEY) throw new Error("SUPABASE_SERVICE_ROLE_KEY is not set");
    return { client: true };
  },
}));

import { pageDb } from "../pageDb";

describe("pageDb", () => {
  const env = process.env;
  beforeEach(() => {
    process.env = { ...env };
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    delete process.env.VERCEL_ENV;
  });
  afterAll(() => {
    process.env = env;
  });

  it("is null on a preview, which has no service-role key", () => {
    expect(pageDb()).toBeNull();
  });
  it("throws on production without the key", () => {
    process.env.VERCEL_ENV = "production";
    expect(() => pageDb()).toThrow("SUPABASE_SERVICE_ROLE_KEY");
  });
  it("gives the client when the key is there", () => {
    process.env.SUPABASE_SERVICE_ROLE_KEY = "test";
    expect(pageDb()).toEqual({ client: true });
  });
});
