/** @jest-environment node */
import { QA_EVENT_TITLE, googleCalendarUrl, qaIcs } from "../owner-qa-calendar";

const EVENT = {
  org: "breathe-bkk",
  startsAt: "2026-12-06T14:30:00+07:00",
  minutes: 60 as const,
  savedAt: "2026-12-02T03:00:00.000Z",
  ownerUrl: "https://www.passionseed.org/hackathon/elemental/owner",
};

describe("googleCalendarUrl", () => {
  it("is a Google Calendar template with the times in UTC and the owner page as the place", () => {
    const url = new URL(googleCalendarUrl(EVENT));
    expect(url.origin + url.pathname).toBe("https://calendar.google.com/calendar/render");
    expect(url.searchParams.get("action")).toBe("TEMPLATE");
    expect(url.searchParams.get("text")).toBe(QA_EVENT_TITLE);
    expect(url.searchParams.get("dates")).toBe("20261206T073000Z/20261206T083000Z");
    expect(url.searchParams.get("location")).toBe(EVENT.ownerUrl);
    expect(url.searchParams.get("details")).toContain(EVENT.ownerUrl);
    expect(url.searchParams.get("ctz")).toBe("Asia/Bangkok");
  });

  it("ends 30 minutes later for a 30-minute session", () => {
    expect(new URL(googleCalendarUrl({ ...EVENT, minutes: 30 })).searchParams.get("dates")).toBe("20261206T073000Z/20261206T080000Z");
  });
});

describe("qaIcs", () => {
  const ics = qaIcs(EVENT, new Date("2026-12-02T04:00:00Z"));
  const lines = ics.split("\r\n");

  it("is one VEVENT with UTC times, a stable UID and the owner page", () => {
    expect(ics.startsWith("BEGIN:VCALENDAR\r\n")).toBe(true);
    expect(ics.endsWith("END:VCALENDAR\r\n")).toBe(true);
    expect(lines).toContain("DTSTART:20261206T073000Z");
    expect(lines).toContain("DTEND:20261206T083000Z");
    expect(lines).toContain("DTSTAMP:20261202T040000Z");
    expect(lines).toContain("UID:elemental-qa-breathe-bkk@passionseed.org");
    expect(lines).toContain(`URL:${EVENT.ownerUrl}`);
    expect(ics).not.toContain("meet.google.com");
  });

  it("escapes text and folds long lines at 75 octets without splitting a Thai character", () => {
    const unfolded = ics.replace(/\r\n /g, "");
    expect(unfolded).toContain("DESCRIPTION:Q&A ออนไลน์ น้อง ๆ หลายทีมเข้ามาฟังและถามพร้อมกัน มีทีมงานอยู่ด้วยทุกครั้ง\\nลิงก์ Google Meet");
    for (const line of lines) expect(Buffer.byteLength(line, "utf8")).toBeLessThanOrEqual(75);
    expect(ics).not.toContain("�");
  });

  it("gives a later save a higher SEQUENCE, so a moved session updates the same event", () => {
    const seq = (savedAt: string) => Number(/SEQUENCE:(\d+)/.exec(qaIcs({ ...EVENT, savedAt }))![1]);
    expect(seq("2026-12-03T00:00:00Z")).toBeGreaterThan(seq("2026-12-02T00:00:00Z"));
  });
});
