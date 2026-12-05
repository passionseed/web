/**
 * @jest-environment node
 */
jest.mock("server-only", () => ({}));
jest.mock("@/utils/supabase/admin", () => ({ createAdminClient: jest.fn() }));

import { createAdminClient } from "@/utils/supabase/admin";

import {
  clearOfflineParentConsent,
  findParentTarget,
  listBeforeStartForAdmin,
  recordOfflineParentConsent,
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
    for (const method of ["select", "update", "upsert", "eq", "is", "not", "or", "gt", "gte", "lt", "in"]) {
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

  it("a parent who withdrew may be sent a new link and answer again; a standing yes may not be replaced (Big, 2026-12-05)", async () => {
    const queries = fakeDb();
    const signature = { parentName: "ผู้ปกครอง ทดสอบ", relationship: null, ip: null, userAgent: null };
    await setParentLink("m1", "parent@example.com");
    await recordParentDecision(TOKEN, { agree: true, researchOptIn: null }, signature);
    const open = [["parent_consented_at.is.null,parent_withdrawn_at.not.is.null"]];
    expect(filters(queries[0], "or")).toEqual(open);
    expect(filters(queries[1], "or")).toEqual(open);
    expect(filters(queries[0], "is")).toEqual([]);
    // The new answer replaces the withdrawal.
    const patch = filters(queries[1], "update")[0][0] as Record<string, unknown>;
    expect(patch).toMatchObject({ parent_withdrawn_at: null, parent_consented_at: NOW.toISOString() });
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
    id: "m1",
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
    parent_offline_consent_at: null,
    parent_offline_consent_via: null,
    parent_offline_consent_note: null,
    parent_offline_consent_by: null,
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
      id: "m1",
      name: "มิว",
      parent: "waiting",
      parentLinkLive: true,
      parentEmailedAt: "2026-12-01T03:00:00Z",
      parentDecidedAt: null,
      answered: true,
      offline: null,
    });
    expect(JSON.stringify(regs)).not.toContain("parent@example.com");
    // No staff sign-offs, so no staff name lookup.
    expect(queries.map((q) => q.table)).not.toContain("profiles");
  });

  it("shows a LINE or paper sign-off with the staff member's name", async () => {
    const staff = "00000000-0000-4000-8000-0000000000aa";
    const queries = fakeDb({
      hackathon_event_registrations: [
        {
          data: [
            {
              id: "r1",
              team_id: null,
              team_name: null,
              paid_at: "2026-11-30T03:00:00Z",
              linked_at: "2026-11-30T04:00:00Z",
              hackathon_event_registration_members: [
                {
                  ...member,
                  parent_offline_consent_at: "2026-12-02T01:00:00Z",
                  parent_offline_consent_via: "paper",
                  parent_offline_consent_note: "ใบยินยอมที่โรงเรียน",
                  parent_offline_consent_by: staff,
                },
              ],
            },
          ],
        },
      ],
      profiles: [{ data: [{ id: staff, full_name: " ", username: "big" }] }],
    });
    const { regs } = await listBeforeStartForAdmin("elemental-2026");
    expect(regs[0].members[0]).toMatchObject({
      parent: "agreed_offline",
      offline: { at: "2026-12-02T01:00:00Z", via: "paper", note: "ใบยินยอมที่โรงเรียน", by: "big" },
    });
    const profiles = queries.find((q) => q.table === "profiles")!;
    expect(filters(profiles, "in")).toEqual([["id", [staff]]]);
  });
});

describe("staff sign-off from LINE or paper", () => {
  const input = { memberId: "m1", via: "line" as const, note: "แม่ยืนยันในไลน์", staffUserId: "staff-1" };

  it("records how, the note and the staff account, and nothing about research", async () => {
    const queries = fakeDb({ hackathon_event_registration_members: [{ data: [{ id: "m1" }] }] });
    expect(await recordOfflineParentConsent(input)).toBe(true);
    const patch = filters(queries[0], "update")[0][0] as Record<string, unknown>;
    expect(patch).toEqual({
      parent_offline_consent_at: NOW.toISOString(),
      parent_offline_consent_via: "line",
      parent_offline_consent_note: "แม่ยืนยันในไลน์",
      parent_offline_consent_by: "staff-1",
    });
    expect(Object.keys(patch).join(" ")).not.toMatch(/research|consented_at|declined|withdrawn/);
  });

  it("only for an under-20 member whose parent hasn't answered on the link (compare-and-set)", async () => {
    const queries = fakeDb();
    expect(await recordOfflineParentConsent(input)).toBe(false);
    const q = queries[0];
    expect(filters(q, "eq")).toEqual([["id", "m1"]]);
    expect(filters(q, "lt")).toEqual([["age", 20]]);
    expect(filters(q, "is")).toEqual([
      ["parent_consented_at", null],
      ["parent_declined_at", null],
      ["parent_withdrawn_at", null],
      ["parent_offline_consent_at", null],
    ]);
    expect(filters(q, "select")).toEqual([["id"]]);
  });

  it("undo clears only a recorded sign-off", async () => {
    const queries = fakeDb({ hackathon_event_registration_members: [{ data: [{ id: "m1" }] }, { data: [] }] });
    expect(await clearOfflineParentConsent("m1")).toBe(true);
    expect(await clearOfflineParentConsent("m1")).toBe(false);
    const patch = filters(queries[0], "update")[0][0] as Record<string, unknown>;
    expect(Object.values(patch)).toEqual([null, null, null, null]);
    expect(Object.keys(patch).every((k) => k.startsWith("parent_offline_consent_"))).toBe(true);
    expect(filters(queries[0], "not")).toEqual([["parent_offline_consent_at", "is", null]]);
  });

  it("throws on a database error", async () => {
    fakeDb({ hackathon_event_registration_members: [{ error: { message: "boom" } }] });
    await expect(recordOfflineParentConsent(input)).rejects.toThrow("offline parent consent failed: boom");
  });
});
