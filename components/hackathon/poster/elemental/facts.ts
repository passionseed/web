import { formatThaiDate } from "@/lib/content/shift-cohort";

/** A kind of programme slot: opening, a live workshop, building, the qualifier, a deadline, judging, or Demo Day. */
export type ElementalSlotKind = "open" | "workshop" | "build" | "qualifier" | "due" | "judge" | "demo";

/** One line of the programme. `time` is null when only the day is set. */
export type ElementalSlot = {
  date: string;
  time: string | null;
  th: string;
  en: string;
  kind: ElementalSlotKind;
  /** Last day of a slot that runs over several days. */
  until?: string;
  /** Who runs or speaks at it, in Thai, when known. */
  whoTh?: string;
  /** Where it happens, in Thai: "Discord", "Google Meet", a building. */
  whereTh?: string;
};

/**
 * The programme, as on Angpao's schedule poster (confirmed by Angpao,
 * 2026-11-27): opening Fri 4 Dec 19:00; workshops Sat 5 Dec 10:00 and 19:00
 * and Sun 6 Dec 19:00; building Mon 7 to Wed 9 Dec; hand-in the night of
 * Thu 10 Dec; judges review on Fri 11 Dec; Demo Day Sat 12 Dec 13:00 to
 * 17:00 in the CSII building at Chula, for invited projects only (optional).
 * The workshop topics, in order interview, build, pitch, are from the
 * 2026-11-20 schedule (company-brain decisions/log.md); the poster gives no
 * topics. DooDee Future runs the presenting workshop (Big, 2026-11-30).
 * The hand-in time, 18:00, is Big's (2026-11-30; it replaces 23:00, Big,
 * 2026-11-27); the poster says only "the night of Thu 10 Dec".
 * Changed 2026-12-04 (company-brain PR #190, Angpao; who and where from
 * Big, 2026-12-04): the presenting workshop moves to Mon 7 Dec 19:00, so
 * building runs Sun 6 to Wed 9 Dec; a qualifier on Tue 8 Dec 19:00 to 21:00
 * on Discord; the orientation is on Google Meet with ดร.อุดม (สภาลมหายใจ
 * กรุงเทพ) and Sattakun as host; Angpao (พี่เปา) runs the interview
 * workshop and Sattakun the building one. Owner Q&As are not here: owners
 * book them (owner-qa-store), and /hackathon/elemental/calendar merges them in.
 */
const SCHEDULE: readonly ElementalSlot[] = [
  { date: "2026-12-04", time: "19:00", th: "ปฐมนิเทศ", en: "Orientation", kind: "open", whoTh: "ดร.อุดม หงส์ชาติกุล (สภาลมหายใจกรุงเทพ) และเศรษฐ์ฐคุณ อมรรัตนศิริ (พิธีกรหลัก)", whereTh: "Google Meet" },
  { date: "2026-12-04", time: "23:59", th: "ปิดรับสมัคร", en: "Sign-up closes", kind: "due" },
  { date: "2026-12-05", time: "10:00", th: "เวิร์กช็อป: สัมภาษณ์และหากลุ่มลูกค้า", en: "Workshop: interviews and finding users", kind: "workshop", whoTh: "พี่เปา", whereTh: "Discord" },
  { date: "2026-12-05", time: "19:00", th: "เวิร์กช็อป: สร้างผลงาน", en: "Workshop: building", kind: "workshop", whoTh: "เศรษฐ์ฐคุณ อมรรัตนศิริ", whereTh: "Discord" },
  { date: "2026-12-06", until: "2026-12-09", time: null, th: "สร้างผลงาน ถึง พ. 9 ธ.ค.", en: "Build, to Wed 9 Dec", kind: "build", whereTh: "Discord" },
  { date: "2026-12-07", time: "19:00", th: "เวิร์กช็อป: การนำเสนอ", en: "Workshop: presenting", kind: "workshop", whoTh: "DooDee Future", whereTh: "Discord" },
  { date: "2026-12-08", time: "19:00", th: "รอบคัดเลือก ถึง 21:00", en: "Qualifier, to 21:00", kind: "qualifier", whereTh: "Discord" },
  { date: "2026-12-10", time: "18:00", th: "ส่งผลงาน", en: "Hand-in", kind: "due" },
  { date: "2026-12-11", time: null, th: "กรรมการตรวจผลงาน", en: "Judges review the work", kind: "judge", whereTh: "ออนไลน์" },
  { date: "2026-12-12", time: "13:00", th: "Demo Day ถึง 17:00 (ทีมที่ได้รับเชิญ)", en: "Demo Day to 17:00 (invited teams)", kind: "demo", whereTh: "ตึก CSII จุฬาฯ" },
];

/**
 * Facts the Elemental posters print. Source: passionseed/company-brain.
 * - Dates: Fri 4 to Sat 12 December 2026 (Big, 2026-11-26; company-brain
 *   decisions/log.md, PR #134). Online on Discord until Demo Day, which is
 *   onsite in the CSII building at Chula (ตึก CSII จุฬาฯ) on Sat 12 Dec,
 *   13:00 to 17:00 (Angpao's schedule poster, confirmed 2026-11-27; it
 *   replaces "BAScii, Chula"). BAScii is closed on Sat 5 Dec.
 *   This replaces 5 to 7 December, 3 days over the long weekend (Angpao,
 *   2026-11-19), and the video hand-in on Mon 7 Dec at 23:00. CSII said OK to
 *   BAScii for 12 Dec (told by Big, 2026-11-26; Linear HAC-74).
 * - The final hand-in is Thu 10 Dec at 18:00 (Big, 2026-11-30; company-brain
 *   decisions/log.md). It replaces 23:00 (Big, 2026-11-27), which replaced
 *   Fri 11 Dec at 23:59, so Constitution Day is the last build day.
 * - Sponsor logos are locked on Mon 7 Dec (Big, 2026-11-26).
 * - Prices: ฿199 alone (told by Angpao, 2026-11-20; it replaces ฿190) and
 *   ฿149 a person with others (company-brain numbers.md).
 * - Elements and theme: private/hackathon-december-2026.md (PR #87) and
 *   Angpao, 2026-11-19 (Aether is the fifth element).
 * - Aether's Thai name: อีเธอร์, always (Angpao, 2026-11-24; it replaces
 *   ธาตุที่มองไม่เห็น, Big, 2026-11-21). Its scope is unchanged: AI, social
 *   media and the harms of tech we don't notice (Big, 2026-11-21).
 * - Prize total: told by Angpao, 2026-11-19. The three prizes: Angpao,
 *   2026-11-21 (company-brain numbers.md). Changed by Angpao, 2026-11-24:
 *   the Claude credit drops to 3,000 / 2,500 / 2,000, and the winner of
 *   each track gets 500 of Claude credit. A track is one of the five
 *   elements (confirmed by Angpao the same day), so the total stays 20,000.
 *   Changed by Angpao, 2026-12-03 (company-brain numbers.md and
 *   decisions/log.md): AirGradient's 5 monitors (฿20,000) and DHA
 *   Siamwalla's 20 stationery sets (฿8,000) count in the prize value, so
 *   the total value is 48,000 (Big confirmed 48,000 for the site, 2026-12-07).
 * - Who can join: M.3 to M.6, from anywhere in Thailand (Angpao, 2026-11-24;
 *   it replaces M.4 to M.6, Big, 2026-11-22; company-brain decisions/log.md).
 * - Online, on Discord; groups of up to 5 (Bunyasit, 2026-11-20). Demo Day
 *   on 12 Dec is the only onsite day (Big, 2026-11-26).
 * - Sign-up closes Fri 4 Dec 2026 at 23:59 (the one-day extension from
 *   Thu 3 Dec, announced 2026-11-26; unchanged by the 12 Dec extension).
 *   A group is 2 or more people (Big's draft in hackathon-ops
 *   registration.md) and pays on one slip.
 * - Joining, starting or leaving a team from a person's own page closes on
 *   Sun 6 Dec 2026 at 23:59 (Big, 2026-12-05; it replaces Sat 5 Dec at
 *   10:00, Angpao, 2026-11-28). Until then a friend can still sign up
 *   through a team's invite link, only to join that team, though sign-up
 *   itself has closed (Big, 2026-12-05).
 * - A team's element is the team's to change until the island import on
 *   Fri 4 Dec 2026 at 18:00, then staff only (Big, 2026-11-30).
 * - The nightly campfire call and card run every night from the opening to
 *   hand-in (Thu 10 Dec), with a 21:00 check-in nudge in each team's own
 *   channel from Sat 5 to Wed 9 Dec (none on Thu 10 Dec: hand-in has closed
 *   at 18:00 by then); then one Demo Day post on Sat 12 Dec (Big, 2026-11-30).
 * Change a fact here, never in a poster.
 */
export const ELEMENTAL = {
  series: "The Next Decade",
  edition: "Elemental",
  /** Opening night, online. */
  startDate: "2026-12-04",
  /** Demo Day, onsite. */
  endDate: "2026-12-12",
  /** 4 to 12 December, counting both ends. */
  days: 9,
  /** No longer only a long weekend: it runs into the week after (it was Sat 5 to Mon 7 Dec). */
  longWeekend: false,
  priceBaht: 199,
  groupPriceBaht: 149,
  /** One friend invited by a paid solo (฿199) payer: 199 + 99 = 2 × 149 (Big, 2026-11-26). */
  buddyPriceBaht: 99,
  /** Total prize value, cash, credit and sponsor prizes in kind. */
  prizeTotalBaht: 48000,
  /**
   * The three prizes: cash and Claude credit, in baht. With the five element
   * prizes and the sponsor prizes below they add up to prizeTotalBaht.
   */
  prizes: [
    { place: 1, cashBaht: 7000, creditBaht: 3000 },
    { place: 2, cashBaht: 3000, creditBaht: 2500 },
    { place: 3, cashBaht: 0, creditBaht: 2000 },
  ],
  /** Claude credit for the winner of each element ("each track"), in baht. */
  elementPrizeCreditBaht: 500,
  /**
   * Sponsor prizes in kind, in baht of value. The Thai lines are the
   * guidebook's (lib/hackathon/elemental/guidebook.ts, AWARDS.more).
   */
  sponsorPrizes: [
    {
      sponsor: "AirGradient",
      valueBaht: 20000,
      th: "เครื่องวัดคุณภาพอากาศ 5 เครื่อง เครื่องละ 4,000 บาท สำหรับ 5 ทีมที่ AirGradient เลือก",
    },
    { sponsor: "DHA Siamwalla", valueBaht: 8000, th: "ชุดเครื่องเขียน 20 ชุด (8,000 บาท) สำหรับคนที่มางานที่ CSII" },
  ],
  /** Who can join: school years, from anywhere in Thailand. */
  gradesTh: "ม.3–ม.6",
  /**
   * The theme, as printed. The hackathon is about fixing the environment,
   * not about who made it worse (Angpao, 2026-11-24; it replaces
   * "Environmental negligence").
   */
  theme: "แก้ปัญหาสิ่งแวดล้อม",
  /** The key poster's line (PR #378), in its two printed halves. Also opens the sign-up for invited friends. */
  taglineTh: ["งานแข่งหาทางออกให้ธรรมชาติ", "ก่อนธรรมชาติจะให้เราออก"],
  /** The permanent link. /hackathon redirects here while Elemental is current. */
  url: "passionseed.org/hackathon/elemental",
  /** Database key for registrations. */
  slug: "elemental-2026",
  /** Last day to sign up, Bangkok time (inclusive). */
  registrationClosesOn: "2026-12-04",
  /**
   * The last moment to join, start or leave a team from a person's own page,
   * and to sign up through a team's invite link into that team, Bangkok time.
   */
  teamChangeClosesAt: "2026-12-06T23:59:59+07:00",
  /**
   * After this, a team's element changes only by staff, Bangkok time: the
   * hand-in (Big, 2026-12-04: "let them change until submission"; it replaces
   * Fri 4 Dec 18:00, the island import). The Discord room panel stops a team
   * the moment it hands in, so the page does too.
   */
  teamElementLocksAt: "2026-12-10T18:00:00+07:00",
  /** Where it happens: online until Demo Day, then onsite. */
  venueTh: "ออนไลน์ทาง Discord, Demo Day ที่ตึก CSII จุฬาฯ",
  /** The same, short enough for a ticket stub. */
  venueShort: "Discord + CSII",
  /** The format in a poster's facts row: online, then the one onsite day. */
  formatShortTh: "ออนไลน์ + Demo Day ที่จุฬาฯ",
  /** The one onsite day. */
  demoDay: {
    date: "2026-12-12",
    venueTh: "ตึก CSII จุฬาฯ",
    /** For search engines: no street address is on record, so only the city. */
    venueEn: "CSII building, Chulalongkorn University",
    /** Hours, who presents, and that going is optional (Angpao, 2026-11-26). */
    time: "13:00–17:00",
    whoTh: "เฉพาะผลงานที่ได้รับเชิญ",
    optional: true,
    /** The room: CSII agreed to it (company-brain decisions/log.md, 2026-11-27). */
    room: "CSII Networking Lounge",
    /** CSII's building and street address, from csii.chula.ac.th/contact. */
    buildingTh: "อาคารเฉลิมราชกุมารี 60 พรรษา (จามจุรี 10) จุฬาฯ",
    buildingEn: "Chaloem Rajakumari 60 Building (Chamchuri 10), Chulalongkorn University",
    address: "254 Phayathai Road, Pathumwan, Bangkok 10330",
    /** A Google Maps search for CSII, so the pin is Google's own place for the school. */
    mapsUrl: "https://www.google.com/maps/search/?api=1&query=Chulalongkorn+School+of+Integrated+Innovation",
    city: "Bangkok",
    country: "TH",
  },
  /** Sponsor logos are final on this day. */
  sponsorLogosLockedOn: "2026-12-07",
  /** Largest group on one sign-up. */
  maxGroupSize: 5,
  /**
   * Sponsor packages, paid in cash or in goods of the same value (Angpao,
   * 2026-11-20; company-brain numbers.md). What each one gets is in the
   * sponsor deck.
   */
  sponsorPackagesBaht: [10000, 5000, 1000],
  /** Team size: 2 to 5 (Angpao, 2026-11-20; company-brain numbers.md). */
  teamMin: 2,
  teamMax: 5,
  /** The programme, day by day. See SCHEDULE above. */
  schedule: SCHEDULE,
  elements: [
    { key: "water", en: "Water", th: "น้ำ" },
    { key: "earth", en: "Earth", th: "ดิน" },
    { key: "air", en: "Air", th: "ลม" },
    { key: "fire", en: "Fire", th: "ไฟ" },
    { key: "aether", en: "Aether", th: "อีเธอร์" },
  ],
} as const;

function parts(iso: string) {
  const [year, month, day] = iso.split("-").map(Number);
  return { year, month, day };
}

/** "4–12 ธ.ค.": the big date. */
export function thaiDayRange(): string {
  const s = parts(ELEMENTAL.startDate);
  return `${s.day}–${formatThaiDate(ELEMENTAL.endDate, false)}`;
}

/** "48,000". */
export function prizeTotal(): string {
  return ELEMENTAL.prizeTotalBaht.toLocaleString("en-US");
}

/** "4 ถึง 12 ธ.ค.": the date line without the year, for tight spots like the ticket stub. */
export function thaiDateShort(): string {
  return `${parts(ELEMENTAL.startDate).day} ถึง ${formatThaiDate(ELEMENTAL.endDate, false)}`;
}

/** "4 ถึง 12 ธ.ค. 2569": month once, Buddhist-era year. */
export function thaiDateLine(): string {
  const s = parts(ELEMENTAL.startDate);
  const e = parts(ELEMENTAL.endDate);
  return `${s.day} ถึง ${formatThaiDate(ELEMENTAL.endDate, false)} ${e.year + 543}`;
}

/** "5 ธ.ค. 10:00 น." from a Bangkok "YYYY-MM-DDTHH:MM…+07:00" time. */
function thaiDateTime(at: string): string {
  return `${formatThaiDate(at.slice(0, 10), false)} ${at.slice(11, 16)} น.`;
}

/** "5 ธ.ค. 10:00 น.": when team changes close. */
export function teamChangeDeadlineTh(): string {
  return thaiDateTime(ELEMENTAL.teamChangeClosesAt);
}

/** "4 ธ.ค. 18:00 น.": when a team's own element choice locks. */
export function teamElementLockTh(): string {
  return thaiDateTime(ELEMENTAL.teamElementLocksAt);
}

/** "Demo Day 12 ธ.ค. ที่ ตึก CSII จุฬาฯ": the one onsite day. */
export function demoDayLine(): string {
  return `Demo Day ${formatThaiDate(ELEMENTAL.demoDay.date, false)} ที่ ${ELEMENTAL.demoDay.venueTh}`;
}
