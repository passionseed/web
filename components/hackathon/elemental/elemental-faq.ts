import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";
import { ADULT_AGE } from "@/lib/hackathon/elemental/registration";

import { thaiDayDate, thaiDayDateLong } from "./journey-steps";

/**
 * The five questions students ask before signing up, answered on the cream
 * JOIN section of /hackathon/elemental (JoinSection). The copy is the plan's
 * (scratchpad plan.md, section 6), built from approved sources. Every date,
 * time, price and place comes from ELEMENTAL (facts.ts), so a schedule change
 * there changes the answers here. No 1:1 contact between adults and students
 * is offered in any answer: help happens in workshops and the Q&A room on the
 * shared Discord (no mentors are promised until Big names them).
 */

export interface FaqItem {
  q: string;
  a: string;
  /** A page that answers more, linked under the answer. */
  link?: { href: string; label: string };
}

type Slot = (typeof ELEMENTAL.schedule)[number];

const ofKind = (kind: Slot["kind"]) => ELEMENTAL.schedule.filter((s) => s.kind === kind);

/** The live workshops, in programme order. */
export function workshopSlots(): Slot[] {
  return ofKind("workshop");
}

/**
 * "ส. 5 ธ.ค. 10:00 และ 19:00, อา. 6 ธ.ค. 19:00": the workshop times, one
 * group per day. Workshops without a time yet show the day only.
 */
export function workshopTimesTh(): string {
  const byDay = new Map<string, string[]>();
  for (const s of workshopSlots()) {
    const times = byDay.get(s.date) ?? [];
    if (s.time) times.push(s.time);
    byDay.set(s.date, times);
  }
  return [...byDay.entries()]
    .map(([date, times]) => [thaiDayDate(date), times.join(" และ ")].filter(Boolean).join(" "))
    .join(", ");
}

/** Where the opening is held ("Google Meet"), from the schedule. */
export function openingWhereTh(): string {
  return ofKind("open")[0]?.whereTh ?? "Discord";
}

/** "ศ. 4 ธ.ค. 19:00": the opening, which every team joins. */
export function openingTh(): string {
  const open = ofKind("open")[0];
  if (!open) throw new Error("elemental-faq: ELEMENTAL.schedule needs an opening");
  return [thaiDayDate(open.date), open.time].filter(Boolean).join(" ");
}

/** "ศุกร์ 4 ธ.ค. 19:00": the opening with its weekday in full, for the save-the-date card. */
export function openingLongTh(): string {
  const open = ofKind("open")[0];
  if (!open) throw new Error("elemental-faq: ELEMENTAL.schedule needs an opening");
  return [thaiDayDateLong(open.date), open.time].filter(Boolean).join(" ");
}

/** "พฤ. 10 ธ.ค. 18:00": the final hand-in, the last deadline in the programme. */
export function handInTh(): string {
  const handIn = ofKind("due").at(-1);
  if (!handIn) throw new Error("elemental-faq: ELEMENTAL.schedule needs a hand-in");
  return [thaiDayDate(handIn.date), handIn.time].filter(Boolean).join(" ");
}

/** "ส. 12 ธ.ค. 13:00–17:00 ที่ตึก CSII จุฬาฯ เฉพาะผลงานที่ได้รับเชิญ": the one onsite day. */
export function demoDayTh(): string {
  const d = ELEMENTAL.demoDay;
  return `${thaiDayDate(d.date)} ${d.time} ที่${d.venueTh} ${d.whoTh}`;
}

export function elementalFaq(): FaqItem[] {
  const workshops = workshopSlots();
  return [
    {
      q: "เขียนโค้ดไม่เป็น สมัครได้ไหม",
      a: "ได้ ใช้ AI, no-code, LINE bot หรือกระดาษแผ่นเดียวก็ได้ มีเวิร์กช็อปสด ติดตรงไหนถามได้ในห้องถามตอบบน Discord",
      link: { href: "/hackathon/elemental/ai-tools", label: "เครื่องมือ AI เขียนโค้ดฟรี แยกตามอายุ" },
    },
    {
      q: "มาคนเดียวได้ไหม",
      a: `ได้ สมัครคนเดียว ฿${ELEMENTAL.priceBaht} เราช่วยจับคู่เข้าทีมให้ก่อนเริ่มแข่ง`,
    },
    {
      q: "ต้องว่างทุกวันไหม",
      a: `ปฐมนิเทศ ${openingTh()} ทาง ${openingWhereTh()} มีเวิร์กช็อปสด ${workshops.length} ครั้ง (${workshopTimesTh()}) นอกนั้นทีมนัดทำงานกันเอง ส่งผลงานภายใน ${handInTh()}`,
    },
    {
      q: "ต้องไปจุฬาฯ ไหม",
      a: `ไม่ต้อง ทุกอย่างออนไลน์ทาง Discord ส่วน Demo Day ${demoDayTh()}${ELEMENTAL.demoDay.optional ? " และไม่บังคับ" : ""}`,
    },
    {
      q: "ผู้ปกครองต้องทำอะไร",
      a: `ถ้าอายุต่ำกว่า ${ADULT_AGE} ปี ต้องได้รับความยินยอมจากผู้ปกครอง เราขอชื่อและเบอร์ผู้ปกครองตอนสมัคร ผู้ปกครองจ่ายแทนได้ ไม่ต้องสมัครใหม่`,
    },
  ];
}
