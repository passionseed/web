import { qaEndMs, qaStartMs, type QaMinutes } from "@/lib/elemental/core/qa";

/**
 * A calendar entry for the owner's Q&A: a Google Calendar template link and
 * an .ics file, so owners (mostly not on Discord) get it into the calendar
 * they already use. The Meet link isn't in it: staff may add or change it
 * later, so the event points to the owner page, which always shows the
 * current one. Pure, for the route and the tests.
 */

export type QaCalendarEvent = {
  org: string;
  startsAt: string;
  minutes: QaMinutes;
  /** When the owner (or staff) last saved it: a later save is a newer SEQUENCE of the same event. */
  savedAt: string;
  /** The owner page, absolute (https://www.passionseed.org/hackathon/elemental/owner). */
  ownerUrl: string;
  /** Another event than the Q&A (the judging slot): its title and details. */
  title?: string;
  details?: string;
};

export const QA_EVENT_TITLE = "Q&A กับน้อง ๆ Elemental Hackathon";

export function qaEventDetails(ownerUrl: string): string {
  return [
    "Q&A ออนไลน์ น้อง ๆ หลายทีมเข้ามาฟังและถามพร้อมกัน มีทีมงานอยู่ด้วยทุกครั้ง",
    `ลิงก์ Google Meet อยู่ที่หน้าเจ้าของโจทย์: ${ownerUrl}`,
  ].join("\n");
}

/** 20261206T073000Z */
export function utcStamp(ms: number): string {
  return new Date(ms).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
}

/** https://calendar.google.com/calendar/render?action=TEMPLATE&... with the times in UTC. */
export function googleCalendarUrl(e: QaCalendarEvent): string {
  const q = new URLSearchParams({
    action: "TEMPLATE",
    text: e.title ?? QA_EVENT_TITLE,
    dates: `${utcStamp(qaStartMs(e))}/${utcStamp(qaEndMs(e))}`,
    details: e.details ?? qaEventDetails(e.ownerUrl),
    location: e.ownerUrl,
    ctz: "Asia/Bangkok",
  });
  return `https://calendar.google.com/calendar/render?${q.toString()}`;
}

/** RFC 5545 text: backslash, semicolon, comma and newlines escaped. */
export function icsText(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
}

/** Lines longer than 75 octets are folded (CRLF + space), never inside a UTF-8 character. */
export function fold(line: string): string {
  const out: string[] = [];
  let current = "";
  let bytes = 0;
  for (const ch of line) {
    const size = Buffer.byteLength(ch, "utf8");
    if (bytes + size > (out.length === 0 ? 75 : 74)) {
      out.push(current);
      current = "";
      bytes = 0;
    }
    current += ch;
    bytes += size;
  }
  out.push(current);
  return out.join("\r\n ");
}

/** Seconds since 1 Nov 2026 of the last save: grows with every save, fits SEQUENCE's integer. */
function sequence(savedAt: string): number {
  const ms = Date.parse(savedAt) - Date.parse("2026-11-01T00:00:00Z");
  return Number.isFinite(ms) && ms > 0 ? Math.floor(ms / 1000) : 0;
}

/**
 * The .ics file. The UID is stable per org, so importing a moved session
 * again updates the same event (SEQUENCE grows with each save).
 */
export function qaIcs(e: QaCalendarEvent, now = new Date()): string {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//PassionSeed//Elemental owner Q&A//TH",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:elemental-qa-${e.org}@passionseed.org`,
    `SEQUENCE:${sequence(e.savedAt)}`,
    `DTSTAMP:${utcStamp(now.getTime())}`,
    `DTSTART:${utcStamp(qaStartMs(e))}`,
    `DTEND:${utcStamp(qaEndMs(e))}`,
    `SUMMARY:${icsText(QA_EVENT_TITLE)}`,
    `DESCRIPTION:${icsText(qaEventDetails(e.ownerUrl))}`,
    `LOCATION:${icsText(e.ownerUrl)}`,
    `URL:${e.ownerUrl}`,
    "BEGIN:VALARM",
    "ACTION:DISPLAY",
    "TRIGGER:-PT30M",
    `DESCRIPTION:${icsText(QA_EVENT_TITLE)}`,
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
  ];
  return `${lines.map(fold).join("\r\n")}\r\n`;
}
