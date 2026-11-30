import { FUNNEL_PAGE_SIZE, listElementalFunnelRows } from "../elemental-funnel";

const mockRange = jest.fn();
const chain: Record<string, unknown> = {};
for (const m of ["from", "select", "eq", "in", "gte", "order"]) chain[m] = jest.fn(() => chain);
chain.range = mockRange;

jest.mock("@/utils/supabase/admin", () => ({ createAdminClient: () => chain }));

const page = (n: number) => Array.from({ length: n }, (_, i) => ({ event_data: { sid: String(i) }, created_at: "2026-11-30T00:00:00Z" }));

describe("listElementalFunnelRows", () => {
  beforeEach(() => mockRange.mockReset());

  it("keeps asking until a short page, so it reads past Supabase's 1000-row cap", async () => {
    mockRange
      .mockResolvedValueOnce({ data: page(FUNNEL_PAGE_SIZE), error: null })
      .mockResolvedValueOnce({ data: page(FUNNEL_PAGE_SIZE), error: null })
      .mockResolvedValueOnce({ data: page(37), error: null });
    const rows = await listElementalFunnelRows("2026-11-01T00:00:00Z");
    expect(rows).toHaveLength(2 * FUNNEL_PAGE_SIZE + 37);
    expect(mockRange.mock.calls.map((c) => c[0])).toEqual([0, 1000, 2000]);
  });

  it("stops at the limit", async () => {
    mockRange.mockResolvedValue({ data: page(FUNNEL_PAGE_SIZE), error: null });
    const rows = await listElementalFunnelRows("2026-11-01T00:00:00Z", 1500);
    expect(rows).toHaveLength(1500);
  });

  it("throws when a page fails", async () => {
    mockRange.mockResolvedValueOnce({ data: null, error: new Error("boom") });
    await expect(listElementalFunnelRows("2026-11-01T00:00:00Z")).rejects.toThrow("boom");
  });
});
