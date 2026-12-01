import { escapeMarkdown } from "discord.js";

import { ELEMENT_LABELS, type ElementKey } from "../../../../lib/elemental/core/index";
import { mentorTimeLabel, type MentorBookError } from "../../../../lib/elemental/core/mentor";
import { oneLine } from "../legend";

/**
 * /mentor, the booking menu, the team channel posts and the staff numbers
 * (HAC-104). Every Thai line is DRAFT and waits for the three-model Thai
 * review in the root AGENTS.md ([TH-REVIEW]). No student names: people show
 * only as Discord mentions; mentors by the name on their mentor profile.
 * No em dashes.
 */

/** A mentor's name, inert for Discord markdown and on one line. */
export function who(name: string): string {
  return escapeMarkdown(oneLine(name)) || "Mentor";
}

/** A booking's state in the team's list. */
function statusLine(status: "pending" | "confirmed", room: number | null): string {
  if (status === "pending") return "รอ Mentor ตอบรับ";
  return room ? `ตอบรับแล้ว ห้อง ${room}` : "ตอบรับแล้ว";
}

/** Where the talk happens: the voice room the mentor's acceptance gave, or staff will say. */
function roomLine(room: number | null): string {
  // [TH-REVIEW] where the call happens (the owner page shows "ห้อง Discord ที่ N").
  return room ? `ห้องคุย: ห้อง Discord ที่ ${room} คุยกันทั้งทีม` : "ห้องคุย: ทีมงานจะแจ้งห้องเสียงในช่องนี้ คุยกันทั้งทีม";
}

export const MENTOR = {
  // [TH-REVIEW] the slash command description (max 100 characters).
  description: "จองเวลาคุยกับเจ้าของโจทย์หรือ Mentor ให้ทั้งทีม",

  // [TH-REVIEW] the door's heading and the team's count.
  head: "**คุยกับ Mentor**",
  count: (confirmed: number) => `ทีมนี้มีนัดคุยที่ตอบรับแล้ว ${confirmed} นัด`,
  // [TH-REVIEW] the team's talks still to come.
  upcomingHead: "นัดของทีม:",
  upcoming: (slot: string, name: string, status: "pending" | "confirmed", room: number | null) =>
    `• ${mentorTimeLabel(slot)} กับ ${who(name)} · ${statusLine(status, room)}`,
  // [TH-REVIEW] how booking works, under the menus.
  how: "เลือกเวลาจากเมนูด้านล่าง บอทจะจองให้ทั้งทีม แล้วรอ Mentor ตอบรับ คุยกันทั้งทีมในห้องเสียงบน Discord ไม่มีการคุยตัวต่อตัว",
  // [TH-REVIEW] the team already holds the most talks it may hold at once.
  atLimit: (limit: number) => `ทีมนี้มีนัดที่รอคุยครบ ${limit} นัดแล้ว คุยให้จบสักนัดก่อน แล้วค่อยจองเพิ่ม`,
  // [TH-REVIEW] nothing open right now.
  none: "ตอนนี้ยังไม่มีเวลาว่าง เจ้าของโจทย์กับ Mentor กำลังเปิดเวลาเพิ่ม ลองใช้ /mentor อีกครั้งพรุ่งนี้",
  // [TH-REVIEW] the web page with every time.
  web: (url: string) => `ดูเวลาทั้งหมดบนเว็บ: <${url}>`,

  // [TH-REVIEW] menu placeholders: the team's element owner(s), then everyone else.
  ownerMenu: (element: ElementKey | null, n: number) =>
    `เจ้าของโจทย์ธาตุ${element ? ELEMENT_LABELS[element].th : "ของทีม"} (${n} ช่วงเวลา)`,
  otherMenu: (n: number) => `เจ้าของโจทย์และ Mentor คนอื่น (${n} ช่วงเวลา)`,
  // An option: "จ. 7 ธ.ค. 14:00 · Name" (Discord caps it at 100 characters).
  option: (slot: string, name: string) => `${mentorTimeLabel(slot)} · ${oneLine(name) || "Mentor"}`.slice(0, 100),
  optionDescription: (title: string, org: string) => [oneLine(title), oneLine(org)].filter(Boolean).join(" · ").slice(0, 100),

  // [TH-REVIEW] the booker's private answer after picking a time.
  booked: (slot: string, name: string) =>
    `จองเวลาคุยกับ ${who(name)} (${mentorTimeLabel(slot)}) ให้ทีมแล้ว รอ Mentor ตอบรับ แล้วบอทจะแจ้งในช่องทีม`,
  already: (slot: string, name: string) => `ทีมนี้จองคุยกับ ${who(name)} ${mentorTimeLabel(slot)} ไว้แล้ว`,
  // [TH-REVIEW] the team channel line after someone books (no ping).
  bookedPost: (userId: string, slot: string, name: string) =>
    `📅 <@${userId}> จองเวลาคุยกับ **${who(name)}** (${mentorTimeLabel(slot)}) ให้ทีมแล้ว รอ Mentor ตอบรับ`,

  // [TH-REVIEW] team channel: the mentor accepted.
  yesPost: (slot: string, name: string, room: number | null) =>
    [`✅ **${who(name)}** ตอบรับนัด ${mentorTimeLabel(slot)} แล้ว`, roomLine(room)].join("\n"),
  // [TH-REVIEW] team channel: the mentor can't make it; pick another time.
  noPost: (slot: string, name: string) => `${who(name)} ไม่สะดวกเวลา ${mentorTimeLabel(slot)} เลือกเวลาอื่นได้ด้วย /mentor`,
  // [TH-REVIEW] team channel: one hour before an accepted talk.
  remindPost: (slot: string, name: string, room: number | null) =>
    [
      `⏰ อีกไม่ถึง 1 ชั่วโมง ทีมนี้มีนัดคุยกับ **${who(name)}** ${mentorTimeLabel(slot)}`,
      roomLine(room),
      "เข้าห้องเสียงพร้อมทีม ถ้าทีมไม่สะดวก แจ้งทีมงานในช่องนี้ล่วงหน้า",
    ].join("\n"),
  // [TH-REVIEW] the 7 and 8 Dec 18:00 nudge, to teams with fewer than 2 accepted talks.
  nudgePost: (confirmed: number) =>
    `ทีมนี้มีนัดคุยที่ตอบรับแล้ว ${confirmed} นัด เจ้าของโจทย์และ Mentor เปิดเวลาให้จองถึงวันพุธ 9 ธ.ค. ใช้ /mentor ดูเวลาและจองให้ทีม`,

  // [TH-REVIEW] refusals.
  notTeamChannel: "ใช้ /mentor ได้เฉพาะในช่องของทีมคุณ",
  notTeamMember: "คุณไม่ได้อยู่ในทีมของช่องนี้",
  errors: {
    slot_taken: "เวลานี้มีทีมอื่นจองไปแล้ว ลองเลือกเวลาอื่น",
    mentor_limit: "ทีมนี้มีนัดกับคนนี้อยู่แล้ว เลือกคนอื่น หรือคุยนัดนี้ให้จบก่อน",
    team_limit: "ทีมนี้มีนัดที่รอคุยครบแล้ว คุยให้จบสักนัดก่อน แล้วค่อยจองเพิ่ม",
    team_busy: "ทีมนี้มีนัดอื่นเวลานี้แล้ว เลือกเวลาอื่น",
    bad_slot: "เวลานี้จองไม่ได้ ใช้ /mentor แล้วเลือกใหม่",
    no_team: "ยังไม่พบทีมของคุณบนเกาะ",
    not_team_channel: "ใช้ /mentor ได้เฉพาะในช่องของทีมคุณ",
    not_team_member: "คุณไม่ได้อยู่ในทีมของช่องนี้",
  } satisfies Record<MentorBookError, string>,
} as const;

/** Staff numbers for /el totals (English and numbers: staff only). */
export const MENTOR_STAFF = {
  head: "**Mentor talks**",
  line: (x: { confirmed: number; perTeam: string; twoPlus: number; teams: number; sharePct: number }) =>
    `accepted ${x.confirmed} (${x.perTeam} per team) · teams with 2+: ${x.twoPlus}/${x.teams} (${x.sharePct}%)`,
  spread: (x: { zero: number; one: number; twoPlus: number }) => `teams by accepted talks: 0 → ${x.zero} · 1 → ${x.one} · 2+ → ${x.twoPlus}`,
  pipeline: (x: { pending: number; cancelled: number; cancelPct: number; mentors: number; openSlots: number }) =>
    `waiting for the mentor ${x.pending} · cancelled ${x.cancelled} (${x.cancelPct}% of bookings) · mentors ${x.mentors} · open times ${x.openSlots}`,
  unavailable: "Mentor talks: not available (has the mentor door migration been applied?)",
} as const;
