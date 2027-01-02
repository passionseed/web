/** @jest-environment node */
import { NextRequest, NextResponse } from "next/server";

import { CLICK_ROUTES, TYPED } from "@/lib/consent/clickRoutes.fixtures";

/** Everything sent to the database by the route under test. */
const mockSaved: unknown[] = [];

/** One row that fits whatever a route looks up, so it gets as far as saving. */
const mockRow = (filters: Record<string, unknown>) => ({
  id: filters.id ?? "11111111-1111-4111-8111-111111111111",
  user_id: "user-1",
  map_id: "11111111-1111-4111-8111-111111111111",
  seed_id: "11111111-1111-4111-8111-111111111111",
  path_id: "11111111-1111-4111-8111-111111111111",
  enrollment_id: "11111111-1111-4111-8111-111111111111",
  assessment_type: filters.id,
  metadata: { items: ["ล้างมือ"] },
  enrollment: { user_id: "user-1" },
  day: { path_id: "11111111-1111-4111-8111-111111111111" },
  seed_type: "pathlab",
  correct_option: "A",
  visited_node_ids: [],
  choice_history: [],
  trial_id: "11111111-1111-4111-8111-111111111111",
  pay_token: "pay",
  trial_status: "trialing",
  payment_deadline: "2027-01-09T00:00:00Z",
  current_day: 1,
  enrollment_status: "active",
});

const mockDb = () => {
  const query = (table: string) => {
    const filters: Record<string, unknown> = {};
    const rows = () => (table === "path_quiz_questions" ? [{ id: "q1", correct_option: "A", options: [{ option: "A", text: "ก" }] }] : [mockRow(filters)]);
    const q: Record<string, unknown> = {
      eq: (key: string, value: unknown) => ((filters[key] = value), q),
      single: async () => ({ data: rows()[0], error: null }),
      maybeSingle: async () => ({ data: rows()[0], error: null }),
      then: (done: (value: unknown) => unknown) => Promise.resolve({ data: rows(), error: null, count: 1 }).then(done),
    };
    for (const step of ["select", "in", "is", "or", "neq", "order", "limit", "delete"]) q[step] = () => q;
    for (const write of ["insert", "update", "upsert"]) q[write] = (values: unknown) => (mockSaved.push(values), q);
    return q;
  };
  return {
    auth: { getUser: async () => ({ data: { user: { id: "user-1", is_anonymous: false, app_metadata: { provider: "google", providers: ["google"] } } }, error: null }) },
    from: query,
    rpc: (name: string, args: unknown) => (mockSaved.push(args), query(name)),
  };
};

jest.mock("@/utils/supabase/server", () => ({ createClient: async () => mockDb(), createServiceRoleClient: () => mockDb() }));
jest.mock("@/utils/supabase/admin", () => ({ createAdminClient: () => mockDb() }));
jest.mock("@/lib/consent/requireFeatureConsent", () => ({
  requireFeatureConsent: async () => ({
    ok: false,
    refusal: { code: "consent_required" },
    response: NextResponse.json({ code: "consent_required" }, { status: 403 }),
  }),
}));

beforeEach(() => {
  mockSaved.length = 0;
  for (const level of ["log", "warn", "error"] as const) jest.spyOn(console, level).mockImplementation(() => undefined);
});

async function send(route: string, body: Record<string, unknown>): Promise<Response> {
  const { method = "POST", params = {} } = CLICK_ROUTES[route];
  const handlers = await import(`@/app/api/${route}/route`);
  const request = new NextRequest(`http://localhost/api/${route}`, { method, body: JSON.stringify(body) });
  return handlers[method](request, { params: Promise.resolve(params) });
}

describe.each(Object.keys(CLICK_ROUTES))("%s, for someone who hasn't answered yet", (route) => {
  it("saves a click without asking", async () => {
    const response = await send(route, CLICK_ROUTES[route].click);
    expect(response.status).toBeLessThan(300);
    expect(mockSaved.length).toBeGreaterThan(0);
  });

  it.each(CLICK_ROUTES[route].smuggled.map((body, index) => [index, body] as const))("never saves typed words (%i)", async (_index, body) => {
    await send(route, body);
    expect(JSON.stringify(mockSaved)).not.toContain(TYPED);
  });
});
