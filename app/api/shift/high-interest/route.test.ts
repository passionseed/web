/** @jest-environment node */
import { POST } from "./route";
import { ROUND_DISCORD_INVITE } from "@/lib/shift/discordInvite";
import { saveShiftHighInterest } from "@/lib/shift/highInterestStore";

jest.mock("@/lib/shift/highInterestStore", () => ({
  ...jest.requireActual("@/lib/shift/highInterestStore"),
  saveShiftHighInterest: jest.fn(),
}));
jest.mock("@/utils/supabase/admin", () => ({ createAdminClient: jest.fn(() => ({})) }));

const valid = {
  id: "0b6c3a4e-1d2f-4a5b-9c8d-7e6f5a4b3c2d",
  fullName: "ทดสอบ ระบบ",
  teamName: "ทีมทดสอบ",
  phone: "081-234-5678",
  lineId: "test.line",
  reason: "อยากทำโปรเจกต์ต่อ",
};

const post = (body: unknown) =>
  POST(
    new Request("http://localhost/api/shift/high-interest", {
      method: "POST",
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
  );

beforeEach(() => {
  jest.clearAllMocks();
  (saveShiftHighInterest as jest.Mock).mockResolvedValue({ payToken: "tok_abcdefghijklmnopqrstuvwxyz" });
});

test("saves a valid sign-up without login and answers with the pay link only", async () => {
  const res = await post(valid);
  expect(res.status).toBe(200);
  expect(await res.json()).toEqual({ ok: true, payUrl: "/request-for-winners/pay/tok_abcdefghijklmnopqrstuvwxyz" });
  expect(saveShiftHighInterest).toHaveBeenCalledWith(
    expect.anything(),
    expect.objectContaining({ id: valid.id, phone: "0812345678", fullName: "ทดสอบ ระบบ" }),
  );
});

test("a winner's free sign-up answers with the Discord invite; a paid one never does", async () => {
  const winner = await (await post({ ...valid, form: "winner" })).json();
  expect(winner.discordUrl).toBe(ROUND_DISCORD_INVITE);
  for (const form of ["quick", "talk", undefined]) {
    expect(await (await post({ ...valid, form })).json()).not.toHaveProperty("discordUrl");
  }
});

test("422 with a message per missing field, nothing saved", async () => {
  const res = await post({ ...valid, phone: "", lineId: "" });
  expect(res.status).toBe(422);
  const body = await res.json();
  expect(Object.keys(body.fields).sort()).toEqual(["lineId", "phone"]);
  expect(saveShiftHighInterest).not.toHaveBeenCalled();
});

test("400 on a body that is not JSON", async () => {
  const res = await post("not json");
  expect(res.status).toBe(400);
  expect(saveShiftHighInterest).not.toHaveBeenCalled();
});

test("a filled honeypot saves nothing", async () => {
  const res = await post({ ...valid, website: "http://spam" });
  expect(saveShiftHighInterest).not.toHaveBeenCalled();
  expect(res.status).toBe(422);
});

test("500 without the answers when the save fails", async () => {
  (saveShiftHighInterest as jest.Mock).mockRejectedValue(new Error("shift_high_interest insert failed (23514)"));
  const spy = jest.spyOn(console, "error").mockImplementation(() => {});
  const res = await post(valid);
  expect(res.status).toBe(500);
  expect(JSON.stringify(await res.json())).not.toContain("0812345678");
  expect(JSON.stringify(spy.mock.calls)).not.toContain("0812345678");
  spy.mockRestore();
});
