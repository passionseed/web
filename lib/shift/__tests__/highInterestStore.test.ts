import type { SupabaseClient } from "@supabase/supabase-js";

import {
  attributionColumns,
  getPayByToken,
  PAY_CLOSED,
  listShiftHighInterest,
  saveShiftHighInterest,
  setShiftHighInterestStatus,
  toSignup,
} from "../highInterestStore";

const interest = {
  id: "0b6c3a4e-1d2f-4a5b-9c8d-7e6f5a4b3c2d",
  fullName: "ทดสอบ ระบบ",
  teamName: "ทีมทดสอบ",
  phone: "0812345678",
  lineId: "test.line",
  reason: "อยากทำโปรเจกต์ต่อ",
};

function insertClient(error: { code?: string; details?: string } | null, ...more: ({ code?: string } | null)[]) {
  const insert = jest.fn().mockResolvedValue({ error });
  for (const next of [error, ...more]) insert.mockResolvedValueOnce({ error: next });
  const from = jest.fn().mockReturnValue({ insert });
  return { client: { from } as unknown as SupabaseClient, from, insert };
}

describe("saveShiftHighInterest", () => {
  it("inserts the five answers under the form's id", async () => {
    const { client, from, insert } = insertClient(null);
    const { payToken } = await saveShiftHighInterest(client, interest);
    expect(from).toHaveBeenCalledWith("shift_high_interest");
    expect(insert).toHaveBeenCalledWith({
      id: interest.id,
      full_name: "ทดสอบ ระบบ",
      team_name: "ทีมทดสอบ",
      phone: "0812345678",
      line_id: "test.line",
      reason: "อยากทำโปรเจกต์ต่อ",
      pay_token: payToken,
    });
    expect(payToken).toMatch(/^[A-Za-z0-9_-]{32}$/);
  });

  it("lets the database pick the id when the form sent none", async () => {
    const { client, insert } = insertClient(null);
    await saveShiftHighInterest(client, { ...interest, id: undefined });
    expect(insert.mock.calls[0][0]).not.toHaveProperty("id");
  });

  it("treats the same submission arriving twice as saved, with the first row's pay link", async () => {
    const insert = jest.fn().mockResolvedValue({ error: { code: "23505" } });
    const maybeSingle = jest.fn().mockResolvedValue({ data: { pay_token: "first-token" }, error: null });
    const eq = jest.fn().mockReturnValue({ maybeSingle });
    const select = jest.fn().mockReturnValue({ eq });
    const client = { from: () => ({ insert, select }) } as unknown as SupabaseClient;
    await expect(saveShiftHighInterest(client, interest)).resolves.toEqual({ payToken: "first-token" });
    expect(eq).toHaveBeenCalledWith("id", interest.id);
  });

  it("throws only the error code, never the row", async () => {
    const { client } = insertClient({ code: "23514", details: "Failing row contains (ทดสอบ ระบบ, 0812345678)" });
    const error = await saveShiftHighInterest(client, interest).catch((e: Error) => e);
    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).toContain("23514");
    expect((error as Error).message).not.toContain("0812345678");
    expect((error as Error).message).not.toContain("ทดสอบ");
  });
});

describe("attribution", () => {
  const withAttribution = {
    ...interest,
    form: "quick" as const,
    attribution: {
      first: { source: "ig", ref: "l.instagram.com", at: "2026-12-13T10:00:00.000Z" },
      last: { source: "line", medium: "group", campaign: "rfw", app: "line" as const, landing: "/request-for-winners" },
    },
  };

  it("saves the first and latest touch next to the answers", async () => {
    const { client, insert } = insertClient(null);
    await saveShiftHighInterest(client, withAttribution);
    expect(insert.mock.calls[0][0]).toMatchObject({
      form_name: "quick",
      utm_source: "line",
      utm_medium: "group",
      utm_campaign: "rfw",
      in_app: "line",
      landing_path: "/request-for-winners",
      first_utm_source: "ig",
      first_referrer_host: "l.instagram.com",
      first_seen_at: "2026-12-13T10:00:00.000Z",
    });
  });

  it("saves the answers alone before the journey migration is applied", async () => {
    const { client, insert } = insertClient({ code: "PGRST204" }, null);
    await saveShiftHighInterest(client, withAttribution);
    expect(insert).toHaveBeenCalledTimes(2);
    expect(insert.mock.calls[1][0]).not.toHaveProperty("utm_source");
    expect(insert.mock.calls[1][0]).toHaveProperty("phone", "0812345678");
  });

  it("adds nothing when the form sent no attribution", () => {
    expect(attributionColumns(interest)).toEqual({});
  });

  it("turns a row into a funnel sign-up without contact details", () => {
    const signup = toSignup({
      id: "1",
      full_name: "x",
      team_name: "x",
      phone: "0812345678",
      line_id: "x",
      reason: "x",
      created_at: "2026-12-14T00:00:00Z",
      in_app: "line",
      status: "paid",
      form_name: "quick",
    });
    expect(signup).toEqual({ source: "line (app)", status: "paid", form: "quick" });
  });
});

describe("getPayByToken", () => {
  function lookupClient(data: unknown) {
    const maybeSingle = jest.fn().mockResolvedValue({ data, error: null });
    const eq = jest.fn().mockReturnValue({ maybeSingle });
    const select = jest.fn().mockReturnValue({ eq });
    return { client: { from: () => ({ select }) } as unknown as SupabaseClient, select, eq };
  }

  it("returns the first name and status only, never contact details", async () => {
    const { client, select, eq } = lookupClient({
      id: "a",
      full_name: "ทดสอบ ระบบ",
      status: "new",
      slip_uploaded_at: null,
    });
    await expect(getPayByToken(client, "abcdefghijklmnopqrstuvwxyz012345")).resolves.toEqual({
      id: "a",
      firstName: "ทดสอบ",
      status: "new",
      slipUploadedAt: null,
    });
    expect(select.mock.calls[0][0]).not.toMatch(/phone|line_id/);
    expect(eq).toHaveBeenCalledWith("pay_token", "abcdefghijklmnopqrstuvwxyz012345");
  });

  it("refuses a malformed token without asking the database", async () => {
    const { client, select } = lookupClient(null);
    await expect(getPayByToken(client, "../etc")).resolves.toBeNull();
    expect(select).not.toHaveBeenCalled();
  });

  it("closes the pay page once a row is paid, free or declined", () => {
    expect(PAY_CLOSED).toEqual(["paid", "free", "declined"]);
  });
});

describe("setShiftHighInterestStatus", () => {
  function updateClient(result: { data: unknown; error: unknown }) {
    const select = jest.fn().mockResolvedValue(result);
    const eq = jest.fn().mockReturnValue({ select });
    const update = jest.fn().mockReturnValue({ eq });
    return { client: { from: () => ({ update }) } as unknown as SupabaseClient, update, eq };
  }

  it("stamps paid_at when a row is marked paid", async () => {
    const { client, update, eq } = updateClient({ data: [{ id: "a" }], error: null });
    await expect(setShiftHighInterestStatus(client, "a", "paid")).resolves.toBe(true);
    expect(update.mock.calls[0][0]).toMatchObject({ status: "paid", paid_at: expect.any(String) });
    expect(eq).toHaveBeenCalledWith("id", "a");
  });

  it("clears paid_at for any other status, and reports a missing row", async () => {
    const { client, update } = updateClient({ data: [], error: null });
    await expect(setShiftHighInterestStatus(client, "a", "contacted")).resolves.toBe(false);
    expect(update.mock.calls[0][0]).toMatchObject({ status: "contacted", paid_at: null });
  });
});

describe("listShiftHighInterest", () => {
  it("falls back to the original columns before the journey migration", async () => {
    const rows = [{ id: "1" }];
    const order = jest
      .fn()
      .mockResolvedValueOnce({ data: null, error: { code: "42703" }, count: null })
      .mockResolvedValueOnce({ data: rows, error: null, count: 1 });
    const select = jest.fn().mockReturnValue({ order });
    const client = { from: jest.fn().mockReturnValue({ select }) } as unknown as SupabaseClient;
    await expect(listShiftHighInterest(client)).resolves.toEqual({ rows, total: 1 });
    expect(select.mock.calls[0][0]).toContain("utm_source");
    expect(select.mock.calls[1][0]).not.toContain("utm_source");
  });

  it("reads newest first and returns the total", async () => {
    const rows = [{ id: "2" }, { id: "1" }];
    const order = jest.fn().mockResolvedValue({ data: rows, error: null, count: 2 });
    const select = jest.fn().mockReturnValue({ order });
    const client = { from: jest.fn().mockReturnValue({ select }) } as unknown as SupabaseClient;

    await expect(listShiftHighInterest(client)).resolves.toEqual({ rows, total: 2 });
    expect(select).toHaveBeenCalledWith(expect.stringContaining("full_name"), { count: "exact" });
    expect(order).toHaveBeenCalledWith("created_at", { ascending: false });
  });

  it("throws when the read fails", async () => {
    const order = jest.fn().mockResolvedValue({ data: null, error: new Error("boom"), count: null });
    const client = { from: () => ({ select: () => ({ order }) }) } as unknown as SupabaseClient;
    await expect(listShiftHighInterest(client)).rejects.toThrow("boom");
  });
});
