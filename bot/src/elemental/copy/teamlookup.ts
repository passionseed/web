import { ELEMENT_LABELS, type ElementKey } from "../../../../lib/elemental/core/index";
import { mentorTimeLabel } from "../../../../lib/elemental/core/mentor";
import { who } from "./mentor";
import { plot, project } from "./teams";

/**
 * "ทีมของคนนี้", the staff right-click lookup (features/teamlookup.ts). Every
 * Thai line is DRAFT and waits for the Thai review in the root AGENTS.md
 * ([TH-REVIEW]). No student names: people show only as Discord mentions
 * (which never ping), projects by the name the team typed, mentors by the
 * name on their mentor profile. No em dashes.
 */

const unix = (iso: string) => Math.floor(Date.parse(iso) / 1000);

export const TEAM_LOOKUP = {
  // [TH-REVIEW] the target is a bot.
  bot: "นี่คือบอท ไม่มีทีม",
  // [TH-REVIEW] the target never connected Discord to a seat in this event.
  notClaimed: (userId: string) => `<@${userId}> ยังไม่ได้เชื่อม Discord กับที่นั่งในกิจกรรมนี้ เลยยังไม่มีทีม`,
  // [TH-REVIEW] the target is staff.
  staff: (userId: string) => `<@${userId}> เป็นทีมงาน ไม่ได้อยู่ในทีมไหน`,
  // [TH-REVIEW] the target is a student without a team yet.
  noTeam: (userId: string) => `<@${userId}> ยังไม่มีทีม`,

  // [TH-REVIEW] heading: plot number, project name, element.
  head: (slot: number | null, name: string, element: ElementKey | null) =>
    `**${slot === null ? "ทีม" : `ทีม ${plot(slot)}`} · ${project(name)}**${element ? ` (ธาตุ${ELEMENT_LABELS[element].th})` : ""}`,
  // [TH-REVIEW] the team's text channel and voice room.
  rooms: (channelId: string | null, voiceId: string | null) =>
    `ห้องแชต ${channelId ? `<#${channelId}>` : "ยังไม่มี"} · ห้องเสียง ${voiceId ? `<#${voiceId}>` : "ยังไม่มี"}`,
  // [TH-REVIEW] members, as mentions only.
  members: (ids: readonly string[]) => `สมาชิก ${ids.length} คน: ${ids.map((id) => `<@${id}>`).join(" ") || "-"}`,
  // [TH-REVIEW] mentor talks the mentor accepted, all time.
  mentorAccepted: (n: number) => `นัด Mentor ที่ตอบรับแล้ว ${n} นัด`,
  // [TH-REVIEW] the next talk still to come.
  mentorNext: (slot: string, name: string, status: "pending" | "confirmed", room: number | null) =>
    `นัดถัดไป: ${mentorTimeLabel(slot)} กับ ${who(name)} · ${
      status === "pending" ? "รอ Mentor ตอบรับ" : room ? `ตอบรับแล้ว ห้อง ${room}` : "ตอบรับแล้ว"
    }`,
  // [TH-REVIEW] no talk to come.
  mentorNone: "นัดถัดไป: ยังไม่มี",
  // [TH-REVIEW] counted tester entries out of the cap.
  testers: (n: number, cap: number) => `บันทึกผู้ทดสอบที่นับแล้ว ${n}/${cap}`,
  // [TH-REVIEW] the last save on the team's board.
  boardEdited: (iso: string) => `แก้บอร์ดล่าสุด <t:${unix(iso)}:R>`,
  // [TH-REVIEW] nobody saved the team's board yet.
  boardNever: "ยังไม่มีการแก้บอร์ด",
  // [TH-REVIEW] hand-in status.
  handedIn: (iso: string, late: boolean) => `ส่งงานแล้ว <t:${unix(iso)}:f>${late ? " (ส่งช้า)" : ""}`,
  // [TH-REVIEW] not handed in yet.
  notHandedIn: "ยังไม่ส่งงาน",
  // [TH-REVIEW] the staff page with every team's board, filtered to this element.
  boards: (url: string) => `บอร์ดทุกทีม: <${url}>`,
} as const;
