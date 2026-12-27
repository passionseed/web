import { ELEMENT_LABELS } from "../../../../lib/elemental/core";
import type { ElementKey } from "../roles";
import { plot } from "./teams";

/**
 * The team room control panel (teamRoom.ts, features/teamroom.ts): the
 * pinned message with the voice room's lock, the kick and the element picker, and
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
  panel: (state: { voiceOpen: boolean }) =>
    [
      "**แผงควบคุมห้องทีม** (กดได้เฉพาะคนในทีม)",
      "ห้องแชท: 🔒 **ห้องส่วนตัวเสมอ** เห็นแค่คนในทีมกับทีมงาน",
      state.voiceOpen
        ? "ห้องเสียง: 🔓 **เปิด** นักเรียนทุกคนเข้าได้"
        : "ห้องเสียง: 🔒 **ล็อก** ทุกคนเห็นห้อง แต่เข้าได้แค่คนในทีม",
      "มีคนนอกเข้ามาในห้องเสียง? กด 👢 เตะคนนอก บอทจะล็อกห้องเสียงและพาคนนอกออกให้",
      "อยากคุยกับทีมงาน? กด 📣 เรียกทีมงาน แล้วเข้าไปรอในห้องเสียง",
      "ธาตุของทีมเปลี่ยนได้จนกว่าทีมจะส่งงาน ไม่ต้องรีบเลือก",
    ].join("\n"),
  elementButton: "เปลี่ยนธาตุ (ไม่บังคับ)",

  // [TH-REVIEW] private answers.
  notYourTeam: "ปุ่มนี้กดได้เฉพาะคนในทีมของห้องนี้",
  noTeam: "ห้องนี้ไม่ใช่ห้องทีมที่ใช้งานอยู่",
  /** The old text Open button, pressed on a panel pinned before the change. */
  textAlwaysPrivate: "ห้องแชทของทีมเป็นห้องส่วนตัวเสมอ ทีมอื่นเข้าไม่ได้ ถ้าอยากให้คนอื่นเข้ามาคุย กด 🔓 เปิดห้องเสียงให้ทุกคน",
  queued: "รับคำขอแล้ว บอทกำลังปรับห้อง อีกสักครู่จะเห็นผล",
  failed: "ปรับห้องไม่สำเร็จ ลองอีกครั้งในอีกสักครู่",
  pickElement: (current: ElementKey) => `ตอนนี้ทีมอยู่ธาตุ${el(current)} อยากย้ายไปธาตุไหน? (ไม่บังคับ เปลี่ยนได้จนกว่าจะส่งงานด้วย /handin)`,
  pickPlaceholder: "เลือกธาตุใหม่",
  elementOption: (element: ElementKey) => `${el(element)} (${ELEMENT_LABELS[element]?.en ?? element})`,
  elementLocked: "ทีมส่งงานด้วย /handin แล้ว ธาตุจึงล็อกไว้ ถ้าจำเป็นต้องเปลี่ยนจริงๆ ทักทีมงานได้",
  sameElement: (element: ElementKey) => `ทีมอยู่ธาตุ${el(element)} อยู่แล้ว`,
  elementChanged: (o: { from: ElementKey; to: ElementKey; slot: number }) =>
    `ย้ายจากธาตุ${el(o.from)} ไปธาตุ${el(o.to)} แล้ว ได้แปลงใหม่ที่ ${plot(o.slot)} ห้องจะย้ายไปหมวดธาตุใหม่ในอีกสักครู่`,
  stale: "ข้อมูลทีมเปลี่ยนไปแล้ว กดปุ่มในแผงควบคุมใหม่อีกครั้ง",

  voiceLockButton: "ล็อกห้องเสียง",
  voiceUnlockButton: "เปิดห้องเสียงให้ทุกคน",
  kickButton: "เตะคนนอกออกจากห้องเสียง",
  noVoice: "ทีมนี้ยังไม่มีห้องเสียง บอทกำลังสร้างให้ ลองอีกครั้งในอีกสักครู่",
  cannotOpenVoice: "ตอนนี้ยังเปิดห้องเสียงไม่ได้ ทีมต้องมีสมาชิกในเซิร์ฟเวอร์อย่างน้อย 2 คน",
  noOutsiders: "ไม่มีคนนอกอยู่ในห้องเสียง ห้องเสียงล็อกอยู่แล้ว เข้าได้แค่คนในทีม",
  kickNoPermission: "บอทยังไม่มีสิทธิ์ Move Members จึงพาคนนอกออกไม่ได้ ห้องเสียงล็อกแล้ว แจ้งทีมงานได้เลย",
  /** Posted in the team's text channel for everyone in it to see; mentions never ping (allowedMentions none). */
  voiceLockedBy: (userId: string) => `🔒 <@${userId}> ล็อกห้องเสียงแล้ว ทุกคนยังเห็นห้อง แต่เข้าได้แค่คนในทีม`,
  voiceOpenedBy: (userId: string) => `🔓 <@${userId}> เปิดห้องเสียงแล้ว นักเรียนทุกคนเข้าได้`,
  kickedBy: (userId: string, n: number) => `👢 <@${userId}> เตะคนนอก ${n} คนออกจากห้องเสียง และล็อกห้องเสียงแล้ว`,
  kickPartial: (userId: string, n: number, failed: number) =>
    `👢 <@${userId}> เตะคนนอก ${n} คนออกจากห้องเสียง และล็อกห้องเสียงแล้ว (อีก ${failed} คนพาออกไม่ได้ แจ้งทีมงานได้)`,

  callButton: "เรียกทีมงาน",
  callSent: "เรียกทีมงานแล้ว 📣 เข้าไปรอในห้องเสียงได้เลย มีคนรับเรื่องเมื่อไหร่ บอทจะบอกในห้องแชทของทีม",
  callCooldown: (minutes: number) => `ทีมเพิ่งเรียกทีมงานไป รออีกประมาณ ${minutes} นาทีแล้วค่อยกดอีกครั้ง`,
  callFailed: "ส่งเรียกทีมงานไม่สำเร็จ ลองอีกครั้งในอีกสักครู่ หรือกดติดต่อทีมงานใน #start-here",
  /** Posted in the team's text channel; mentions never ping. */
  calledBy: (userId: string) => `📣 <@${userId}> เรียกทีมงานแล้ว รอในห้องเสียงได้เลย`,
  callTakenTeam: (staffId: string) => `🙋 <@${staffId}> รับเรื่องแล้ว กำลังเข้าห้องเสียง`,
  /** The staff channel's call message: pings the Host, Helper and Mentor roles. */
  staffCall: (o: { pings: string; project: string; slot: number; element: ElementKey; voiceId: string; callerId: string }) =>
    `📣 ${o.pings} ทีม **${o.project}** (แปลงที่ ${plot(o.slot)} · ธาตุ${el(o.element)}) เรียกทีมงานที่ห้องเสียง <#${o.voiceId}> (เรียกโดย <@${o.callerId}>)`,
  staffCallTaken: (staffId: string) => `🙋 รับเรื่องโดย <@${staffId}>`,
  takeButton: "ฉันรับเอง",
  takeNotStaff: "ปุ่มนี้สำหรับ Host, Helper และ Mentor",

  /** Discord audit-log reason (staff only, English is fine). */
  kickReason: (slot: number) => `Elemental team plot ${plot(slot)}: not on the team (team panel kick)`,
} as const;
