import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";

import { openingAt } from "./lobby";
import { fold, icsText, utcStamp } from "./owner-qa-calendar";

/**
 * The opening on Discord as a calendar entry (Big, 2026-12-02): a Google
 * Calendar template link and an .ics file for every other calendar. The
 * Discord invite isn't in it (it lives in env, shown only on a paid
 * student's own page), so the event points to the home, which has it.
 * Pure, for the route, the home and the tests.
 */

/** How long the entry blocks out. The run sheet hasn't fixed an end time; change this when it does. */
export const OPENING_MINUTES = 60;

export const OPENING_ICS_PATH = "/api/hackathon/elemental/opening/ics";
const HOME_URL = "https://www.passionseed.org/hackathon/elemental/home";

export const OPENING_EVENT_TITLE = `เปิดงาน ${ELEMENTAL.edition} Hackathon (ออนไลน์ทาง Discord)`;
const DETAILS = `เปิดงานบน Discord ลิงก์ Discord อยู่ที่หน้าหลักของงาน: ${HOME_URL}`;

function times(): { start: number; end: number } {
  const start = openingAt().getTime();
  return { start, end: start + OPENING_MINUTES * 60_000 };
}

/** https://calendar.google.com/calendar/render?action=TEMPLATE&... with the times in UTC. */
export function openingGoogleCalendarUrl(): string {
  const { start, end } = times();
  const q = new URLSearchParams({
    action: "TEMPLATE",
    text: OPENING_EVENT_TITLE,
    dates: `${utcStamp(start)}/${utcStamp(end)}`,
    details: DETAILS,
    location: HOME_URL,
    ctz: "Asia/Bangkok",
  });
  return `https://calendar.google.com/calendar/render?${q.toString()}`;
}

/** The .ics file, with a reminder an hour before. The UID is fixed, so importing it again updates the same event. */
export function openingIcs(now = new Date()): string {
  const { start, end } = times();
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//PassionSeed//Elemental opening//TH",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:elemental-opening-${ELEMENTAL.slug}@passionseed.org`,
    `DTSTAMP:${utcStamp(now.getTime())}`,
    `DTSTART:${utcStamp(start)}`,
    `DTEND:${utcStamp(end)}`,
    `SUMMARY:${icsText(OPENING_EVENT_TITLE)}`,
    `DESCRIPTION:${icsText(DETAILS)}`,
    `LOCATION:${icsText(HOME_URL)}`,
    `URL:${HOME_URL}`,
    "BEGIN:VALARM",
    "ACTION:DISPLAY",
    "TRIGGER:-PT1H",
    `DESCRIPTION:${icsText(OPENING_EVENT_TITLE)}`,
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
  ];
  return `${lines.map(fold).join("\r\n")}\r\n`;
}
