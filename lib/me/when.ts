import { RFW } from "@/components/request-for-winners/facts";
import { buildCalendar } from "@/components/request-for-winners/journey";
import { bangkokToday, formatThaiDate } from "@/lib/content/shift-cohort";

const DAY_MS = 86_400_000;

/** "วันนี้", "เมื่อวาน", "3 วันก่อน", then the date. Counted in Bangkok days, not hours. */
export function ago(iso: string, now: Date): string {
  const day = bangkokToday(new Date(iso));
  const days = Math.round((Date.parse(bangkokToday(now)) - Date.parse(day)) / DAY_MS);
  if (days <= 0) return "วันนี้";
  if (days === 1) return "เมื่อวาน";
  return days < 14 ? `${days} วันก่อน` : formatThaiDate(day, false);
}

/** "14–20 ม.ค.", "30 ม.ค.–1 ก.พ.", "13 ก.พ." for one day, "13 มี.ค. เป็นต้นไป" when no last day is set. */
export function dateRange(start: string, end: string | null): string {
  if (end === null) return `${formatThaiDate(start, false)} เป็นต้นไป`;
  if (start === end) return formatThaiDate(end, false);
  const from = start.slice(0, 7) === end.slice(0, 7) ? String(Number(start.slice(8))) : formatThaiDate(start, false);
  return `${from}–${formatThaiDate(end, false)}`;
}

/** "จ. 4 ม.ค. 19:00 น.": SHIFT High's next session, or null when none is left or known. */
export function nextHighSession(now: Date): string | null {
  const days = buildCalendar()?.flatMap((week) => week.days) ?? [];
  if (!RFW.sessionTime) return null;
  // A session stays "next" until it has been running for an hour.
  const next = days.find((d) => d.kind === "session" && now.getTime() < Date.parse(`${d.iso}T${RFW.sessionTime}:00+07:00`) + 60 * 60_000);
  return next ? `${formatThaiDate(next.iso)} ${RFW.sessionTime} น.` : null;
}
