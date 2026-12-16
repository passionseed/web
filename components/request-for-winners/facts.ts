import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";
import { formatThaiDate } from "@/lib/content/shift-cohort";

/**
 * Facts the Request for Winners page prints. Source: passionseed/company-brain
 * (private/hackathon-and-request-for-winners.md and hackathon-csii-proposal.md).
 *
 * Known:
 * - A 4-week incubation that turns a contest project into a real business,
 *   ending in a demo day (Big, 2026-11-19).
 * - Any student who has won a contest qualifies, not only Elemental's winners
 *   (Angpao, 2026-11-18 and 2026-11-19).
 * - Starts after Elemental's Demo Day on Saturday 12 December 2026 (Big,
 *   2026-11-26; company-brain decisions/log.md, PR #134). The exact date is
 *   (fill in). It replaces Friday 11 December (Angpao, 2026-11-19), which
 *   clashed with Elemental's final hand-in.
 * - Teams build on the PassionSeed whiteboard (Big, 2026-11-19) with weekly
 *   check-ins (CSII proposal).
 * - What we ask back: testimonials and help promoting PassionSeed
 *   (Angpao, 2026-11-18).
 * - Who pays for it: sponsor money (Big, 2026-11-19; sponsors also fund the
 *   prize pool) and all of the Elemental entry fees left after the
 *   hackathon's own costs (Big, 2026-11-22: "we want money to host this",
 *   then "all of it"). PassionSeed keeps no profit from Elemental.
 * - Made public by Big, 2026-11-22.
 *
 * - Schedule (Big, 2026-12-14): starts Monday 21 December 2026, online on
 *   Discord every Monday, Wednesday and Saturday at 19:00, 4 working weeks
 *   with a New Year break (28 December to 3 January), Demo Day Saturday
 *   23 January 2027. ฿499 for the 4 weeks, paid by PromptPay.
 *
 * Every `null` is still "(fill in)" in the brain. The page shows it as
 * "announced soon" until someone sets it here. Never guess one.
 * Change a fact here, never in the page.
 */
export const RFW = {
  name: "Request for Winners",
  weeks: 4,
  /** First day to apply (brain decisions/log.md, 2026-11-27: 12 to 19 December). */
  opensOn: "2026-12-12" as string | null,
  /**
   * Last day to apply. None: applications stay open (Angpao, 2026-12-16). It was 19 December 2026
   * (brain decisions/log.md, 2026-11-27).
   */
  closesOn: null as string | null,
  /** First day of the 4 weeks (Big, 2026-12-14). */
  startsOn: "2026-12-21" as string | null,
  /** Demo day date: last Saturday of week 4 (Big, 2026-12-14). */
  demoDayOn: "2027-01-23" as string | null,
  /** What teams do on Demo Day, in Thai: pitch to real investors (Big, 2026-12-16). */
  demoDayTh: "นำเสนอให้นักลงทุนจริงฟัง" as string | null,
  /**
   * A second start, after the New Year, that a student can choose instead (Angpao, 2026-12-16):
   * Monday 4 January to Friday 29 January 2027. Its session days, Demo Day and apply dates are (fill in).
   */
  secondStartsOn: "2027-01-04" as string | null,
  secondEndsOn: "2027-01-29" as string | null,
  /**
   * What the team does for students in the 4 weeks (Angpao, 2026-12-16): mentor sessions 3 times a
   * week, frameworks as tools to think with, and in mentor time students give their update and learn
   * the tools they need. The goal of the first month is to get the project into a feedback loop.
   */
  mentorPerWeek: 3 as number | null,
  helpTh: [
    { key: "mentor", title: "Mentor สัปดาห์ละ 3 ครั้ง", body: "เจอ mentor ทุกสัปดาห์" },
    { key: "framework", title: "Framework ช่วยคิด", body: "เครื่องมือและ framework ที่ช่วยให้คิดเป็นระบบ" },
    { key: "tools", title: "อัปเดตและเรียนเครื่องมือ", body: "ในเวลา mentor ทีมอัปเดตความคืบหน้า และเราสอนเครื่องมือที่จำเป็น" },
  ] as readonly { key: string; title: string; body: string }[] | null,
  /**
   * An example of a project that reached real use (Angpao, 2026-12-16): Growa, an elderly-care
   * system, worked with Nonthaburi Group (a group of elderly-care and patient-rehabilitation
   * centres, as its own poster says) and was tested with them within 3 weeks. The picture is a
   * screenshot of Growa that Angpao sent. Whether the Growa team and Nonthaburi Group agreed to be
   * named in public: (fill in).
   */
  example: {
    name: "Growa",
    whatTh: "ระบบดูแลผู้สูงอายุ",
    partner: "Nonthaburi Group",
    partnerTh: "เครือศูนย์ดูแลผู้สูงอายุและศูนย์ฟื้นฟูผู้ป่วย",
    weeks: 3,
    image: "/request-for-winners/example-growa.webp",
  } as { name: string; whatTh: string; partner: string; partnerTh: string; weeks: number; image: string } | null,
  /** The goal of the first month, in Thai (Angpao, 2026-12-16). */
  goalTh: "พา project เข้าสู่ feedback loop" as string | null,
  /** Price for students for the 4 weeks, in baht; 0 means free (Big, 2026-12-14). */
  priceBaht: 499 as number | null,
  /**
   * Request for Winners and Shift[High] are two pages of the same program (Angpao, 2026-12-16):
   * Request for Winners is for contest winners only and is free; Shift[High] is the paid one, at
   * `priceBaht`. Which contests count for the free place: (fill in).
   */
  winnersPriceBaht: 0 as number | null,
  /** How students pay, in Thai (Big, 2026-12-14). */
  payTh: "จ่ายครั้งเดียวผ่าน PromptPay" as string | null,
  /** When the group meets, in Thai (Big, 2026-12-14). */
  scheduleTh:
    "ทุกวันจันทร์ พุธ และเสาร์ 19:00 น. หยุดช่วงปีใหม่ 28 ธ.ค. ถึง 3 ม.ค." as
      | string
      | null,
  /** Days the group meets, 0 = Sunday (Big, 2026-12-14: Monday, Wednesday, Saturday). */
  sessionWeekdays: [1, 3, 6] as readonly number[] | null,
  /** The New Year break, first and last day off (Big, 2026-12-14: 28 December to 3 January). */
  breakFrom: "2026-12-28" as string | null,
  breakTo: "2027-01-03" as string | null,
  /** Start time of every session, 24-hour (Big, 2026-12-14: 19:00). */
  sessionTime: "19:00" as string | null,
  /**
   * The Discord invite paid members get on /request-for-winners/welcome.
   * (fill in) Until it's set, the page says the team sends it on LINE.
   */
  discordInviteUrl: null as string | null,
  /** PassionSeed's LINE official account, where staff follow up and send the PromptPay QR. */
  lineUrl: "https://line.me/R/ti/p/@passionseed",
  /** Which contests count, in Thai. (fill in) */
  whichContestsTh: null as string | null,
  /** What proof of a win we ask for, in Thai. (fill in) */
  proofTh: null as string | null,
  /** Online, onsite or both, in Thai (Big, 2026-12-14). */
  formatTh: "ออนไลน์ทาง Discord" as string | null,
  /** What happens in each of the 4 weeks, in Thai. (fill in) */
  weeksTh: null as readonly string[] | null,
  /**
   * Where students apply. Request for Winners is SHIFT High (brain
   * decisions/log.md, 2026-12-07), so it uses the live SHIFT High form.
   */
  applyUrl: "/shift/high" as string | null,
} as const;

/** Shown wherever a fact is still unknown. */
export const SOON_TH = "ประกาศเร็ว ๆ นี้";

/** "ศุกร์ 11 ธ.ค. 2569": weekday, day, month and Buddhist-era year. */
export function thaiDateWithYear(iso: string): string {
  const year = Number(iso.slice(0, 4)) + 543;
  return `${formatThaiDate(iso)} ${year}`;
}

/**
 * When applications open: the date once it's set, until then "หลัง Demo Day
 * ของ Elemental (เสาร์ 12 ธ.ค. 2569)". Never a guessed date.
 */
export function opensLine(): string {
  if (RFW.opensOn) return thaiDateWithYear(RFW.opensOn);
  return `หลัง Demo Day ของ ${ELEMENTAL.edition} (${thaiDateWithYear(ELEMENTAL.demoDay.date)})`;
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
export function weekLines(
  weeks: number,
  weeksTh: readonly string[] | null,
): (string | null)[] {
  return Array.from({ length: weeks }, (_, i) => weeksTh?.[i] ?? null);
}
