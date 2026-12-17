/** @jest-environment node */
import { NextRequest } from "next/server";

import { sendMentorTeamCancelledNotification } from "@/lib/hackathon/line";
import { cancelTeamTalk, mentorLineId } from "@/lib/supabase/elemental-mentor-door";

import { POST } from "./route";

const USER = { id: "00000000-0000-4000-8000-0000000000e1" };
let signedIn: { id: string } | null = USER;
const afterTasks: (() => Promise<void>)[] = [];

jest.mock("next/server", () => {
  const actual = jest.requireActual("next/server");
  return { ...actual, after: (fn: () => Promise<void>) => afterTasks.push(fn) };
});
jest.mock("@/lib/security/request-origin", () => ({ isTrustedAdminRequest: () => true }));
jest.mock("@/lib/expert-interview/rate-limiter", () => ({ checkRateLimit: async () => ({ allowed: true }) }));
jest.mock("@/utils/supabase/server", () => ({
  createClient: async () => ({ auth: { getUser: async () => ({ data: { user: signedIn } }) } }),
}));
jest.mock("@/lib/hackathon/line", () => ({ sendMentorTeamCancelledNotification: jest.fn(async () => undefined) }));
jest.mock("@/lib/supabase/elemental-mentor-door", () => ({ cancelTeamTalk: jest.fn(), mentorLineId: jest.fn() }));

const BOOKING = "00000000-0000-4000-8000-0000000000b1";
const MENTOR = "00000000-0000-4000-8000-0000000000a1";
const SLOT = "2026-12-07T07:00:00.000Z";

function cancel(bookingId: unknown = BOOKING) {
  return POST(
    new NextRequest("https://www.passionseed.org/api/hackathon/elemental/mentors/cancel", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ bookingId, team_id: "someone-elses-team" }),
    })
  );
}

describe("POST /api/hackathon/elemental/mentors/cancel", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    afterTasks.length = 0;
    signedIn = USER;
  });

  it("cancels for the signed-in account's team, then tells the mentor on LINE after answering", async () => {
    (cancelTeamTalk as jest.Mock).mockResolvedValue({ status: "cancelled", mentorId: MENTOR, mentorName: "A", slot: SLOT, wasConfirmed: true, teamLabel: "ทีม 28" });
    (mentorLineId as jest.Mock).mockResolvedValue("U123");
    const res = await cancel();
    expect(res.status).toBe(200);
    expect((cancelTeamTalk as jest.Mock).mock.calls[0].slice(0, 2)).toEqual([USER.id, BOOKING]);
    expect(sendMentorTeamCancelledNotification).not.toHaveBeenCalled();
    await Promise.all(afterTasks.map((t) => t()));
    expect(sendMentorTeamCancelledNotification).toHaveBeenCalledWith("U123", "ทีม 28", expect.any(String));
  });

  it("stays quiet for a mentor without LINE", async () => {
    (cancelTeamTalk as jest.Mock).mockResolvedValue({ status: "cancelled", mentorId: MENTOR, mentorName: "A", slot: SLOT, wasConfirmed: false, teamLabel: "ทีม 28" });
    (mentorLineId as jest.Mock).mockResolvedValue(null);
    expect((await cancel()).status).toBe(200);
    await Promise.all(afterTasks.map((t) => t()));
    expect(sendMentorTeamCancelledNotification).not.toHaveBeenCalled();
  });

  it("refuses a signed-out visitor and a malformed id without touching a booking", async () => {
    signedIn = null;
    expect((await cancel()).status).toBe(401);
    signedIn = USER;
    expect((await cancel("not-an-id")).status).toBe(400);
    expect(cancelTeamTalk).not.toHaveBeenCalled();
  });

  it.each([
    ["not_found", 404],
    ["started", 409],
    ["failed", 500],
  ])("answers %s with %i and sends nothing", async (status, code) => {
    (cancelTeamTalk as jest.Mock).mockResolvedValue({ status });
    expect((await cancel()).status).toBe(code);
    expect(afterTasks).toHaveLength(0);
  });
});
