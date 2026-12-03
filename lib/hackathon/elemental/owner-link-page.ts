import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";

import type { OwnerElement } from "./owner-link";
import { OWNER_QA_ROLE_LABEL, type QaMinutes } from "./owner-qa";
import type { LinkRole } from "./owner-qa-link";

/**
 * The owner's own page behind their signed link (owner-qa-link.ts): who they
 * are, their roles, their saved times, the Meet room, the key dates, and one
 * line on what to prepare per role. Pure and browser-safe: the page, the
 * route and the tests share it.
 */

/** A time is picked or changed at least this long before it starts (staff host every session). */
export const LEAD_HOURS = 24;

/** A signed link for this org opens the page with nothing ever saved: Big's preview. */
export const PREVIEW_ORG = "preview-demo";

/** Whether a session starting at `startsAt` may still be picked or moved at `now`. */
export function pickable(startsAt: string, now: number): boolean {
  return Date.parse(startsAt) - now >= LEAD_HOURS * 60 * 60_000;
}

export type LinkPageState = {
  name: string;
  element: OwnerElement | null;
  roles: LinkRole[];
  preview: boolean;
  /** The group Q&A, when they have the Q&A role. Others' times only, no names. */
  qa: { session: { startsAt: string; minutes: QaMinutes } | null; taken: { startsAt: string; minutes: number }[]; calendarUrl: string | null } | null;
  /** The judging slot on Fri 11 Dec, when they judge. `taken` is other elements' slots; `sameElement` can be shared. */
  judge: { session: { startsAt: string } | null; taken: string[]; sameElement: string[]; calendarUrl: string | null } | null;
  /** The Meet room, once one of their times is saved. */
  meetUrl: string | null;
};

/** The chip for each role, in LINK_ROLES order. */
export const ROLE_CHIP: Record<LinkRole, string> = {
  owner: "เจ้าของโจทย์",
  qa: "Q&A",
  judge: "กรรมการ",
  demo: "Demo Day",
};

/**
 * One line per role on what to prepare. The lines are the approved role
 * texts of the owner confirmation (OwnerConfirm.tsx, owner-qa.ts), cut down.
 */
export const ROLE_PREP: Record<LinkRole, { title: string; line: string }> = {
  owner: { title: "คลิปเล่าโจทย์", line: "ราว 1 นาที" },
  qa: { title: OWNER_QA_ROLE_LABEL, line: "น้อง ๆ หลายทีมเข้ามาฟังและถามพร้อมกันออนไลน์ มีทีมงานอยู่ด้วยทุกครั้ง" },
  judge: { title: "ร่วมตัดสินโจทย์ของคุณ", line: "ดูคลิปผลงานที่คัดมาเฉพาะโจทย์ของคุณ ทางออนไลน์" },
  demo: { title: "มาดูผลงานจริงที่ Demo Day", line: `ส. 12 ธ.ค. ${ELEMENTAL.demoDay.time} ${ELEMENTAL.demoDay.venueTh}` },
};

/** The key dates strip: only the rows for their roles, and Demo Day (optional) for everyone. At most 3 rows. */
export function keyDates(roles: readonly LinkRole[]): { when: string; what: string; note?: string }[] {
  const rows: { when: string; what: string; note?: string }[] = [];
  if (roles.includes("qa")) rows.push({ when: "6 ถึง 9 ธ.ค.", what: "ช่วง Q&A ออนไลน์" });
  if (roles.includes("judge")) rows.push({ when: "ศ. 11 ธ.ค.", what: "ตัดสินผลงาน ออนไลน์" });
  rows.push({
    when: "ส. 12 ธ.ค.",
    what: `Demo Day ${ELEMENTAL.demoDay.time} ${ELEMENTAL.demoDay.venueTh}`,
    ...(ELEMENTAL.demoDay.optional && !roles.includes("demo") ? { note: "ไม่บังคับ" } : {}),
  });
  return rows;
}
