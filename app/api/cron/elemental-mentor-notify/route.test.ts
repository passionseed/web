/** @jest-environment node */
import { NextRequest } from "next/server";

import { sendMentorNotifications } from "@/lib/hackathon/elemental/mentor-notify";

import { GET } from "./route";

jest.mock("@/lib/hackathon/elemental/mentor-notify", () => ({
  sendMentorNotifications: jest.fn(async () => ({ claimed: 0, sent: 0, failed: 0 })),
}));

jest.mock("@/lib/supabase/elemental-mentor-door", () => ({ expireUnansweredTalks: jest.fn(async () => 2) }));

const run = (auth?: string) =>
  GET(new NextRequest("https://www.passionseed.org/api/cron/elemental-mentor-notify", { headers: auth ? { authorization: auth } : {} }));

describe("GET /api/cron/elemental-mentor-notify", () => {
  const saved = process.env.CRON_SECRET;
  beforeEach(() => {
    process.env.CRON_SECRET = "test-cron-secret";
    jest.clearAllMocks();
  });
  afterAll(() => {
    process.env.CRON_SECRET = saved;
  });

  it("refuses without the cron secret", async () => {
    expect((await run()).status).toBe(401);
    expect((await run("Bearer wrong")).status).toBe(401);
    expect(sendMentorNotifications).not.toHaveBeenCalled();
  });

  it("sends due invites, then due reminders", async () => {
    const res = await run("Bearer test-cron-secret");
    expect(res.status).toBe(200);
    expect((sendMentorNotifications as jest.Mock).mock.calls.map((c) => c[0])).toEqual(["mentor_invite", "mentor_remind"]);
    // Unanswered talks are cancelled first, so none of them gets a reminder.
    expect((await res.json()).expired).toBe(2);
  });
});
