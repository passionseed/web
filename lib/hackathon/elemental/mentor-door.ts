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

/**
 * A talk the mentor has not answered this many minutes before it starts is
 * cancelled by the system, so the team is not left waiting and can book again.
 */
export const UNANSWERED_CUTOFF_MINUTES = 20;

/** The reason the mentor and staff read on a talk the system cancelled. */
export const AUTO_CANCEL_REASON = `Mentor ไม่ได้ตอบรับก่อนเวลานัด ${UNANSWERED_CUTOFF_MINUTES} นาที ระบบยกเลิกนัดให้อัตโนมัติ`;

/** When an unanswered talk at `slot` gets cancelled: the instant, ISO. */
export function answerDeadline(slot: string): string {
  return new Date(new Date(slot).getTime() - UNANSWERED_CUTOFF_MINUTES * 60_000).toISOString();
}

export const DOOR_COPY = {
  title: "คุยกับ Mentor",
  // DRAFT: the one-line why, under the title.
  lead: "จองเวลาคุยกับเจ้าของโจทย์หรือ Mentor ให้ทั้งทีม ครั้งละ 30 นาที ช่วง 6 ถึง 9 ธ.ค. คุยกันทั้งทีมในห้องเสียงบน Discord ไม่มีการคุยตัวต่อตัว",
  count: (n: number) => `ทีมคุณมีนัดคุยที่ตอบรับแล้ว ${n} นัด`,
  upcomingHead: "นัดของทีม",
  pending: "รอ Mentor ตอบรับ",
  confirmed: (room: number | null) => (room ? `ตอบรับแล้ว ห้อง Discord ที่ ${room}` : "ตอบรับแล้ว"),
  // One talk at a time since 20261206040000; the plural line stays for a limit set higher again.
  atLimit: (limit: number) =>
    limit <= 1 ? "ทีมคุณมีนัดที่รอคุยอยู่ 1 นัด จองได้ทีละนัด คุยนัดนี้ให้จบหรือยกเลิกก่อน แล้วค่อยจองนัดใหม่" : `ทีมคุณมีนัดที่รอคุยครบ ${limit} นัดแล้ว คุยให้จบสักนัดก่อน แล้วค่อยจองเพิ่ม`,
  none: "ตอนนี้ยังไม่มีเวลาว่าง เจ้าของโจทย์กับ Mentor กำลังเปิดเวลาเพิ่ม กลับมาดูใหม่พรุ่งนี้",
  ownerHead: (elementTh: string | null) => (elementTh ? `เจ้าของโจทย์ธาตุ${elementTh}` : "เจ้าของโจทย์ธาตุของทีม"),
  otherHead: "Mentor",
  // DRAFT: the gallery (pick a person first, then a time).
  galleryLead: "เลือกคนที่อยากคุยก่อน แล้วค่อยเลือกเวลา",
  openCount: (n: number) => `ว่าง ${n} ช่วง`,
  busy: "คิวแน่น",
  full: "คิวเต็ม",
  fullNote: "เวลาของคนนี้ถูกจองครบแล้ว",
  see: "ดูเวลาและจอง",
  backToAll: "Mentor ทั้งหมด",
  pickTime: "เลือกเวลา",
  ownerTag: "เจ้าของโจทย์",
  linkLabel: { instagram: "Instagram", linkedin: "LinkedIn", website: "เว็บไซต์" },
  // DRAFT: what the team wants to talk about, asked with every web booking; the mentor reads it on their bookings.
  topicLabel: "ทีมอยากปรึกษา Mentor เรื่องอะไร",
  topicHint: "เขียนสั้น ๆ ให้ Mentor เตรียมตัวก่อนคุย เช่น ติดตรงไหน หรืออยากได้ความเห็นเรื่องอะไร",
  topicPlaceholder: "เช่น อยากให้ช่วยดูว่าปัญหาที่เลือกแคบพอหรือยัง",
  topicMissing: "เขียนเรื่องที่อยากปรึกษาก่อน แล้วค่อยกดจอง",
  topicCount: (n: number, max: number) => `${n}/${max} ตัวอักษร`,
  book: "จองเวลานี้",
  booking: "กำลังจอง",
  booked: (when: string, name: string) => `จองเวลาคุยกับ ${name} (${when}) ให้ทีมแล้ว รอ Mentor ตอบรับ แล้วบอทจะแจ้งในช่องทีมบน Discord`,
  already: (when: string, name: string) => `ทีมคุณจองคุยกับ ${name} ${when} ไว้แล้ว`,
  // DRAFT: the team's talk drawn as a ticket.
  ticketTag: "บัตรนัดคุย",
  ticketWith: "คุยกับ",
  ticketDay: "วัน",
  ticketTime: "เวลา",
  ticketLength: "30 นาที",
  ticketWhere: "ทั้งทีม ในห้องเสียงบน Discord",
  ticketRoom: "ห้อง Discord",
  ticketRoomWait: "ได้ห้องเมื่อ Mentor ตอบรับ",
  ticketPending: "รอ Mentor ตอบรับ",
  ticketConfirmed: "ตอบรับแล้ว",
  // DRAFT: an unanswered talk is cancelled by the system before it starts.
  ticketAutoCancel: (clock: string) => `ถ้า Mentor ยังไม่ตอบรับถึง ${clock} น. ระบบจะยกเลิกนัดนี้ให้ แล้วทีมจองเวลาใหม่ได้`,
  // DRAFT: a team cancels its own talk before it starts.
  cancel: "ยกเลิกนัดนี้",
  cancelAsk: (when: string, name: string) => `ยกเลิกนัดคุยกับ ${name} (${when}) ของทั้งทีมใช่ไหม`,
  cancelYes: "ยืนยันยกเลิก",
  cancelNo: "เก็บนัดไว้",
  cancelling: "กำลังยกเลิก",
  cancelled: (when: string, name: string) => `ยกเลิกนัดคุยกับ ${name} (${when}) แล้ว ทีมจองเวลาใหม่ได้`,
  cancelGone: "ไม่พบนัดนี้แล้ว อาจถูกยกเลิกไปก่อนหน้านี้ ลองรีเฟรช",
  cancelFailed: "ยกเลิกไม่สำเร็จ ลองอีกครั้ง",
  cancelStarted: "นัดนี้ถึงเวลาแล้ว ยกเลิกไม่ได้ ถ้าทีมเข้าไม่ได้ แจ้งทีมงานในช่องทีมบน Discord",
  discordHint: "ในช่องทีมบน Discord พิมพ์ /mentor ก็จองได้เหมือนกัน",
  // Signed out, or no door yet.
  signInTitle: "เข้าสู่ระบบก่อน",
  signIn: "เข้าสู่ระบบด้วยบัญชีที่เชื่อม Discord ไว้ในหน้าที่นั่งของคุณ เพื่อดูเวลาว่างและนัดของทีม",
  signInButton: "เข้าสู่ระบบ",
  noSignup: "บัญชีนี้ยังไม่ได้เชื่อมกับการสมัคร Elemental เปิดลิงก์หน้าที่นั่งในอีเมลยืนยันการสมัคร แล้วกดเชื่อม Discord",
  notPaid: "การสมัครของบัญชีนี้ยังไม่ได้ยืนยันการชำระเงิน เปิดหน้าที่นั่งของคุณเพื่อดูสถานะ",
  noTeam: "ยังไม่พบทีมของคุณบนเกาะ ทีมงานกำลังจัดทีมขึ้นเกาะ ถ้าเกินวันเปิดงานแล้วยังไม่เห็น ทักทีมงานใน Discord",
  // DRAFT: which step is missing when a paid account has no island team (noTeamStep). noTeam stays the fallback.
  noDiscord: "ยังไม่ได้เชื่อม Discord กับที่นั่งของคุณ เปิดหน้าหลักแล้วกดเชื่อม Discord หลังจากนั้นทีมจะขึ้นเกาะภายใน 30 นาที แล้วกลับมาจองได้ที่นี่",
  noWebTeam: "คุณยังไม่มีทีม การจองเป็นของทั้งทีม ตั้งทีมหรือใส่รหัสทีมของเพื่อนในหน้าหลักก่อน ถ้ารอทีมงานจับทีมให้ ทักทีมงานใน Discord",
  teamOnTheWay: "ทีมของคุณกำลังขึ้นเกาะ ใช้เวลาไม่เกิน 30 นาที ลองรีเฟรชอีกครั้ง ถ้าเกินแล้วยังไม่ขึ้น ทักทีมงานใน Discord",
  homeButton: "ไปหน้าหลักของคุณ",
  unavailable: "โหลดเวลาไม่สำเร็จ ลองรีเฟรชอีกครั้ง",
  errors: {
    slot_taken: "เวลานี้มีทีมอื่นจองไปแล้ว ลองเลือกเวลาอื่น",
    mentor_limit: "ทีมคุณมีนัดกับคนนี้อยู่แล้ว เลือกคนอื่น หรือคุยนัดนี้ให้จบก่อน",
    team_limit: "ทีมคุณมีนัดที่รอคุยอยู่แล้ว จองได้ทีละนัด คุยนัดนี้ให้จบหรือยกเลิกก่อน แล้วค่อยจองนัดใหม่",
    team_busy: "ทีมคุณมีนัดอื่นเวลานี้แล้ว เลือกเวลาอื่น",
    bad_slot: "เวลานี้จองไม่ได้ รีเฟรชแล้วเลือกใหม่",
    no_team: "ยังไม่พบทีมของคุณบนเกาะ",
    not_team_channel: "ยังไม่พบทีมของคุณบนเกาะ",
    not_team_member: "ยังไม่พบทีมของคุณบนเกาะ",
  } satisfies Record<MentorBookError, string>,
  failed: "จองไม่สำเร็จ ลองอีกครั้ง",
  signedOut: "เข้าสู่ระบบใหม่อีกครั้ง",
} as const;

/** The longest topic a team can send with a booking. */
export const TOPIC_MAX = 300;

/**
 * What the team typed about their talk, ready to store: trimmed, runs of
 * blank lines closed up, cut to TOPIC_MAX. null when it is not text or empty.
 */
export function cleanTopic(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const text = raw
    .replace(/\r\n?/g, "\n")
    .replace(/[^\S\n]+/g, " ")
    .replace(/ ?\n ?/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  return text ? Array.from(text).slice(0, TOPIC_MAX).join("").trim() : null;
}


/**
 * The owners' group Q&A on the same page (Big, 2026-12-01): every session,
 * the team's element first. Nobody books; the Meet link shows until the
 * session ends, for a signed-in student (Big, 2026-12-06; was 10 minutes before). A staff member admits
 * people from the Meet waiting room. No em dashes.
 */
export const QA_COPY = {
  head: "Q&A กับเจ้าของโจทย์",
  lead: "เจ้าของโจทย์เปิดช่วงถามตอบออนไลน์ ทุกทีมเข้าได้ ไม่ต้องจอง ฟังและถามพร้อมกันบน Google Meet มีทีมงานอยู่ด้วยทุกครั้ง",
  joinHow: "เข้าด้วยชื่อเล่น หรือเข้าแบบผู้เยี่ยมชม (guest) ก็ได้ ทีมงานจะกดรับเข้าจากห้องรอ",
  ownElement: "ธาตุของทีม",
  join: "เข้า Google Meet",
  /** The posters' line (ElementalQaPoster splits it at "ที่นี่"). The mentors page no longer shows it. */
  linkLater: "ลิงก์จะขึ้นที่นี่ 10 นาทีก่อนเริ่ม และในช่องทีมบน Discord",
  linkSoon: "ทีมงานกำลังใส่ลิงก์ ดูได้ในช่องทีมบน Discord 10 นาทีก่อนเริ่มด้วย",
  signInForLink: "เข้าสู่ระบบเพื่อดูลิงก์",
  studentsOnly: "ลิงก์สำหรับผู้เข้าแข่งขันที่ชำระเงินแล้ว",
  linkOnDiscord: "ดูลิงก์ได้ในช่องทีมบน Discord 10 นาทีก่อนเริ่ม หรือรีเฟรชหน้านี้อีกครั้ง",
  ended: "จบแล้ว",
  none: "ยังไม่มีช่วง Q&A เจ้าของโจทย์กำลังเลือกเวลา",
  unavailable: "โหลดตาราง Q&A ไม่สำเร็จ ลองรีเฟรชอีกครั้ง",
} as const;

/** The student's home, where they connect Discord and make or join a team. */
export const DOOR_HOME_PATH = "/hackathon/elemental/home";

/** Why a paid account has no island team yet: the step that is still missing. */
export type NoTeamStep = "no_discord" | "no_web_team" | "waiting" | "unknown";

/**
 * The missing step, from the account's paid sign-up. A web team reaches the
 * island once a paid member has connected Discord (the bot's sync, every 30
 * minutes), so Discord comes first, then the team, then the wait. null (no
 * sign-up read) is "unknown": the page keeps the general line.
 */
export function noTeamStep(signup: { discordConnected: boolean; onWebTeam: boolean } | null): NoTeamStep {
  if (!signup) return "unknown";
  if (!signup.discordConnected) return "no_discord";
  if (!signup.onWebTeam) return "no_web_team";
  return "waiting";
}

/** The line for a missing step, and whether the home is where to fix it. */
export function noTeamNote(step: NoTeamStep): { text: string; home: boolean } {
  if (step === "no_discord") return { text: DOOR_COPY.noDiscord, home: true };
  if (step === "no_web_team") return { text: DOOR_COPY.noWebTeam, home: true };
  if (step === "waiting") return { text: DOOR_COPY.teamOnTheWay, home: false };
  return { text: DOOR_COPY.noTeam, home: false };
}

export function elementTh(element: string | null): string | null {
  return isElementKey(element) ? ELEMENT_LABELS[element].th : null;
}

export type DoorSlotView = { key: string; mentorId: string; slot: string; time: string };
export type DoorDayView = { day: string; label: string; slots: DoorSlotView[] };
export type MentorLinkKind = "instagram" | "linkedin" | "website";
export type MentorLink = { kind: MentorLinkKind; url: string };

/** A mentor's profile links for their card: https only, so a typed "javascript:" or bare word never becomes a link. */
export function mentorLinks(row: { instagram_url?: string | null; linkedin_url?: string | null; website_url?: string | null }): MentorLink[] {
  const pairs: [MentorLinkKind, string | null | undefined][] = [
    ["instagram", row.instagram_url],
    ["linkedin", row.linkedin_url],
    ["website", row.website_url],
  ];
  const out: MentorLink[] = [];
  for (const [kind, raw] of pairs) {
    const url = (raw ?? "").trim();
    if (!/^https:\/\/[^\s]+$/i.test(url)) continue;
    try {
      out.push({ kind, url: new URL(url).toString() });
    } catch {
      // Not a URL: leave it off the card.
    }
  }
  return out;
}

/**
 * How taken a mentor's remaining time is: "full" when teams hold every slot,
 * "busy" when they hold more than half of what is left to book. Counts only:
 * who booked is never read here.
 */
export type MentorBusy = "full" | "busy" | null;
export function mentorBusy(open: number, booked: number): MentorBusy {
  if (booked <= 0) return null;
  if (open <= 0) return "full";
  return booked > open ? "busy" : null;
}

/** What students call a mentor: the nickname when they gave one, else the full name. */
export function mentorCallName(m: { name: string; nickname?: string }): string {
  return m.nickname?.trim() || m.name;
}

/** The line under a mentor's name: the full name when a nickname leads, then specialty and place. */
export function mentorSubLine(m: { name: string; nickname?: string; title?: string | null; org?: string | null }): string {
  const nick = m.nickname?.trim();
  return [nick && nick !== m.name.trim() ? m.name : null, m.title, m.org].filter(Boolean).join(" · ");
}

export type DoorMentorView = MentorDoorMentor & {
  days: DoorDayView[];
  /** Open slots this team can still book. */
  open: number;
  /** From the mentor's profile (loadMentorCards), when they added one. */
  nickname?: string;
  photoUrl?: string | null;
  bio?: string;
  links?: MentorLink[];
  /** Upcoming slots teams already hold with this mentor (loadMentorCards). */
  booked?: number;
};

/** Slots grouped by mentor, then by Bangkok day; mentors in the door's order (owners first). */
export function groupDoor(
  door: Pick<MentorDoor, "mentors" | "slots">,
  /** keepEmpty: also return mentors with no open slot (the gallery shows a fully booked one as full). */
  { keepEmpty = false }: { keepEmpty?: boolean } = {}
): { owners: DoorMentorView[]; others: DoorMentorView[] } {
  const byMentor = new Map<string, MentorDoorSlot[]>();
  for (const s of door.slots) byMentor.set(s.mentorId, [...(byMentor.get(s.mentorId) ?? []), s]);
  const views: DoorMentorView[] = door.mentors
    .filter((m) => keepEmpty || byMentor.has(m.mentorId))
    .map((m) => {
      const slots = [...(byMentor.get(m.mentorId) ?? [])].sort((a, b) => a.slot.localeCompare(b.slot));
      const days = MENTOR_DAYS.map((day) => ({
        day,
        label: mentorDayLabel(day),
        slots: slots
          .filter((s) => mentorDayOf(s.slot) === day)
          .map((s) => ({ key: slotKey(s.mentorId, s.slot), mentorId: s.mentorId, slot: s.slot, time: mentorClockLabel(s.slot) })),
      })).filter((d) => d.slots.length > 0);
      return { ...m, days, open: slots.length };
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
