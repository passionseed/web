import { elementTh, feedTimeLabel } from "./owner-feed";

/**
 * Thai copy for the team evidence view (owners' section and the mentors'
 * page). Reuses the owner feed's words where one fits. New lines were checked
 * by Cursor (proofread) and Codex (logic) on 4 Dec 2026; [TH-REVIEW] marks
 * them for Big's sign-off. Column titles come from the board
 * itself (lib/elemental/board/copy.ts), never from here.
 */

/** A Bangkok day and time, or "" for a time that can't be shown (never throws). */
function at(ms: number): string {
  const date = new Date(ms);
  return Number.isFinite(date.getTime()) ? feedTimeLabel(date.toISOString()) : "";
}

export const EVIDENCE_COPY = {
  /** Same heading as the owner home's "Your teams" (OwnerTeams.tsx). */
  ownerTitle: (element: Parameters<typeof elementTh>[0]) => `ทีมที่ทำโจทย์ธาตุ${elementTh(element)}`,
  // [TH-REVIEW]
  ownerLead: "ดูสิ่งที่แต่ละทีมเขียนบนบอร์ดและผลการทดสอบกับคนจริง กดชื่อทีมเพื่อเปิดดู",
  // [TH-REVIEW] the owners' lead when the page shows counts only (EVIDENCE_POLICY.owner.noteText false).
  ownerLeadCounts: "ดูว่าแต่ละทีมเขียนบนบอร์ดไปแล้วกี่ช่อง และทดสอบกับคนจริงกี่ครั้ง กดชื่อทีมเพื่อเปิดดู",
  // [TH-REVIEW] Says only what the page guarantees: the contact filter is best-effort (Codex).
  privacy: "หน้านี้อ่านได้อย่างเดียว และไม่แสดงว่าใครเขียนโน้ต",
  // [TH-REVIEW]
  mentorTitle: "บอร์ดของทุกทีม",
  // [TH-REVIEW]
  mentorLead: "เลือกธาตุ แล้วกดชื่อทีมเพื่อดูสิ่งที่ทีมเขียนบนบอร์ดและผลการทดสอบกับคนจริง",
  /** owner-feed.ts ownerFeedHeadline, for an element with no team. */
  noTeams: "ยังไม่มีทีมที่ทำโจทย์ธาตุนี้",
  /** OwnerTeams.tsx, when the feed can't load. */
  failed: "โหลดข้อมูลทีมไม่ได้ตอนนี้ ลองรีเฟรชอีกครั้งในอีกสักครู่",
  // [TH-REVIEW]
  notSetUp: "ข้อมูลบอร์ดทีมยังไม่พร้อมแสดง",
  // [TH-REVIEW]
  filled: (n: number, total: number) => `${n} จาก ${total} ช่องมีโน้ต`,
  // [TH-REVIEW]
  lastEdited: (ms: number | null) => {
    const when = ms === null ? "" : at(ms);
    return when ? `แก้ไขล่าสุด ${when}` : "ยังไม่มีการแก้ไข";
  },
  // [TH-REVIEW]
  emptyBlock: "ยังไม่มีโน้ต",
  // [TH-REVIEW] a column's note count, when the page shows counts and not the notes.
  noteCount: (n: number) => `โน้ต ${n} รายการ`,
  // [TH-REVIEW]
  held: (n: number) => `ซ่อนโน้ต ${n} รายการที่อาจมีช่องทางติดต่อ`,
  // [TH-REVIEW]
  more: (n: number) => `มีโน้ตอีก ${n} รายการที่หน้านี้ไม่ได้แสดง`,
  /** owner-feed.ts teamStatusLine. */
  testerCount: (n: number) => `ทดสอบกับคนจริง ${n} ครั้ง`,
  noteTime: at,
  // [TH-REVIEW]
  openBoard: "เปิดบอร์ดของทีม",
  // [TH-REVIEW]
  gate: {
    signedOutTitle: "สำหรับ Mentor และทีมงาน",
    signedOut: "เข้าสู่ระบบด้วยบัญชี Discord บัญชีเดียวกับที่ใช้ในเซิร์ฟเวอร์ Elemental",
    signIn: "เข้าสู่ระบบด้วย Discord",
    noDiscord: "บัญชีนี้ยังไม่ได้เชื่อมกับ Discord ออกจากระบบ แล้วเข้าใหม่ด้วยบัญชี Discord ที่อยู่ในเซิร์ฟเวอร์ Elemental",
    notMember: "บัญชี Discord นี้ยังไม่ได้อยู่ในเซิร์ฟเวอร์ Elemental ทักทีมงานเพื่อขอเข้า",
    noRole: "หน้านี้สำหรับ Mentor และทีมงานเท่านั้น ถ้าคุณเป็น Mentor หรือทีมงาน ทักทีมงานใน Discord เพื่อตรวจสอบสิทธิ์",
    unavailable: "ตอนนี้ตรวจสอบสิทธิ์ไม่ได้ รอสักครู่แล้วรีเฟรชหน้านี้",
  },
} as const;
