import { handInTh, openingTh } from "@/components/hackathon/elemental/elemental-faq";
import { thaiDayDate } from "@/components/hackathon/elemental/journey-steps";
import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";

export type ParentSummaryRow = { label: string; text: string };

/** The parent page's one button; the email quotes it word for word. */
export const PARENT_AGREE_LABEL = "ยินยอมให้เข้าร่วม";

/**
 * The few facts a parent needs before agreeing, the same in the email and at
 * the top of the parent page (Big, 2026-12-01: less text, near one click).
 * Every date and place comes from facts.ts. The full notice stays on the
 * page, folded behind "อ่านรายละเอียดทั้งหมด".
 *
 * Students never talk 1:1 with adults: the work happens in group rooms on
 * the event's Discord (AGENTS.md, Safeguarding).
 */
export function parentSummaryRows(nickname: string): ParentSummaryRow[] {
  const d = ELEMENTAL.demoDay;
  const demoDay = `Demo Day ${thaiDayDate(d.date)} ${d.time} น. ที่${d.venueTh} เฉพาะทีมที่ได้รับเชิญ${d.optional ? " ไม่บังคับเข้าร่วม" : ""}`;
  return [
    {
      label: "งาน",
      text: `${ELEMENTAL.series} ${ELEMENTAL.edition} Hackathon ของ PassionSeed แข่งทำโปรเจกต์${ELEMENTAL.theme}เป็นทีม ทีมละ ${ELEMENTAL.teamMin}–${ELEMENTAL.teamMax} คน`,
    },
    { label: "กำหนดการ", text: `เปิดงาน ${openingTh()} น. และส่งผลงานภายใน ${handInTh()} น.` },
    {
      label: "กิจกรรม",
      text: `ทำงานกับทีมออนไลน์ทาง Discord ในห้องกลุ่ม ไม่มีการคุยส่วนตัวแบบ 1:1 กับผู้ใหญ่ ส่วน ${demoDay}`,
    },
    {
      label: "ผู้ปกครองยินยอมเรื่อง",
      text: `ให้ ${nickname} เข้าร่วมงาน และให้ PassionSeed ใช้ข้อมูลเพื่อจัดงาน ส่วนงานวิจัยเป็นคำถามแยก ไม่ตอบก็ได้`,
    },
  ];
}
