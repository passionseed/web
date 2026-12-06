import { escapeMarkdown } from "discord.js";

import { ELEMENT_LABELS, type ElementKey } from "../../../../lib/elemental/core/index";
import { mentorClockLabel } from "../../../../lib/elemental/core/mentor";
import { qaClockLabel, type QaFeedSession } from "../../../../lib/elemental/core/qa";
import { oneLine } from "../legend";

/**
 * The owners' group Q&A posts (features/ownerqa.ts). Thai, no em dashes,
 * DRAFT until the Thai review ([TH-REVIEW]). Owners show by the credit name
 * they typed; never a person's name or contact. Students are told to join
 * with a nickname or as a guest; a staff member admits people from the Meet
 * waiting room.
 */

/** An owner's credit name, inert for Discord markdown and on one line. */
function owner(name: string): string {
  return escapeMarkdown(oneLine(name)) || "เจ้าของโจทย์";
}

// [TH-REVIEW] how to join, in every post.
export const JOIN_HOW = "เข้าด้วยชื่อเล่น หรือเข้าแบบผู้เยี่ยมชม (guest) ก็ได้ ทีมงานจะกดรับเข้าจากห้องรอ";

export const OWNER_QA = {
  // [TH-REVIEW] 09:00 on the day: the element's sessions that day. leadMinutes:
  // when the link goes out (10, or 5 with ELEMENTAL_QA_STUDENT_REMINDER on).
  dayPost(element: ElementKey | null, sessions: readonly QaFeedSession[], pageUrl: string, leadMinutes = 10): string {
    const head = element ? `**วันนี้มี Q&A กับเจ้าของโจทย์ธาตุ${ELEMENT_LABELS[element].th}**` : "**วันนี้มี Q&A กับ Mentor**";
    return [
      head,
      ...sessions.map((s) => `• ${qaClockLabel(s)} · ${owner(s.name)}`),
      "ทุกทีมเข้าได้ ไม่ต้องจอง ฟังและถามพร้อมกันบน Google Meet มีทีมงานอยู่ด้วยทุกครั้ง",
      `บอทจะส่งลิงก์ในช่องนี้ ${leadMinutes} นาทีก่อนเริ่ม`,
      JOIN_HOW,
      `ดูทุกช่วง: <${pageUrl}>`,
    ].join("\n");
  },

  // [TH-REVIEW] 10 minutes before: the Meet link.
  soonPost(s: QaFeedSession & { meetUrl: string }): string {
    return [
      `**Q&A กับ ${owner(s.name)} เริ่ม ${mentorClockLabel(s.startsAt)}** (${qaClockLabel(s)})`,
      `ลิงก์ Google Meet: <${s.meetUrl}>`,
      JOIN_HOW,
      "มีทีมงานอยู่ด้วยตลอด ถามได้เลย",
    ].join("\n");
  },

  // [TH-REVIEW] 5 minutes before (ELEMENTAL_QA_STUDENT_REMINDER on): who is
  // speaking, the time, the Meet link, how to join; the speaker's poster is
  // attached when the feed has one. minutesLeft <= 0: a late catch-up post
  // after the start (the bot was down), so it says it has started.
  nowPost(s: QaFeedSession & { meetUrl: string }, minutesLeft: number): string {
    const head =
      minutesLeft > 0
        ? `**อีก ${minutesLeft} นาทีจะเริ่ม Q&A กับ ${owner(s.name)}** (${qaClockLabel(s)})`
        : `**Q&A กับ ${owner(s.name)} เริ่มแล้ว เข้าได้เลย** (${qaClockLabel(s)})`;
    return [head, `ลิงก์ Google Meet: <${s.meetUrl}>`, JOIN_HOW, "มีทีมงานอยู่ด้วยตลอด ถามได้เลย"].join("\n");
  },
} as const;
