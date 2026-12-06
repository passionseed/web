import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";
import { bangkokToday, formatThaiDate } from "@/lib/content/shift-cohort";

/**
 * Facts the Request for Winners page (/rfw) prints. Source: passionseed/company-brain
 * (private/hackathon-and-request-for-winners.md and hackathon-csii-proposal.md).
 *
 * Known:
 * - A 4-week incubation that turns a contest project into a real business,
 *   ending in a demo day (Big, 2026-11-19).
 * - Any student who has won a contest qualifies, not only Elemental's winners
 *   (Angpao, 2026-11-18 and 2026-11-19).
 * - Starts after Elemental's Demo Day on Saturday 12 December 2026 (Big,
 *   2026-11-26; company-brain decisions/log.md, PR #134). The exact date is
 *   (fill in).
 * - Applications open now, on the page's own form (Big, 2026-12-06: "make
 *   form works"). The closing date is (fill in).
 * - Teams build on the PassionSeed whiteboard (Big, 2026-11-19) with weekly
 *   check-ins (CSII proposal).
 * - What we ask back: testimonials and help promoting PassionSeed
 *   (Angpao, 2026-11-18).
 * - Who pays for it: sponsor money (Big, 2026-11-19; sponsors also fund the
 *   prize pool) and all of the Elemental entry fees left after the
 *   hackathon's own costs (Big, 2026-11-22). PassionSeed keeps no profit
 *   from Elemental.
 *
 * Every `null` is still "(fill in)" in the brain. The page shows it as
 * "announced soon" until someone sets it here. Never guess one.
 * Change a fact here, never in the page.
 */
export const RFW = {
  name: "Request for Winners",
  path: "/rfw",
  weeks: 4,
  /** The form on /rfw takes applications (Big, 2026-12-06). */
  applicationsOpen: true,
  /** Last day to apply, Bangkok date "YYYY-MM-DD". (fill in): until then the form stays open. */
  closesOn: null as string | null,
  /** First day of the 4 weeks. (fill in): until then the page says "after Elemental's Demo Day". */
  startsOn: null as string | null,
  /** Demo day date. (fill in) */
  demoDayOn: null as string | null,
  /** Price for students, in baht; 0 means free. (fill in) */
  priceBaht: null as number | null,
  /** Online, onsite or both, in Thai. (fill in) */
  formatTh: null as string | null,
  /** What happens in each of the 4 weeks, in Thai. (fill in) */
  weeksTh: null as readonly string[] | null,
} as const;

/** Shown wherever a fact is still unknown. */
export const SOON_TH = "ประกาศเร็ว ๆ นี้";

/** "ศุกร์ 11 ธ.ค. 2569": weekday, day, month and Buddhist-era year. */
export function thaiDateWithYear(iso: string): string {
  const year = Number(iso.slice(0, 4)) + 543;
  return `${formatThaiDate(iso)} ${year}`;
}

/** True while the form takes applications: open, and not past the closing day in Bangkok. */
export function acceptingApplications(now: Date = new Date(), facts: Pick<typeof RFW, "applicationsOpen" | "closesOn"> = RFW): boolean {
  if (!facts.applicationsOpen) return false;
  return facts.closesOn === null || bangkokToday(now) <= facts.closesOn;
}

/**
 * When the 4 weeks start: the date once it's set, until then "หลัง Demo Day
 * ของ Elemental (เสาร์ 12 ธ.ค. 2569)". Never a guessed date.
 */
export function startsLine(startsOn: string | null = RFW.startsOn): string {
  if (startsOn) return thaiDateWithYear(startsOn);
  return `หลัง Demo Day ของ ${ELEMENTAL.edition} (${thaiDateWithYear(ELEMENTAL.demoDay.date)})`;
}

/** The short form for the hero: "หลัง 12 ธ.ค." until a start date is set. */
export function startsShort(startsOn: string | null = RFW.startsOn): string {
  if (startsOn) return formatThaiDate(startsOn, false);
  return `หลัง ${formatThaiDate(ELEMENTAL.demoDay.date, false)}`;
}

/** A date line, or null when the date is still unknown. */
export function maybeThaiDate(iso: string | null): string | null {
  return iso ? thaiDateWithYear(iso) : null;
}

/** "ฟรี", "฿1,500", or null when the price is still unknown. */
export function priceLine(priceBaht: number | null): string | null {
  if (priceBaht === null) return null;
  if (priceBaht === 0) return "ฟรี";
  return `฿${priceBaht.toLocaleString("en-US")}`;
}

/** One line per week from the brain's plan; null where a week isn't planned yet. */
export function weekLines(weeks: number, weeksTh: readonly string[] | null): (string | null)[] {
  return Array.from({ length: weeks }, (_, i) => weeksTh?.[i] ?? null);
}
