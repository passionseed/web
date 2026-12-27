import { OPENING_MINUTES, openingGoogleCalendarUrl, openingIcs } from "../opening-calendar";
import { openingAt } from "../lobby";

describe("the opening as a calendar entry", () => {
  const stamp = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const start = openingAt();
  const end = new Date(start.getTime() + OPENING_MINUTES * 60_000);

  it("gives Google Calendar the opening's UTC start and end", () => {
    const url = new URL(openingGoogleCalendarUrl());
    expect(url.hostname).toBe("calendar.google.com");
    expect(url.searchParams.get("dates")).toBe(`${stamp(start)}/${stamp(end)}`);
    expect(url.searchParams.get("ctz")).toBe("Asia/Bangkok");
  });

  it("writes a valid .ics event with the same times and no Discord invite", () => {
    const ics = openingIcs(new Date("2026-12-02T00:00:00Z"));
    expect(ics).toContain(`DTSTART:${stamp(start)}`);
    expect(ics).toContain(`DTEND:${stamp(end)}`);
    expect(ics.startsWith("BEGIN:VCALENDAR\r\n")).toBe(true);
    expect(ics).not.toMatch(/discord\.(gg|com)/);
  });
});
