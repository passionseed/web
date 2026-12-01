/**
 * @jest-environment node
 */
jest.mock("server-only", () => ({}));
jest.mock("@/utils/supabase/admin", () => ({ createAdminClient: jest.fn() }));

import { createAdminClient } from "@/utils/supabase/admin";

import {
  findParentTarget,
  listBeforeStartForAdmin,
  recordParentDecision,
  setParentLink,
  setParentResearchChoice,
  withdrawParentConsent,
} from "../hackathon-research";

type Call = [method: string, ...args: unknown[]];
type Query = { table: string; calls: Call[] };

/**
 * A stand-in for the service-role client that records every builder call, so
 * the tests can check which filters each query carries. Every query resolves
 * to the next queued response for its table, or an empty success.
 */
function fakeDb(responses: Record<string, { data?: unknown; error?: unknown; count?: number }[]> = {}) {
  const queries: Query[] = [];
  const from = (table: string) => {
    const query: Query = { table, calls: [] };
    queries.push(query);
    const result = () => {
      const next = responses[table]?.shift() ?? {};
      return { data: next.data ?? null, error: next.error ?? null, count: next.count ?? null };
    };
    const builder: Record<string, unknown> = {};
    for (const method of ["select", "update", "upsert", "eq", "is", "not", "gt", "gte"]) {
      builder[method] = (...args: unknown[]) => {
        query.calls.push([method, ...args]);
        return builder;
      };
    }
    builder.maybeSingle = () => Promise.resolve(result());
    builder.then = (ok: (v: unknown) => unknown, fail?: (e: unknown) => unknown) => Promise.resolve(result()).then(ok, fail);
    return builder;
  };
  (createAdminClient as jest.Mock).mockReturnValue({ from });
  return queries;
}

const TOKEN = "a".repeat(43);
const NOW = new Date("2026-12-02T03:00:00Z");

beforeEach(() => {
  jest.useFakeTimers().setSystemTime(NOW);
});
afterEach(() => {
  jest.useRealTimers();
});

function filters(q: Query, method: string): unknown[][] {
  return q.calls.filter((c) => c[0] === method).map((c) => c.slice(1));
}

describe("parent link expiry", () => {
  it("issues a link that works for 14 days", async () => {
    const queries = fakeDb({ hackathon_event_registration_members: [{ data: [{ id: "m1" }] }] });
    const link = await setParentLink("m1", "parent@example.com");
    expect(link?.token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(link?.expiresAt).toBe("2026-12-16T03:00:00.000Z");
    const patch = filters(queries[0], "update")[0][0] as Record<string, unknown>;
    expect(patch.parent_token_expires_at).toBe("2026-12-16T03:00:00.000Z");
    // Only the hash is stored, never the raw token.
    expect(Object.values(patch)).not.toContain(link?.token);
  });

  it("finds a parent only through a link that has not expired", async () => {
    const queries = fakeDb();
    expect(await findParentTarget(TOKEN)).toBeNull();
    expect(filters(queries[0], "gt")).toEqual([["parent_token_expires_at", NOW.toISOString()]]);
  });

  it("every parent write needs a live link", async () => {
    const queries = fakeDb();
    const signature = { parentName: "ผู้ปกครอง ทดสอบ", relationship: "แม่", ip: null, userAgent: null };
    await recordParentDecision(TOKEN, { agree: true, researchOptIn: false }, signature);
    await withdrawParentConsent(TOKEN);
    await setParentResearchChoice(TOKEN, true);
    expect(queries).toHaveLength(3);
    for (const q of queries) expect(filters(q, "gt")).toEqual([["parent_token_expires_at", NOW.toISOString()]]);
  });

  it("never queries with an implausible token", async () => {
    const queries = fakeDb();
    expect(await findParentTarget("short")).toBeNull();
    expect(await withdrawParentConsent("short")).toBe(false);
    expect(await setParentResearchChoice("x".repeat(101), true)).toBe(false);
    expect(queries).toHaveLength(0);
  });
});

describe("listBeforeStartForAdmin", () => {
  const member = {
    position: 1,
    nickname: "มิว",
    full_name: "มิว ทดสอบ",
    age: 16,
    parent_email: "parent@example.com",
    parent_email_sent_at: "2026-12-01T03:00:00Z",
    parent_token_expires_at: "2026-12-15T03:00:00Z",
    parent_consented_at: null,
    parent_declined_at: null,
    parent_withdrawn_at: null,
    start_answered_at: "2026-12-01T02:00:00Z",
  };

  it("reads no answers or research choices and returns no parent email", async () => {
    const queries = fakeDb({
      hackathon_event_registrations: [
        {
          data: [
            {
              id: "r1",
              team_id: "t1",
              team_name: "ทีมดินดี",
              paid_at: "2026-11-30T03:00:00Z",
              linked_at: "2026-11-30T04:00:00Z",
              hackathon_event_registration_members: [member],
            },
          ],
        },
      ],
      hackathon_event_handins: [{ count: 2 }],
    });
    const { regs, handIns } = await listBeforeStartForAdmin("elemental-2026");

    const select = String(filters(queries[0], "select")[0][0]);
    expect(select).not.toMatch(/research|answers/);
    expect(queries.map((q) => q.table)).not.toContain("hackathon_research_responses");
    expect(filters(queries[0], "eq")).toEqual([
      ["event_slug", "elemental-2026"],
      ["status", "paid"],
    ]);

    expect(handIns).toBe(2);
    expect(regs[0].members[0]).toEqual({
      name: "มิว",
      parent: "waiting",
      parentLinkLive: true,
      parentEmailedAt: "2026-12-01T03:00:00Z",
      parentDecidedAt: null,
      answered: true,
    });
    expect(JSON.stringify(regs)).not.toContain("parent@example.com");
  });
});
