import { escapeMarkdown } from "discord.js";

import { ELEMENT_LABELS } from "../../../../lib/elemental/core";
import type { ElementKey } from "../roles";

/**
 * /team create, the Accept/Decline invites and the team channel welcome.
 * Functional placeholders only: every Thai line waits for a native review
 * before the event ([TH-REVIEW]). No names: people appear only as Discord
 * mentions, projects only by the name the team typed (already PII-checked).
 */

function el(element: ElementKey): string {
  return ELEMENT_LABELS[element]?.th ?? element;
}

/** Slot as shown on the island tag and the channel name: 07, 123. */
export function plot(slot: number): string {
  return String(slot).padStart(2, "0");
}

/** A project name typed by students, made inert for Discord markdown. */
export function project(name: string): string {
  return escapeMarkdown(name);
}

export const COPY = {
  // [TH-REVIEW] slash command descriptions (Discord shows these in the picker).
  commandDescription: "ทีมของคุณในกิจกรรม Elemental",
  createDescription: "ตั้งทีม: ชื่อโปรเจกต์ ธาตุหลัก และเพื่อนร่วมทีม 1-4 คน",
  // [TH-REVIEW] the /team invites subcommand.
  invitesDescription: "ดูคำชวนเข้าทีมที่ส่งถึงคุณ แล้วกดตอบรับหรือปฏิเสธ",

  // [TH-REVIEW] the project-name form.
  modalTitle: "ตั้งทีมใหม่",
  modalTitleRetry: "แก้ชื่อโปรเจกต์",
  nameLabel: "ชื่อโปรเจกต์ (2-60 ตัวอักษร)",
  // [TH-REVIEW] placeholder inside the field: what to type, not marketing.
  namePlaceholder: "ชื่อโปรเจกต์ของทีม ไม่ใส่ชื่อจริงหรือช่องทางติดต่อ",

  // [TH-REVIEW] the create window (settings.team_create_opens_at / closes_at).
  notOpenYet: "ยังไม่เปิดให้ตั้งทีม รอประกาศจากทีมงานใน #news",
  closed: "ปิดรับการตั้งทีมแล้ว ถ้ายังไม่มีทีม ใช้ /report แจ้งทีมงาน",

  // [TH-REVIEW] the name failed a check; the person re-opens the form. Never echoes the text.
  nameLength: "ชื่อโปรเจกต์ต้องยาว 2-60 ตัวอักษร กดปุ่มด้านล่างเพื่อแก้",
  namePii: "ช่อง \"ชื่อโปรเจกต์\" ห้ามมีอีเมล ลิงก์ เบอร์โทร หรือไอดีโซเชียล กดปุ่มด้านล่างเพื่อแก้",
  retryButton: "แก้ชื่อโปรเจกต์",

  // [TH-REVIEW] the draft panel after the form: pick element and teammates.
  draft: (name: string, element: ElementKey | null, invitees: readonly string[]) =>
    [
      `โปรเจกต์: **${project(name)}**`,
      `ธาตุหลัก: ${element ? el(element) : "ยังไม่เลือก"}`,
      `เพื่อนร่วมทีม: ${invitees.length ? invitees.map((id) => `<@${id}>`).join(" ") : "ยังไม่เลือก"} (1-4 คน)`,
      "เลือกให้ครบแล้วกด \"ส่งคำชวน\" จากนั้นบอกเพื่อนให้พิมพ์ /team invites เพื่อตอบรับ",
    ].join("\n"),
  elementOption: (element: ElementKey) => `${el(element)} (${ELEMENT_LABELS[element]?.en ?? element})`,
  elementPlaceholder: "เลือกธาตุหลักของทีม",
  membersPlaceholder: "เลือกเพื่อนร่วมทีม 1-4 คน",
  createButton: "ส่งคำชวน",
  draftGone: "ฟอร์มนี้หมดเวลาแล้ว เริ่มใหม่ด้วย /team create",
  needElement: "เลือกธาตุหลักก่อน",
  teamSize: "ทีมต้องมีเพื่อนร่วมทีม 1-4 คน (รวมคุณเป็น 2-5 คน)",
  noBots: "เลือกได้เฉพาะเพื่อนร่วมทีม ไม่ใช่บอท",

  // [TH-REVIEW] after the team is created (pending until one teammate accepts). Private to the creator.
  created: (o: { name: string; invitees: readonly string[] }) =>
    `ส่งคำชวนเข้าทีม **${project(o.name)}** แล้ว บอกเพื่อน (${o.invitees
      .map((id) => `<@${id}>`)
      .join(" ")}) ให้พิมพ์ /team invites แล้วกดตอบรับภายใน 24 ชั่วโมง มีแค่คนที่ถูกชวนที่เห็นคำชวนนี้ พอมีเพื่อนกดตอบรับอย่างน้อย 1 คน บอทจะเปิดห้องทีมให้`,

  // /team invites: a private list only the invitee sees, never a channel post.
  // Reviewed 2026-12-01 by Gemini and Codex (Cursor is off on CSII); what both flagged is applied.
  invitesHeader: "คำชวนเข้าทีมที่ส่งถึงคุณ (มีแค่คุณที่เห็น):",
  inviteLine: (o: { n: number | null; creatorId: string | null; name: string; element: ElementKey; expiresAt: number | null }) =>
    `${o.n === null ? "" : `${o.n}. `}${o.creatorId ? `<@${o.creatorId}> ชวนคุณเข้าทีม` : "คำชวนเข้าทีม"} **${project(o.name)}** (ธาตุ${el(o.element)})${
      o.expiresAt === null ? "" : ` หมดอายุ <t:${o.expiresAt}:R>`
    }`,
  noInvites: "ตอนนี้ยังไม่มีคำชวนเข้าทีมถึงคุณ",
  acceptButton: "ตอบรับ",
  declineButton: "ปฏิเสธ",
  inviteClosed: "คำชวนนี้ปิดแล้ว",
  notYours: "ปุ่มนี้สำหรับคนที่ถูกชวนเท่านั้น",

  // [TH-REVIEW] ephemeral answers to the invitee.
  activated: (slot: number) => `ทีมเริ่มแล้ว! แปลงที่ ${plot(slot)} บอทกำลังเปิดห้องทีม อีกสักครู่จะเห็นห้องใหม่`,
  joined: (slot: number | null) => (slot ? `เข้าทีมแล้ว (แปลงที่ ${plot(slot)}) ห้องทีมจะเปิดให้คุณในอีกสักครู่` : "เข้าทีมแล้ว"),
  acceptedWaiting: "ยอมรับแล้ว รอเพื่อนอีกคนกดยอมรับ",
  declined: "ปฏิเสธคำชวนแล้ว",

  // [TH-REVIEW] the pinned welcome in the new team channel. One word for the
  // board ("บอร์ด"): the bot makes each team's board, links it, and pins it as
  // "ไวท์บอร์ดของทีม" (copy/canvas.ts pinPost), so there is no /canvas link step.
  // canvasLink: team boards are off (ELEMENTAL_TEAM_BOARDS=off), so the team
  // makes a canvas on its element board and links it, as before.
  welcome: (o: { slot: number; element: ElementKey; project: string; memberIds: readonly string[]; canvasLink?: boolean }) =>
    [
      `${o.memberIds.map((id) => `<@${id}>`).join(" ")}`,
      `ยินดีต้อนรับสู่แปลงที่ **${plot(o.slot)}** (ธาตุ${el(o.element)}) โปรเจกต์ **${project(o.project)}**`,
      o.canvasLink
        ? "1. ล็อกอิน passionseed.org ด้วย Discord เปิดบอร์ดธาตุของทีม สร้างแคนวาสโปรเจกต์ แล้วคัดลอกลิงก์แคนวาสมาใช้กับ /canvas link ในห้องนี้"
        : "1. เปิดบอร์ดของทีมจากข้อความ **ไวท์บอร์ดของทีม** ที่ปักหมุดไว้ในห้องนี้",
      "2. ทุกครั้งที่ให้คนจริงลองใช้ พิมพ์ /tester ในห้องนี้ โน้ตจะขึ้นบนบอร์ดให้เอง (รีโหลดหน้าบอร์ดถึงจะเห็น)",
      "3. เช็กอินทุกวัน: วันไหนแก้บอร์ดของทีม หรือบันทึกคนด้วย /tester ก็นับให้เอง ไม่ได้ทำทั้งสองอย่างก็พิมพ์ /checkin ในห้องนี้",
    ].join("\n"),

  // [TH-REVIEW] a Host, Helper, Mentor, Judge or Safety member tried to make or join a team.
  staffNoTeam: "ทีมงานตั้งทีมหรือเข้าร่วมทีมนักเรียนไม่ได้ ทีมมีแค่นักเรียน",

  /** Discord audit-log reason (staff only, English is fine). */
  auditReason: (slot: number) => `Elemental team plot ${plot(slot)}`,
  // Staff only (English is fine): an element's team categories are all full.
  categoryFull: (element: ElementKey) =>
    `Team rooms for ${el(element)} (${element}) can't be made: every category for this element is full (Discord allows 50 channels per category). ` +
    "Make a new category with the same permissions as the element's first one, then append its id to " +
    `elemental_settings.element_category_ids.${element}. Waiting teams get their rooms within 3 minutes after that.`,
} as const;

/**
 * SQL refusals (el:<code>) to what the person sees. A code that carries a
 * Discord id in DETAIL gets the mention; the id is never logged.
 */
// [TH-REVIEW] every line below.
export const TEAM_ERRORS: Record<string, string | ((detail?: string) => string)> = {
  team_create_closed: COPY.closed,
  bad_project_name: COPY.nameLength,
  pii: COPY.namePii,
  bad_element: COPY.needElement,
  team_size: COPY.teamSize,
  // [TH-REVIEW] not a member yet: connect Discord on the seat page first.
  not_claimed: "ไปกดปุ่ม \"เข้า Discord ด้วยบัญชีของเรา\" ในหน้าที่นั่งของคุณบน passionseed.org ก่อน (ลิงก์อยู่ในอีเมลยืนยันการสมัคร) แล้วค่อยมาตั้งทีม",
  already_teamed: "คุณอยู่ในทีมแล้ว",
  // [TH-REVIEW] a friend has not connected Discord on their seat page yet.
  invitee_not_claimed: (id) =>
    id ? `<@${id}> ยังไม่ได้เชื่อม Discord ในหน้าที่นั่งบนเว็บ` : "เพื่อนบางคนยังไม่ได้เชื่อม Discord ในหน้าที่นั่งบนเว็บ",
  invitee_teamed: (id) => (id ? `<@${id}> อยู่ในทีมอื่นแล้ว` : "เพื่อนบางคนอยู่ในทีมอื่นแล้ว"),
  team_not_found: COPY.inviteClosed,
  team_archived: "ทีมนี้ถูกยกเลิกแล้ว",
  invite_not_found: COPY.notYours,
  invite_closed: COPY.inviteClosed,
  invite_expired: "คำชวนนี้หมดเวลาแล้ว (24 ชั่วโมง) ขอให้เพื่อนชวนใหม่",
  team_full: "ทีมนี้ครบ 5 คนแล้ว",
  island_full: "เกาะเต็มแล้ว แจ้งทีมงานด้วย /report",
  staff_member: (id) => (id ? `<@${id}> เป็นทีมงาน อยู่ในทีมนักเรียนไม่ได้` : COPY.staffNoTeam),
  roles_unavailable: "ตรวจบทบาทใน Discord ไม่สำเร็จ ลองอีกครั้งในอีกสักครู่",
};

export function teamErrorText(code: string, detail?: string): string | null {
  const entry = TEAM_ERRORS[code];
  if (entry === undefined) return null;
  return typeof entry === "function" ? entry(detail) : entry;
}
