import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";
import { formatThaiDate } from "@/lib/content/shift-cohort";

/**
 * Facts the Request for Winners page prints. Source: passionseed/company-brain
 * (private/hackathon-and-request-for-winners.md and hackathon-csii-proposal.md).
 *
 * Known:
 * - A 4-week incubation that turns a contest project into a real business,
 *   ending in a demo day (Big, 2026-11-19).
 * - Winners of any contest join free, not only Elemental's; every other
 *   student pays `priceBaht` (Big, 2026-12-18, brain PR #244; first said by
 *   Angpao, 2026-11-18 and 2026-11-19).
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
 * - Schedule: round 1 starts Monday 4 January 2027 for everyone (Big,
 *   2026-12-21). The sessions planned for 23 and 26 December are cancelled
 *   (Big, 2026-12-21, confirmed 2026-12-22). It replaces two ways in, 21
 *   December and 4 January (Big, 2026-12-18). Online on Discord every Monday, Wednesday and
 *   Saturday at 19:00 (Big, 2026-12-14). From 4 January: 11 sessions to
 *   Wednesday 27 January, a pause for TGAT/TPAT (30 January to 1 February),
 *   then Demo Day Saturday 6 February (Big, 2026-12-17).
 *   ฿499 for the 4 weeks, paid by PromptPay (Big, 2026-12-14).
 *
 * Every `null` is still "(fill in)" in the brain. The page shows it as
 * "announced soon" until someone sets it here. Never guess one.
 * Change a fact here, never in the page.
 */
export const RFW = {
  name: "Request for Winners",
  /**
   * The ฿499 way in. On the one page "Request for Winners" is the free section for contest winners,
   * so the paid form and the pay page carry this name, or a student would pay under the free one.
   */
  paidName: "Shift[High]",
  weeks: 4,
  /** First day to apply (brain decisions/log.md, 2026-11-27: 12 to 19 December). */
  opensOn: "2026-12-12" as string | null,
  /**
   * Last day to apply. None: applications stay open (Angpao, 2026-12-16). It was 19 December 2026
   * (brain decisions/log.md, 2026-11-27).
   */
  closesOn: null as string | null,
  /** First session of round 1 (Big, 2026-12-21). */
  startsOn: "2027-01-04" as string | null,
  /** Sessions that were announced and then called off (Big, 2026-12-21). The calendar says so in words. */
  cancelledOn: ["2026-12-23", "2026-12-26"] as readonly string[],
  /** Demo day date: the first Saturday after TGAT/TPAT, once the 4 weeks are done. */
  demoDayOn: "2027-02-06" as string | null,
  /**
   * What teams do on Demo Day, in Thai, read after "ที่ได้". No investor or professor is confirmed for
   * Demo Day, so it says only that teams present (Big, 2026-12-18: no investor wording anywhere). [TH-REVIEW]
   */
  demoDayTh: "นำเสนอผลงานที่ทำมา" as string | null,
  /**
   * Another day a student can join the same round instead. None since everyone starts on 4 January
   * (Big, 2026-12-21).
   */
  secondStartsOn: null as string | null,
  secondEndsOn: null as string | null,
  /** A holiday inside the round, first and last day off. None: the round starts after New Year. */
  holidayFrom: null as string | null,
  holidayTo: null as string | null,
  /** What the calendar calls the holiday, in Thai. */
  holidayLabelTh: "หยุดปีใหม่",
  /**
   * What the team does for students in the 4 weeks (Angpao, 2026-12-16): mentor sessions 3 times a
   * week, frameworks as tools to think with, and in mentor time students give their update and learn
   * the tools they need. The goal of the first month is to get the project into a feedback loop.
   */
  mentorPerWeek: 3 as number | null,
  /** Who mentors the teams (Big, 2026-12-18: "Mentor is me"). Shown on the page by name. */
  mentorName: "Bunyasit Fang" as string | null,
  helpTh: [
    { key: "mentor", title: "Mentor สัปดาห์ละ 3 ครั้ง", body: "เจอ mentor ทุกสัปดาห์ เว้นช่วงหยุดสอบ" },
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
  goalTh: "พา project ไปให้คนใช้จริง แล้วเอา feedback มาแก้ต่อ" as string | null,
  /** Price for students for the 4 weeks, in baht; 0 means free (Big, 2026-12-14). */
  priceBaht: 499 as number | null,
  /**
   * Request for Winners and Shift[High] are two pages of the same program (Angpao, 2026-12-16):
   * Request for Winners is the free way in; Shift[High] is the paid one, at `priceBaht`. Winners of
   * any contest get the free place (Big, 2026-12-18).
   */
  winnersPriceBaht: 0 as number | null,
  /** How students pay, in Thai (Big, 2026-12-14). */
  payTh: "จ่ายครั้งเดียวผ่าน PromptPay" as string | null,
  /** When the group meets, in Thai. */
  scheduleTh:
    "ทุกวันจันทร์ พุธ และเสาร์ 19:00 น. เจอกันถึงวันพุธที่ 27 ม.ค. แล้วหยุดช่วงสอบ TGAT/TPAT ก่อน Demo Day" as
      | string
      | null,
  /** Days the group meets, 0 = Sunday (Big, 2026-12-14: Monday, Wednesday, Saturday). */
  sessionWeekdays: [1, 3, 6] as readonly number[] | null,
  /** The pause around TGAT/TPAT (30 January to 1 February), first and last day off. */
  breakFrom: "2027-01-28" as string | null,
  breakTo: "2027-02-05" as string | null,
  /** What the calendar calls the pause, in Thai. */
  breakLabelTh: "หยุดช่วงสอบ",
  /** Start time of every session, 24-hour (Big, 2026-12-14: 19:00). */
  sessionTime: "19:00" as string | null,
  /**
   * The Discord invite on /request-for-winners/welcome. Null on purpose: this file ships to every
   * visitor, and the welcome page is public. The real invite lives server-side in
   * lib/shift/discordInvite.ts and reaches students only after they sign up or pay (Big, 2026-12-18).
   */
  discordInviteUrl: null as string | null,
  /** PassionSeed's LINE official account, where staff follow up and send the PromptPay QR. */
  lineUrl: "https://line.me/R/ti/p/@passionseed",
  /** Which contests count, in Thai. Null on purpose: any contest counts (Big, 2026-12-18, brain PR #244). */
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

/**
 * "4 ม.ค.": the day a student can start, short, or both days joined with "หรือ" when there are two.
 * Null while the first is unknown. Pass `true` for the weekday and year ("จ. 4 ม.ค. 2570").
 */
export function startsLineTh(long = false): string | null {
  const fmt = (iso: string) => (long ? thaiDateWithYear(iso) : formatThaiDate(iso, false));
  if (!RFW.startsOn) return null;
  return RFW.secondStartsOn ? `${fmt(RFW.startsOn)} หรือ ${fmt(RFW.secondStartsOn)}` : fmt(RFW.startsOn);
}

/** "ไม่มีเรียนวันที่ 23 ธ.ค. และ 26 ธ.ค.": the sessions called off, or null when there are none. */
export function cancelledLineTh(days: readonly string[] = RFW.cancelledOn): string | null {
  return days.length > 0 ? `ไม่มีเรียนวันที่ ${days.map((iso) => formatThaiDate(iso, false)).join(" และ ")}` : null;
}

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
