/**
 * Copy for the public home page, site nav, and site footer. Facts (dates,
 * prices, weekdays) are never written here: SHIFT High's come from
 * components/request-for-winners/facts.ts and a SHIFT round's from
 * lib/content/shift-cohort.ts, so a change there is enough.
 *
 * "|" marks a safe line break inside Thai text for phones (see Phrases).
 */

import { SHIFT_PAYMENT } from "@/lib/content/shift-cohort";

export interface HomeLink {
  href: string;
  label: string;
}

export const SITE_NAV_LINKS: HomeLink[] = [
  { href: "/shift-high", label: "SHIFT High" },
  { href: "/hackathon/elemental/gallery", label: "ผลงาน Hackathon" },
  { href: "/techseed", label: "TechSeed" },
  { href: "/radar", label: "Career Radar" },
  { href: "/about", label: "เกี่ยวกับเรา" },
];

export interface FooterColumn {
  title: string;
  links: HomeLink[];
}

export const SITE_FOOTER_COLUMNS: FooterColumn[] = [
  {
    title: "Programs",
    links: [
      { href: "/shift-high", label: "SHIFT High" },
      { href: "/shift", label: "SHIFT 7-Day Sandbox" },
      { href: "/techseed", label: "TechSeed Gallery" },
      { href: "/hackathon/elemental/gallery", label: "ผลงาน Elemental Hackathon" },
    ],
  },
  {
    title: "Explore",
    links: [
      { href: "/radar", label: "Career Radar" },
      { href: "/map", label: "PathLab" },
      { href: "/tcas", label: "TCAS" },
    ],
  },
  {
    title: "PassionSeed",
    links: [
      { href: "/about", label: "เกี่ยวกับเรา" },
      { href: "/contact", label: "ติดต่อเรา" },
      { href: SHIFT_PAYMENT.lineUrl, label: `LINE OA: ${SHIFT_PAYMENT.lineId}` },
      { href: "/support", label: "ช่วยเหลือ" },
    ],
  },
];

export const SITE_LEGAL_LINKS: HomeLink[] = [
  { href: "/privacy", label: "Privacy" },
  { href: "/terms", label: "Terms" },
  { href: "/cookies", label: "Cookies" },
];

export const SITE_SOCIAL_LINKS: HomeLink[] = [
  { href: "https://www.instagram.com/passionseed", label: "Instagram" },
  { href: "https://github.com/passionseed", label: "GitHub" },
];

export const HOME_HERO = {
  title: ["เลิกสะสมใบเซอร์", "มาสร้างของจริง"],
  /** Follows the wordmark. */
  lede: "ทำโปรแกรมสั้นๆ ให้|นักเรียน ม.ปลาย|ลงมือสร้างของจริง|ด้วยตัวเอง",
  /** What SHIFT High does, as its own page puts it (/shift-high). */
  shiftHigh: "พาโปรเจกต์|สู่การใช้งานจริง",
  /** On the pile, before anyone has touched it. */
  hint: "ปัดใบเซอร์ออกดูสิ",
  /** One certificate each: what it really proves. */
  certificates: ["นั่งฟังครบ 6 ชั่วโมง", "เข้าร่วมค่ายครบ 3 วัน", "ลงชื่อเข้างานครบ"],
  certificateTitle: "เกียรติบัตร",
  certificateLine: "ให้ไว้เพื่อแสดงว่า",
};

export const HOME_GALLERY = {
  heading: "ของจริงจาก Elemental Hackathon",
  open: "ดูผลงานนี้",
  all: "ดูผลงานทั้งหมด",
  /** {n} is the live count of the public gallery. */
  allCount: "ดูผลงานทั้ง {n} ชิ้น",
  /** {grades} comes from ELEMENTAL. */
  what: "งานแข่งแก้ปัญหาสิ่งแวดล้อม|ของนักเรียน {grades}",
  keys: "เลือกทีมที่ได้รางวัล",
  photos: "วันนำเสนอผลงาน|ที่ตึก CSII จุฬาฯ",
};

/** The feedback loop as a toy. The app and what testers say are a labelled example, from /about. */
export const HOME_LOOP = {
  heading: "ให้ผลงานที่ทำ|ได้ถึงมือคนจริง",
  example: "ตัวอย่าง",
  steps: ["ร่าง", "ลอง", "แก้", "Demo Day"],
  untested: "ยังไม่มีใครได้ลอง",
  /** The button, by step. The last one starts over. */
  buttons: ["ให้คนจริงลอง", "แก้แล้วให้ลองใหม่", "ส่งขึ้น Demo Day", "เล่นใหม่"],
  app: { title: "เตือนกินยา", button: "เริ่ม", time: "08:00", pill: "ยาหลังอาหาร", done: "กินแล้ว" },
  /** What testers say back after each round. */
  feedback: [[], ["หาปุ่มเริ่ม|ไม่เจอ", "ตัวหนังสือ|เล็กไป"], ["อันนี้ใช้ได้|จริงนะ"], ["ขอใช้ต่อ|ได้ไหม"]],
  link: "ดูว่า SHIFT High ทำอะไรบ้าง",
  note: "ของพังก็เป็นหลักฐานได้",
};

export const HOME_PARENTS = {
  heading: "สำหรับผู้ปกครอง",
  get: {
    q: "ลูกได้อะไร",
    a: "โปรเจกต์ของตัวเองที่คนอื่นได้ลองใช้ มีพี่เลี้ยงช่วยคิด แต่ไม่ทำแทน แล้วนำเสนอใน Demo Day",
  },
  safe: {
    q: "ลูกปลอดภัยไหม",
    a: "คุยกับพี่เลี้ยงในห้องกลุ่มที่ทีมงานเห็น ไม่มีแชทส่วนตัว 1:1 กับนักเรียน",
  },
  cost: { q: "ค่าใช้จ่าย" },
  ask: "ถามทีมงานทาง LINE @passionseed",
  about: "PassionSeed คือใคร",
};

/** The last call when nothing has a date: the next round's free sign-up. */
export const HOME_SHIFT_NEXT = {
  status: "รอบถัดไปยังไม่กำหนดวัน",
  free: "ลงชื่อฟรี",
};

export const HOME_LAST_CALL = ["มีไอเดียดิบ|อยู่ในหัว?", "มาทำให้มัน|เป็นของจริง"];

/** What each place is for, in one line. /about's departures board prints these on its tickets. */
export const HOME_EXPLORE: (HomeLink & { body: string })[] = [
  {
    href: "/radar",
    label: "Career Radar",
    body: "ดูว่าอาชีพที่สนใจกำลังจะเปลี่ยนไปทางไหน ก่อนเลือกคณะ",
  },
  {
    href: "/map",
    label: "PathLab",
    body: "ลองทำโจทย์จากงานจริงของสายอาชีพที่สนใจ ก่อนตัดสินใจ",
  },
];
