import { HOME_WINNERS } from "@/lib/content/home-winners";

jest.mock("server-only", () => ({}), { virtual: true });
jest.mock("next/cache", () => ({ unstable_cache: (fn: unknown) => fn }));

const range = jest.fn();
jest.mock("@/utils/supabase/admin", () => {
  const query = { select: () => query, eq: () => query, range: () => range() };
  return { createAdminClient: () => ({ from: () => query }) };
});

import { getHomeGallery } from "../home-gallery";

describe("getHomeGallery", () => {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  beforeEach(() => void (process.env.SUPABASE_SERVICE_ROLE_KEY = "test"));
  afterAll(() => {
    if (key === undefined) delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    else process.env.SUPABASE_SERVICE_ROLE_KEY = key;
  });

  it("shows only winners that are still public", async () => {
    range.mockResolvedValue({ data: [{ id: HOME_WINNERS[0].id }], error: null });
    expect(await getHomeGallery()).toEqual({ winners: [HOME_WINNERS[0]], total: 1 });
  });

  it("shows no team when the database can't say who is public", async () => {
    jest.spyOn(console, "error").mockImplementation(() => {});
    range.mockResolvedValue({ data: null, error: { message: "down" } });
    expect(await getHomeGallery()).toEqual({ winners: [], total: null });
  });

  it("shows the fixed list where there is no database key, as on a preview", async () => {
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    expect(await getHomeGallery()).toEqual({ winners: HOME_WINNERS, total: null });
  });
});
