import { ELEMENT_LABELS } from "../../../../lib/elemental/core";
import type { ElementKey } from "../roles";
import { plot } from "./teams";

/**
 * The team room control panel (teamRoom.ts, features/teamroom.ts): the
 * pinned message with the Private/Open toggle and the element picker, and
 * every private answer its buttons give. Thai first, short, no em dashes.
 * Every Thai line waits for a native review before the event ([TH-REVIEW]).
 */

function el(element: ElementKey): string {
  return ELEMENT_LABELS[element]?.th ?? element;
}

export const ROOM = {
  // [TH-REVIEW] the text channel's topic, so staff still find a team by its plot.
  topic: (slot: number, element: ElementKey, slotName: string) => `แปลงที่ ${plot(slot)} · ธาตุ${el(element)} · ${slotName}`,

  // [TH-REVIEW] the pinned panel in each team room.
  panel: (open: boolean) =>
    [
      "**แผงควบคุมห้องทีม** (กดได้เฉพาะคนในทีม)",
      open
        ? "ตอนนี้: 🔓 **ห้องเปิด** นักเรียนทุกคนในเซิร์ฟเวอร์เข้ามาอ่าน พิมพ์ และเข้าห้องเสียงของทีมได้"
        : "ตอนนี้: 🔒 **ห้องส่วนตัว** เห็นแค่คนในทีมกับทีมงาน",
      "ธาตุของทีมเปลี่ยนได้จนกว่าจะส่งงานด้วย /handin ไม่ต้องรีบเลือก",
    ].join("\n"),
  // [TH-REVIEW] panel buttons (max 80 characters).
  openButton: "เปิดห้องให้ทุกคน",
  closeButton: "กลับเป็นห้องส่วนตัว",
  elementButton: "เปลี่ยนธาตุ (ไม่บังคับ)",

  // [TH-REVIEW] private answers.
  notYourTeam: "ปุ่มนี้กดได้เฉพาะคนในทีมของห้องนี้",
  noTeam: "ห้องนี้ไม่ใช่ห้องทีมที่ใช้งานอยู่",
  nowOpen: "เปิดห้องแล้ว 🔓 นักเรียนทุกคนเข้ามาอ่าน พิมพ์ และเข้าห้องเสียงได้ กดอีกครั้งเพื่อกลับเป็นห้องส่วนตัว",
  nowPrivate: "กลับเป็นห้องส่วนตัวแล้ว 🔒 เห็นแค่คนในทีมกับทีมงาน",
  queued: "รับคำขอแล้ว บอทกำลังปรับห้อง อีกสักครู่จะเห็นผล",
  cannotOpen: "ตอนนี้ยังเปิดห้องไม่ได้ ทีมต้องมีสมาชิกในเซิร์ฟเวอร์อย่างน้อย 2 คน",
  failed: "ปรับห้องไม่สำเร็จ ลองอีกครั้งในอีกสักครู่",
  pickElement: (current: ElementKey) => `ตอนนี้ทีมอยู่ธาตุ${el(current)} อยากย้ายไปธาตุไหน? (ไม่บังคับ เปลี่ยนได้จนกว่าจะส่งงานด้วย /handin)`,
  pickPlaceholder: "เลือกธาตุใหม่",
  elementOption: (element: ElementKey) => `${el(element)} (${ELEMENT_LABELS[element]?.en ?? element})`,
  elementLocked: "ทีมส่งงานด้วย /handin แล้ว ธาตุจึงล็อกไว้ ถ้าจำเป็นต้องเปลี่ยนจริงๆ ทักทีมงานได้",
  sameElement: (element: ElementKey) => `ทีมอยู่ธาตุ${el(element)} อยู่แล้ว`,
  elementChanged: (o: { from: ElementKey; to: ElementKey; slot: number }) =>
    `ย้ายจากธาตุ${el(o.from)} ไปธาตุ${el(o.to)} แล้ว ได้แปลงใหม่ที่ ${plot(o.slot)} ห้องจะย้ายไปหมวดธาตุใหม่ในอีกสักครู่`,
  stale: "ข้อมูลทีมเปลี่ยนไปแล้ว กดปุ่มในแผงควบคุมใหม่อีกครั้ง",

  /** Discord audit-log reason (staff only, English is fine). */
  toggleReason: (slot: number, open: boolean) => `Elemental team plot ${plot(slot)}: ${open ? "open" : "private"} (team panel)`,
} as const;
