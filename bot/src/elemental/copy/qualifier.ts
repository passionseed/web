import { escapeMarkdown } from "discord.js";

import { plot } from "./teams";

/**
 * The qualifying pitch slots (features/qualifier.ts): the slot post in each
 * team channel, its buttons and private answers, the 5-minute reminder, and
 * the lines in the judge rooms' chat. Thai first, short, no em dashes.
 * Every Thai line waits for a native review before the event ([TH-REVIEW]).
 */

/** "⏳ Waiting 3" as a link when the room exists, else its name. */
export function waitingRoom(room: number, waitingId: string | null | undefined): string {
  return waitingId ? `<#${waitingId}>` : `⏳ Waiting ${room}`;
}

const VIDEO_STILL_JUDGED = "ทีมยังส่งวิดีโอภายใน พฤ. 10 ธ.ค. 18:00 และกรรมการยังให้คะแนนรอบสุดท้าย ศ. 11 ธ.ค. ตามปกติ";

export const QUAL = {
  // [TH-REVIEW] the post in each team channel (edited when the team moves).
  post: (o: { day: string; clock: string; room: number; waitingId: string | null }) =>
    [
      `⚖️ **รอบคัดเลือก ${o.day}** · คุยกับกรรมการทีมละ 5 นาที บน Discord`,
      `เวลาของทีม: **${o.clock} น.** · ห้อง ${waitingRoom(o.room, o.waitingId)}`,
      `ก่อนถึงเวลา 5 นาที ให้ทั้งทีมเข้าไปรอในห้อง ${waitingRoom(o.room, o.waitingId)} กรรมการจะดึงทีมเข้าห้องเอง`,
      "เวลาไม่สะดวก? กด 🕒 เปลี่ยนเวลา แล้วเลือกเวลาที่ว่าง",
      "ไม่ไป Demo Day ที่ CSII? กด 🏠 ไม่ไปออนไซต์ เพื่อคืนเวลาให้ทีมอื่น",
    ].join("\n"),
  postNoSlot: [
    "⚖️ **รอบคัดเลือก** · คุยกับกรรมการทีมละ 5 นาที บน Discord",
    "ทีมยังไม่มีเวลา กด 🕒 เปลี่ยนเวลา แล้วเลือกเวลาที่ว่าง",
    "ไม่ไป Demo Day ที่ CSII? กด 🏠 ไม่ไปออนไซต์",
  ].join("\n"),
  postOptedOut: [
    "⚖️ **รอบคัดเลือก**",
    "ทีมแจ้งว่าไม่ไปออนไซต์ เวลาของทีมคืนให้ทีมอื่นแล้ว",
    VIDEO_STILL_JUDGED,
    "เปลี่ยนใจ? กด 🕒 เปลี่ยนเวลา แล้วเลือกเวลาที่ว่าง",
  ].join("\n"),
  moveButton: "เปลี่ยนเวลา",
  outButton: "ไม่ไปออนไซต์",

  // [TH-REVIEW] private answers.
  pickPrompt: (current: string | null) =>
    current ? `ตอนนี้ทีมอยู่ ${current} เลือกเวลาใหม่ได้เลย (เรียงจากเร็วไปช้า)` : "เลือกเวลาของทีมได้เลย (เรียงจากเร็วไปช้า)",
  pickPlaceholder: "เลือกเวลาที่ว่าง",
  slotOption: (clock: string, room: number) => `${clock} น. · ⏳ Waiting ${room}`,
  appendOption: "ต่อท้ายคิว (หลังทีมสุดท้าย)",
  moved: (clock: string, room: number, waitingId: string | null) => `ย้ายแล้ว ✅ เวลาใหม่ของทีม: **${clock} น.** · ห้อง ${waitingRoom(room, waitingId)}`,
  sameSlot: "ทีมอยู่เวลานี้อยู่แล้ว",
  taken: "เวลานี้มีทีมอื่นเลือกไปแล้ว กด 🕒 เปลี่ยนเวลา อีกครั้งเพื่อดูเวลาที่ว่างล่าสุด",
  past: "เวลานี้ใกล้ถึงหรือผ่านไปแล้ว กด 🕒 เปลี่ยนเวลา อีกครั้งเพื่อเลือกเวลาอื่น",
  stale: "ข้อมูลเปลี่ยนไปแล้ว กด 🕒 เปลี่ยนเวลา อีกครั้ง",
  notSet: "ยังไม่มีตารางรอบคัดเลือก ถามทีมงานได้เลย",
  over: "รอบคัดเลือกจบแล้ว",
  outConfirm: (clock: string | null) =>
    [
      "ยืนยันว่าทีมจะไม่ไป Demo Day ที่ CSII (ส. 12 ธ.ค.)?",
      clock ? `เวลารอบคัดเลือกของทีม (${clock} น.) จะถูกยกเลิก และคืนให้ทีมอื่น` : "ทีมจะไม่มีเวลารอบคัดเลือก",
      VIDEO_STILL_JUDGED,
      "เปลี่ยนใจทีหลังได้ โดยกด 🕒 เปลี่ยนเวลา",
    ].join("\n"),
  outConfirmButton: "ยืนยัน ไม่ไปออนไซต์",
  outDone: "บันทึกแล้ว ทีมไม่ไปออนไซต์ เวลาของทีมคืนให้ทีมอื่นแล้ว",

  /** Posted in the team's text channel for everyone in it; mentions never ping. */
  movedBy: (userId: string, clock: string, room: number, waitingId: string | null) =>
    `🕒 <@${userId}> ย้ายเวลารอบคัดเลือกเป็น ${clock} น. · ห้อง ${waitingRoom(room, waitingId)}`,
  outBy: (userId: string) => `🏠 <@${userId}> แจ้งว่าทีมไม่ไปออนไซต์ เวลารอบคัดเลือกของทีมคืนให้ทีมอื่นแล้ว`,

  // [TH-REVIEW] 5 minutes before the slot, in the team channel, pinging the team's students.
  reminder: (o: { pings: string; clock: string; room: number; waitingId: string | null }) =>
    `${o.pings}\n⏰ อีก 5 นาทีถึงคิวของทีม (${o.clock} น.) เข้าไปรอในห้อง ${waitingRoom(o.room, o.waitingId)} ได้เลย กรรมการจะดึงทีมเข้าห้องเอง`.trim(),

  // [TH-REVIEW] one line in a judge room's chat (students can't read it) when its queue changes.
  judgeIn: (clock: string, project: string, slot: number | null) =>
    `🕒 ${clock} น. ทีม **${escapeMarkdown(project)}**${slot === null ? "" : ` (แปลงที่ ${plot(slot)})`} ย้ายมาเวลานี้ในห้องนี้`,
  judgeOut: (clock: string, project: string, slot: number | null) =>
    `↩️ ${clock} น. ว่างแล้ว: ทีม **${escapeMarkdown(project)}**${slot === null ? "" : ` (แปลงที่ ${plot(slot)})`} ย้ายออก`,
  judgeOptOut: (clock: string, project: string, slot: number | null) =>
    `🏠 ${clock} น. ว่างแล้ว: ทีม **${escapeMarkdown(project)}**${slot === null ? "" : ` (แปลงที่ ${plot(slot)})`} ไม่ไปออนไซต์`,

  // Staff command (Host), in English like the other staff tools.
  postDescription: "Host: post (or update) each team's qualifier slot, with Change time and Not going onsite buttons",
  optPlot: "Only this team (plot number), to try it on one team first",
  posted: (o: { posted: number; updated: number; failed: number; skipped: number }) =>
    `Qualifier posts: ${o.posted} new (team pinged), ${o.updated} updated (no ping), ${o.failed} failed, ${o.skipped} skipped (no channel).`,
  noBoard: "No qualifier slots for this server's edition yet. Load the timetable first.",
  noSuchPlot: "No live team with that plot.",
} as const;
