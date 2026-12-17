import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";

import { fold, icsText, utcStamp } from "./owner-qa-calendar";

/**
 * Demo Day as a calendar entry for guests (Big, 2026-12-09): a Google Calendar
 * template link and an .ics file, both with the room and the map. Pure, for the
 * guest page, the guest emails, the route and the tests.
 */

const D = ELEMENTAL.demoDay;

export const DEMO_DAY_ICS_PATH = "/api/hackathon/elemental/demo-day/ics";
export const DEMO_DAY_EVENT_TITLE = `${ELEMENTAL.edition} Hackathon Demo Day`;
export const DEMO_DAY_LOCATION = `${D.room}, ${D.buildingEn}, ${D.address}`;
const DETAILS = [`ชมผลงานและพูดคุยกับน้อง ๆ ผู้เข้าแข่งขัน ${ELEMENTAL.edition} Hackathon`, `${D.room} ${D.buildingTh}`, `แผนที่: ${D.mapsUrl}`].join("\n");

/** Start and end in ms, from ELEMENTAL.demoDay.date and its "13:00–17:00". */
export function demoDayTimes(): { start: number; end: number } {
  const [from, to] = D.time.split("–");
  return {
    start: new Date(`${D.date}T${from}:00+07:00`).getTime(),
    end: new Date(`${D.date}T${to}:00+07:00`).getTime(),
  };
}

export function demoDayGoogleCalendarUrl(): string {
  const { start, end } = demoDayTimes();
  const q = new URLSearchParams({
    action: "TEMPLATE",
    text: DEMO_DAY_EVENT_TITLE,
    dates: `${utcStamp(start)}/${utcStamp(end)}`,
    details: DETAILS,
    location: DEMO_DAY_LOCATION,
    ctz: "Asia/Bangkok",
  });
  return `https://calendar.google.com/calendar/render?${q.toString()}`;
}

/** The .ics file, with reminders a day and two hours before. The UID is fixed, so importing it again updates the same event. */
export function demoDayIcs(now = new Date()): string {
  const { start, end } = demoDayTimes();
  const alarm = (trigger: string) => ["BEGIN:VALARM", "ACTION:DISPLAY", `TRIGGER:${trigger}`, `DESCRIPTION:${icsText(DEMO_DAY_EVENT_TITLE)}`, "END:VALARM"];
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//PassionSeed//Elemental Demo Day//TH",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:elemental-demo-day-${ELEMENTAL.slug}@passionseed.org`,
    `DTSTAMP:${utcStamp(now.getTime())}`,
    `DTSTART:${utcStamp(start)}`,
    `DTEND:${utcStamp(end)}`,
    `SUMMARY:${icsText(DEMO_DAY_EVENT_TITLE)}`,
    `DESCRIPTION:${icsText(DETAILS)}`,
    `LOCATION:${icsText(DEMO_DAY_LOCATION)}`,
    `URL:${D.mapsUrl}`,
    ...alarm("-P1D"),
    ...alarm("-PT2H"),
    "END:VEVENT",
    "END:VCALENDAR",
  ];
  return `${lines.map(fold).join("\r\n")}\r\n`;
}
