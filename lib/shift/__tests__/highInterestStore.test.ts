import type { SupabaseClient } from "@supabase/supabase-js";

import { listShiftHighInterest, saveShiftHighInterest } from "../highInterestStore";

const interest = {
  id: "0b6c3a4e-1d2f-4a5b-9c8d-7e6f5a4b3c2d",
  fullName: "ทดสอบ ระบบ",
  teamName: "ทีมทดสอบ",
  phone: "0812345678",
  lineId: "test.line",
  reason: "อยากทำโปรเจกต์ต่อ",
};

function insertClient(error: { code?: string; details?: string } | null) {
  const insert = jest.fn().mockResolvedValue({ error });
  const from = jest.fn().mockReturnValue({ insert });
  return { client: { from } as unknown as SupabaseClient, from, insert };
}

describe("saveShiftHighInterest", () => {
  it("inserts the five answers under the form's id", async () => {
    const { client, from, insert } = insertClient(null);
    await saveShiftHighInterest(client, interest);
    expect(from).toHaveBeenCalledWith("shift_high_interest");
    expect(insert).toHaveBeenCalledWith({
      id: interest.id,
      full_name: "ทดสอบ ระบบ",
      team_name: "ทีมทดสอบ",
      phone: "0812345678",
      line_id: "test.line",
      reason: "อยากทำโปรเจกต์ต่อ",
    });
  });

  it("lets the database pick the id when the form sent none", async () => {
    const { client, insert } = insertClient(null);
    await saveShiftHighInterest(client, { ...interest, id: undefined });
    expect(insert.mock.calls[0][0]).not.toHaveProperty("id");
  });

  it("treats the same submission arriving twice as saved", async () => {
    const { client } = insertClient({ code: "23505" });
    await expect(saveShiftHighInterest(client, interest)).resolves.toBeUndefined();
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

describe("listShiftHighInterest", () => {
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
