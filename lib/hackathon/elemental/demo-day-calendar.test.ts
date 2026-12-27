/** @jest-environment node */
import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";

import { DEMO_DAY_LOCATION, demoDayGoogleCalendarUrl, demoDayIcs, demoDayTimes } from "./demo-day-calendar";

describe("Demo Day calendar", () => {
  it("runs 13:00 to 17:00 Bangkok time on the Demo Day date", () => {
    const { start, end } = demoDayTimes();
    expect(new Date(start).toISOString()).toBe("2026-12-12T06:00:00.000Z");
    expect(new Date(end).toISOString()).toBe("2026-12-12T10:00:00.000Z");
  });

  it("gives Google Calendar the times in UTC, the room and the map", () => {
    const url = new URL(demoDayGoogleCalendarUrl());
    expect(url.hostname).toBe("calendar.google.com");
    expect(url.searchParams.get("dates")).toBe("20261212T060000Z/20261212T100000Z");
    expect(url.searchParams.get("location")).toBe(DEMO_DAY_LOCATION);
    expect(url.searchParams.get("location")).toContain(ELEMENTAL.demoDay.room);
    expect(url.searchParams.get("details")).toContain(ELEMENTAL.demoDay.mapsUrl);
  });

  it("writes a valid .ics with a fixed UID and reminders a day and two hours before", () => {
    const ics = demoDayIcs(new Date("2026-12-09T00:00:00Z"));
    expect(ics.startsWith("BEGIN:VCALENDAR\r\n")).toBe(true);
    expect(ics.endsWith("END:VCALENDAR\r\n")).toBe(true);
    expect(ics).toContain("DTSTART:20261212T060000Z\r\n");
    expect(ics).toContain("DTEND:20261212T100000Z\r\n");
    expect(ics).toContain(`UID:elemental-demo-day-${ELEMENTAL.slug}@passionseed.org`);
    expect(ics).toContain("TRIGGER:-P1D");
    expect(ics).toContain("TRIGGER:-PT2H");
    for (const line of ics.split("\r\n")) expect(Buffer.byteLength(line, "utf8")).toBeLessThanOrEqual(75);
  });
});
