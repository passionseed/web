/** @jest-environment node */
import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";

const mockSend = jest.fn(async (..._a: unknown[]) => ({ data: { id: "x" }, error: null as null | { message: string } }));
jest.mock("resend", () => ({ Resend: jest.fn(() => ({ emails: { send: (...a: unknown[]) => mockSend(...a) } })) }));
jest.mock("@/lib/expert-interview/rate-limiter", () => ({ checkRateLimit: jest.fn() }));

import { guestEmailContent, inboxKey, sendGuestEmail } from "./demo-day-guest-email";

const OLD_ENV = process.env;
beforeEach(() => {
  jest.clearAllMocks();
  process.env = { ...OLD_ENV, RESEND_API_KEY: "test-key", EMAIL_PRIMARY: "" };
  delete process.env.VERCEL_ENV;
  jest.spyOn(console, "error").mockImplementation(() => {});
});
afterAll(() => {
  process.env = OLD_ENV;
});

describe("guest emails", () => {
  it.each(["confirm", "reminder"] as const)("%s carries the time, room, map and both calendar links", (kind) => {
    const { subject, html, text } = guestEmailContent(kind);
    expect(subject).toContain("Demo Day");
    for (const body of [html, text]) {
      expect(body).toContain(ELEMENTAL.demoDay.time);
      expect(body).toContain(ELEMENTAL.demoDay.room);
    }
    expect(text).toContain(ELEMENTAL.demoDay.mapsUrl);
    expect(text).toContain("calendar.google.com");
    expect(text).toContain("/api/hackathon/elemental/demo-day/ics");
    expect(html).toContain('href="https://www.google.com/maps/search/');
  });

  it("sends from PassionSeed with replies to events@, and nothing the guest typed", async () => {
    expect(await sendGuestEmail("guest@example.com", "confirm")).toBe("sent");
    const [message, options] = mockSend.mock.calls[0] as [Record<string, unknown>, unknown];
    expect(message.to).toEqual(["guest@example.com"]);
    expect(message.replyTo).toBe("events@passionseed.org");
    expect(String(message.from)).toMatch(/^PassionSeed </);
    expect(options).toBeUndefined();
  });

  it("passes the reminder's idempotency key to Resend", async () => {
    await sendGuestEmail("guest@example.com", "reminder", "k-1");
    expect(mockSend.mock.calls[0][1]).toEqual({ idempotencyKey: "k-1" });
  });

  it("skips without a key and fails without throwing", async () => {
    delete process.env.RESEND_API_KEY;
    expect(await sendGuestEmail("guest@example.com", "confirm")).toBe("skipped");
    process.env.RESEND_API_KEY = "test-key";
    mockSend.mockResolvedValueOnce({ data: null as never, error: { message: "bad" } });
    expect(await sendGuestEmail("guest@example.com", "confirm")).toBe("failed");
    mockSend.mockRejectedValueOnce(new Error("network"));
    expect(await sendGuestEmail("guest@example.com", "confirm")).toBe("failed");
  });
});

describe("inboxKey", () => {
  it("treats +tags, case and Gmail dots as one inbox", () => {
    expect(inboxKey(" A.B+x@Gmail.com ")).toBe("ab@gmail.com");
    expect(inboxKey("ab@googlemail.com")).toBe("ab@gmail.com");
    expect(inboxKey("a.b+news@example.org")).toBe("a.b@example.org");
  });
});
