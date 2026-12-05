import { ELEMENT_LABELS, isElementKey } from "@/lib/elemental/core/elements";
import {
  MENTOR_DAYS,
  mentorClockLabel,
  mentorDayLabel,
  mentorDayOf,
  slotKey,
  type MentorBookError,
  type MentorDoor,
  type MentorDoorMentor,
  type MentorDoorSlot,
} from "@/lib/elemental/core/mentor";

/**
 * The web mentor door (/hackathon/elemental/mentors, HAC-104): the same open
 * times and booking as /mentor in a team's Discord channel, for a signed-in
 * paid student, so a "one next step" home can link here. Pure: copy and
 * grouping shared by the page, the API route and the tests.
 *
 * Copy is Thai first and DRAFT until the three-model Thai review in the root
 * AGENTS.md. No em dashes.
 */

export const DOOR_COPY = {
  title: "คุยกับ Mentor",
  // DRAFT: the one-line why, under the title.
  lead: "จองเวลาคุยกับเจ้าของโจทย์หรือ Mentor ให้ทั้งทีม ครั้งละ 30 นาที ช่วง 6 ถึง 9 ธ.ค. คุยกันทั้งทีมในห้องเสียงบน Discord ไม่มีการคุยตัวต่อตัว",
  count: (n: number) => `ทีมคุณมีนัดคุยที่ตอบรับแล้ว ${n} นัด`,
  upcomingHead: "นัดของทีม",
  pending: "รอ Mentor ตอบรับ",
  confirmed: (room: number | null) => (room ? `ตอบรับแล้ว ห้อง Discord ที่ ${room}` : "ตอบรับแล้ว"),
  atLimit: (limit: number) => `ทีมคุณมีนัดที่รอคุยครบ ${limit} นัดแล้ว คุยให้จบสักนัดก่อน แล้วค่อยจองเพิ่ม`,
  none: "ตอนนี้ยังไม่มีเวลาว่าง เจ้าของโจทย์กับ Mentor กำลังเปิดเวลาเพิ่ม กลับมาดูใหม่พรุ่งนี้",
  ownerHead: (elementTh: string | null) => (elementTh ? `เจ้าของโจทย์ธาตุ${elementTh}` : "เจ้าของโจทย์ธาตุของทีม"),
  otherHead: "เจ้าของโจทย์และ Mentor คนอื่น",
  book: "จองเวลานี้",
  booking: "กำลังจอง",
  booked: (when: string, name: string) => `จองเวลาคุยกับ ${name} (${when}) ให้ทีมแล้ว รอ Mentor ตอบรับ แล้วบอทจะแจ้งในช่องทีมบน Discord`,
  already: (when: string, name: string) => `ทีมคุณจองคุยกับ ${name} ${when} ไว้แล้ว`,
  discordHint: "ในช่องทีมบน Discord พิมพ์ /mentor ก็จองได้เหมือนกัน",
  // Signed out, or no door yet.
  signInTitle: "เข้าสู่ระบบก่อน",
  signIn: "เข้าสู่ระบบด้วยบัญชีที่เชื่อม Discord ไว้ในหน้าที่นั่งของคุณ เพื่อดูเวลาว่างและนัดของทีม",
  signInButton: "เข้าสู่ระบบ",
  noSignup: "บัญชีนี้ยังไม่ได้เชื่อมกับการสมัคร Elemental เปิดลิงก์หน้าที่นั่งในอีเมลยืนยันการสมัคร แล้วกดเชื่อม Discord",
  notPaid: "การสมัครของบัญชีนี้ยังไม่ได้ยืนยันการชำระเงิน เปิดหน้าที่นั่งของคุณเพื่อดูสถานะ",
  noTeam: "ยังไม่พบทีมของคุณบนเกาะ ทีมงานกำลังจัดทีมขึ้นเกาะ ถ้าเกินวันเปิดงานแล้วยังไม่เห็น ทักทีมงานใน Discord",
  unavailable: "โหลดเวลาไม่สำเร็จ ลองรีเฟรชอีกครั้ง",
  errors: {
    slot_taken: "เวลานี้มีทีมอื่นจองไปแล้ว ลองเลือกเวลาอื่น",
    mentor_limit: "ทีมคุณมีนัดกับคนนี้อยู่แล้ว เลือกคนอื่น หรือคุยนัดนี้ให้จบก่อน",
    team_limit: "ทีมคุณมีนัดที่รอคุยครบแล้ว คุยให้จบสักนัดก่อน แล้วค่อยจองเพิ่ม",
    team_busy: "ทีมคุณมีนัดอื่นเวลานี้แล้ว เลือกเวลาอื่น",
    bad_slot: "เวลานี้จองไม่ได้ รีเฟรชแล้วเลือกใหม่",
    no_team: "ยังไม่พบทีมของคุณบนเกาะ",
    not_team_channel: "ยังไม่พบทีมของคุณบนเกาะ",
    not_team_member: "ยังไม่พบทีมของคุณบนเกาะ",
  } satisfies Record<MentorBookError, string>,
  failed: "จองไม่สำเร็จ ลองอีกครั้ง",
  signedOut: "เข้าสู่ระบบใหม่อีกครั้ง",
} as const;

/**
 * The owners' group Q&A on the same page (Big, 2026-12-01): every session,
 * the team's element first. Nobody books; the Meet link shows from 10
 * minutes before to the end, for a signed-in student. A staff member admits
 * people from the Meet waiting room. No em dashes.
 */
export const QA_COPY = {
  head: "Q&A กับเจ้าของโจทย์",
  lead: "เจ้าของโจทย์เปิดช่วงถามตอบออนไลน์ ทุกทีมเข้าได้ ไม่ต้องจอง ฟังและถามพร้อมกันบน Google Meet มีทีมงานอยู่ด้วยทุกครั้ง",
  joinHow: "เข้าด้วยชื่อเล่น หรือเข้าแบบผู้เยี่ยมชม (guest) ก็ได้ ทีมงานจะกดรับเข้าจากห้องรอ",
  ownElement: "ธาตุของทีม",
  join: "เข้า Google Meet",
  linkLater: "ลิงก์จะขึ้นที่นี่ 10 นาทีก่อนเริ่ม และในช่องทีมบน Discord",
  linkSoon: "ทีมงานกำลังใส่ลิงก์ รีเฟรชอีกครั้งในอีกสักครู่",
  signInForLink: "เข้าสู่ระบบเพื่อดูลิงก์",
  studentsOnly: "ลิงก์สำหรับผู้เข้าแข่งขันที่ชำระเงินแล้ว",
  linkOnDiscord: "ดูลิงก์ได้ในช่องทีมบน Discord 10 นาทีก่อนเริ่ม",
  ended: "จบแล้ว",
  none: "ยังไม่มีช่วง Q&A เจ้าของโจทย์กำลังเลือกเวลา",
  unavailable: "โหลดตาราง Q&A ไม่สำเร็จ ลองรีเฟรชอีกครั้ง",
} as const;

export function elementTh(element: string | null): string | null {
  return isElementKey(element) ? ELEMENT_LABELS[element].th : null;
}

export type DoorSlotView = { key: string; mentorId: string; slot: string; time: string };
export type DoorDayView = { day: string; label: string; slots: DoorSlotView[] };
export type DoorMentorView = MentorDoorMentor & {
  days: DoorDayView[];
  /** From the mentor's profile (loadMentorCards), when they added one. */
  photoUrl?: string | null;
  bio?: string;
};

/** Slots grouped by mentor, then by Bangkok day; mentors in the door's order (owners first). */
export function groupDoor(door: Pick<MentorDoor, "mentors" | "slots">): { owners: DoorMentorView[]; others: DoorMentorView[] } {
  const byMentor = new Map<string, MentorDoorSlot[]>();
  for (const s of door.slots) byMentor.set(s.mentorId, [...(byMentor.get(s.mentorId) ?? []), s]);
  const views: DoorMentorView[] = door.mentors
    .filter((m) => byMentor.has(m.mentorId))
    .map((m) => {
      const slots = [...(byMentor.get(m.mentorId) ?? [])].sort((a, b) => a.slot.localeCompare(b.slot));
      const days = MENTOR_DAYS.map((day) => ({
        day,
        label: mentorDayLabel(day),
        slots: slots
          .filter((s) => mentorDayOf(s.slot) === day)
          .map((s) => ({ key: slotKey(s.mentorId, s.slot), mentorId: s.mentorId, slot: s.slot, time: mentorClockLabel(s.slot) })),
      })).filter((d) => d.slots.length > 0);
      return { ...m, days };
    });
  return { owners: views.filter((v) => v.owner), others: views.filter((v) => !v.owner) };
}

/**
 * How a mentor sees the team behind an Elemental booking (owner page, invite
 * email): "ทีม 07 · ธาตุไฟ · <project>". The project name is what the team
 * typed, already checked for contacts by the island. Never a student.
 */
export function bookingTeamLabel(team: { slot: number | null; element: string | null; projectName: string }): string {
  const element = elementTh(team.element);
  const parts = [
    team.slot ? `ทีม ${String(team.slot).padStart(2, "0")}` : "ทีม",
    element ? `ธาตุ${element}` : null,
    team.projectName.trim() || null,
  ];
  return parts.filter(Boolean).join(" · ");
}
