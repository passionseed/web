/** @jest-environment node */
import { NextRequest } from "next/server";

import { sendMentorNotifications } from "@/lib/hackathon/elemental/mentor-notify";
import { MentorBookError, bookMentorTalk, saveBookingTopic } from "@/lib/supabase/elemental-mentor-door";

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
jest.mock("@/lib/hackathon/elemental/mentor-notify", () => ({ sendMentorNotifications: jest.fn(async () => ({})) }));
jest.mock("@/lib/supabase/elemental-mentor-door", () => {
  class MentorBookError extends Error {
    constructor(public readonly code: string) {
      super(code);
    }
  }
  return { MentorBookError, bookMentorTalk: jest.fn(), saveBookingTopic: jest.fn(async () => true) };
});

const MENTOR = "00000000-0000-4000-8000-0000000000a1";
const SLOT = "2026-12-07T07:00:00.000Z";

function book(slot: unknown = `${MENTOR}|${SLOT}`, topic: unknown = "  ปัญหาที่เลือกแคบพอไหม  ") {
  return POST(
    new NextRequest("https://www.passionseed.org/api/hackathon/elemental/mentors/book", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ slot, topic, team_id: "someone-elses-team" }),
    })
  );
}

describe("POST /api/hackathon/elemental/mentors/book", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    afterTasks.length = 0;
    signedIn = USER;
  });

  it("books for the signed-in account's team (never a team from the request), then tells the mentor after answering", async () => {
    (bookMentorTalk as jest.Mock).mockResolvedValue({ bookingId: "b1", mentorId: MENTOR, mentorName: "A", slot: SLOT, already: false });
    const res = await book();
    expect(res.status).toBe(200);
    expect(bookMentorTalk).toHaveBeenCalledWith(USER.id, MENTOR, SLOT);
    expect(saveBookingTopic).toHaveBeenCalledWith("b1", "ปัญหาที่เลือกแคบพอไหม");
    expect(sendMentorNotifications).not.toHaveBeenCalled();
    await Promise.all(afterTasks.map((t) => t()));
    expect(sendMentorNotifications).toHaveBeenCalledWith("mentor_invite", { bookingId: "b1", limit: 1 });
  });

  it("a repeat books nothing new and sends nothing", async () => {
    (bookMentorTalk as jest.Mock).mockResolvedValue({ bookingId: "b1", mentorId: MENTOR, mentorName: "A", slot: SLOT, already: true });
    expect((await book()).status).toBe(200);
    expect(afterTasks).toHaveLength(0);
    expect(saveBookingTopic).not.toHaveBeenCalled();
  });

  it("no topic: 400 with its Thai line, nothing booked", async () => {
    for (const topic of [null, "", "   \n ", 42]) {
      const res = await book(undefined, topic);
      expect(res.status).toBe(400);
      expect((await res.json()).code).toBe("topic_missing");
    }
    expect(bookMentorTalk).not.toHaveBeenCalled();
  });

  it("signed out: 401, nothing booked", async () => {
    signedIn = null;
    expect((await book()).status).toBe(401);
    expect(bookMentorTalk).not.toHaveBeenCalled();
  });

  it("a bad slot is refused before the database", async () => {
    expect((await book("nope")).status).toBe(400);
    expect(bookMentorTalk).not.toHaveBeenCalled();
  });

  it("a taken time is a 409 with its Thai line", async () => {
    (bookMentorTalk as jest.Mock).mockRejectedValue(new MentorBookError("slot_taken"));
    const res = await book();
    expect(res.status).toBe(409);
    expect((await res.json()).code).toBe("slot_taken");
  });

  it("anything else is a plain 500", async () => {
    (bookMentorTalk as jest.Mock).mockRejectedValue(new MentorBookError("failed"));
    const log = jest.spyOn(console, "error").mockImplementation(() => undefined);
    expect((await book()).status).toBe(500);
    log.mockRestore();
  });
});
