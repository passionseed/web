import type { User } from "@supabase/supabase-js";

/**
 * Staff notes on an Elemental team (Big, 2026-12-06; Linear HAC-116).
 * Pure rules and copy for /hackathon/elemental/team-notes/[teamId]: who sees
 * which view, the onsite average, and input checks. Data access lives in
 * lib/supabase/elemental-team-notes.ts.
 */

export const TEAM_NOTES_PATH = "/hackathon/elemental/team-notes";
export const teamNotesHref = (teamId: string) => `${TEAM_NOTES_PATH}/${teamId}`;

export const NOTE_MAX = 2000;
export const AUTHOR_NAME_MAX = 80;

/**
 * The two kinds of note (HAC-118). A memo is for staff and mentors only and
 * never reaches a student by any path: memos are kept in their own table
 * (elemental_team_memos) that no student path reads. A team note is what the
 * team reads (elemental_team_notes, where every v1 note already was).
 */
export const NOTE_KINDS = ["memo", "team"] as const;
export type NoteKind = (typeof NOTE_KINDS)[number];

/** The kind the writer picked, or null: there is no default, the writer must choose. */
export function parseNoteKind(raw: unknown): NoteKind | null {
  return raw === "memo" || raw === "team" ? raw : null;
}

/**
 * The quick scale staff tap on a phone (HAC-118). Each step is stored as the
 * same 0-100 onsite score as v1, so averages and the island rank keep
 * working: 10, 30, 50, 70, 90 are the middles of five equal bands.
 */
export const QUICK_SCALE = [
  { step: 1, score: 10, label: "ยังไม่มีอะไรให้ดู" },
  { step: 2, score: 30, label: "เริ่มมีของ ยังต้องทำอีกเยอะ" },
  { step: 3, score: 50, label: "ใช้ได้" },
  { step: 4, score: 70, label: "ดี น่าจะได้ไป Demo Day" },
  { step: 5, score: 90, label: "ดีมาก ควรได้ไป Demo Day" },
] as const;

/** The step (1-5) a 0-100 score falls in: 0-20 is 1, 21-40 is 2, ... 81-100 is 5. Null for no score. */
export function stepForScore(score: number | null | undefined): number | null {
  if (typeof score !== "number" || !Number.isFinite(score) || score < 0 || score > 100) return null;
  return Math.min(5, Math.max(1, Math.ceil(score / 20)));
}

/** How many team notes are newer than the last time this person opened the page. */
export function unreadCount(createdAts: readonly string[], lastReadAt: string | null): number {
  if (!lastReadAt) return createdAts.length;
  const seen = Date.parse(lastReadAt);
  if (!Number.isFinite(seen)) return createdAts.length;
  return createdAts.filter((t) => Date.parse(t) > seen).length;
}

/** "staff" reads every note and writes; "team" reads, without staff names; null is a 404. */
export type TeamNotesRole = "staff" | "team";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isTeamId = (value: string) => UUID.test(value);

/**
 * Who sees what. Staff (Host, Safety, Helper, Mentor, or a site admin) see the
 * staff view on any team of this event. A student sees the team view only for
 * the team their own paid sign-up is on. Everyone else, signed in or not,
 * gets null, which the page turns into a 404 so it never says whether the
 * team exists.
 */
export function decideTeamNotesRole(input: { signedIn: boolean; teamExists: boolean; staff: boolean; member: boolean }): TeamNotesRole | null {
  if (!input.signedIn || !input.teamExists) return null;
  if (input.staff) return "staff";
  if (input.member) return "team";
  return null;
}

/** The average of every staff member's latest estimate, rounded to a whole percent, and how many set one. */
export function onsiteSummary(scores: readonly number[]): { average: number | null; count: number } {
  const valid = scores.filter((s) => Number.isFinite(s) && s >= 0 && s <= 100);
  if (!valid.length) return { average: null, count: 0 };
  const sum = valid.reduce((a, b) => a + b, 0);
  return { average: Math.round(sum / valid.length), count: valid.length };
}

/** A whole number from 0 to 100, or null. */
export function parseOnsiteScore(raw: unknown): number | null {
  if (typeof raw !== "string" && typeof raw !== "number") return null;
  const text = String(raw).trim();
  if (!/^\d{1,3}$/.test(text)) return null;
  const n = Number(text);
  return n >= 0 && n <= 100 ? n : null;
}

/** The trimmed note, or null when it's empty or too long. */
export function cleanNoteBody(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const text = raw.replace(/\r\n/g, "\n").trim();
  return text.length >= 1 && text.length <= NOTE_MAX ? text : null;
}

/** The name saved with a staff note: their Discord or Google display name, never their email. */
export function staffDisplayName(user: Pick<User, "user_metadata">): string {
  const meta = (user.user_metadata ?? {}) as Record<string, unknown>;
  const claims = (meta.custom_claims ?? {}) as Record<string, unknown>;
  const pick = [claims.global_name, meta.full_name, meta.name, meta.user_name].find(
    (v): v is string => typeof v === "string" && v.trim().length > 0,
  );
  return (pick?.trim() ?? TEAM_NOTES_COPY.staffFallbackName).slice(0, AUTHOR_NAME_MAX);
}

/**
 * Thai copy. DRAFT for Big to review [TH-REVIEW]. The team view's line on
 * the estimate says only what the company brain says about Demo Day: invited
 * projects only, optional, a longlist is invited on Mon 7 Dec, and online
 * judging decides every prize, so a team that can't travel can still win
 * (decisions/log.md, 2026-11-27).
 */
export const TEAM_NOTES_COPY = {
  title: "ความเห็นจากทีมงาน",
  staffKicker: "สำหรับทีมงาน",
  staffFallbackName: "ทีมงาน",
  teamAuthor: "ทีมงาน",
  minorsWarning: "ถ้าเลือก \"ทีมเห็น\" น้องในทีมจะอ่านได้ และส่วนใหญ่ยังเป็นเยาวชน เขียนอย่างที่อยากให้น้องอ่าน ไม่ใส่ข้อมูลส่วนตัวของใคร",
  kindQuestion: "ใครอ่านได้",
  kindTeam: "ทีมเห็น",
  kindTeamHint: "น้องในทีมอ่านได้ บอทโพสต์ในช่องของทีมบน Discord และแท็กน้องทุกคนในทีม",
  kindMemo: "เฉพาะทีมงาน",
  kindMemoHint: "ทีมงานกับเมนเทอร์เท่านั้น น้องไม่เห็น",
  kindBadge: (kind: "memo" | "team") => (kind === "team" ? "ทีมเห็น" : "เฉพาะทีมงาน"),
  scaleQuestion: "โปรเจกต์นี้ดีแค่ไหน แตะเลือกได้เลย",
  scaleYours: (label: string | null) => (label === null ? "คุณยังไม่ได้ให้คะแนน" : `ที่คุณเลือกไว้: ${label}`),
  scaleExact: "ใส่เป็นเปอร์เซ็นต์เอง",
  addMemo: "บันทึกเป็นโน้ตเฉพาะทีมงาน",
  addTeam: "ส่งให้ทีมอ่าน",
  pickKindFirst: "เลือกก่อนว่าใครอ่านได้",
  deleteNote: "ลบ",
  deleteHint: "ลบภายใน 2 นาทีแรก โน้ตจะไม่ถูกโพสต์ใน Discord",
  unreadDot: (n: number) => (n === 1 ? "ความเห็นใหม่จากทีมงาน" : `ความเห็นใหม่จากทีมงาน ${n} ข้อ`),
  notePlaceholder: "ทีมนี้ทำอะไรได้ดี ควรลองอะไรต่อ",
  addNote: "บันทึกความเห็น",
  noNotesStaff: "ยังไม่มีความเห็น เป็นคนแรกได้เลย",
  noNotesTeam: "ทีมงานยังไม่ได้เขียนความเห็นถึงทีมนี้",
  notesHeading: "ความเห็น",
  onsiteHeading: "คะแนนประเมินจากทีมงาน",
  onsiteQuestion: "คิดว่าทีมนี้มีโอกาสได้ไป Demo Day เสาร์ 12 ธ.ค. กี่เปอร์เซ็นต์",
  onsiteYours: (n: number | null) => (n === null ? "คุณยังไม่ได้ให้ค่า" : `ค่าที่คุณให้ไว้: ${n}%`),
  onsiteSave: "บันทึกเปอร์เซ็นต์",
  onsiteSaveHint: "ให้ซ้ำได้ ค่าใหม่จะแทนค่าเดิมของคุณ",
  onsiteAverage: (count: number) => `เฉลี่ยจากทีมงาน ${count} คน ตามเกณฑ์วันตัดสิน 3 ข้อ ยังไม่รวมการนำเสนอ 10 คะแนน`,
  onsiteBlind: (count: number) => (count === 0 ? "ยังไม่มีใครให้คะแนน" : `ให้คะแนนแล้ว ${count} คน ค่าเฉลี่ยจะแสดงหลังคุณให้คะแนน จะได้ไม่ถูกตัวเลขของคนอื่นดึง`),
  boardHeading: "บอร์ดของทีม",
  viewBoard: "บอร์ด",
  viewBoxes: (filled: number, total: number) => `กล่อง ${filled}/${total}`,
  noBoard: "ทีมนี้ยังไม่มีบอร์ด",
  writeHeading: "เขียนถึงทีม",
  onsiteNone: "ทีมงานยังไม่ได้ประเมิน",
  onsiteDisclaimer:
    "ตัวเลขนี้เป็นการประเมินของทีมงาน ไม่ใช่คำสัญญา Demo Day เปิดให้เฉพาะทีมที่ได้รับเชิญ และรางวัลทั้งหมดตัดสินจากการให้คะแนนผลงานออนไลน์ ทีมที่เดินทางมาไม่ได้ก็ยังชนะได้",
  teamIntro: "ทีมงานเขียนถึงทีมของน้องไว้ตรงนี้ หน้านี้เห็นเฉพาะคนในทีมและทีมงาน",
  backHome: "กลับหน้าหลัก",
  unavailable: "ตอนนี้ยังโหลดความเห็นไม่ได้ ลองใหม่อีกครั้งในอีกสักครู่",
  notFoundTitle: "ไม่พบหน้านี้",
  notFoundBody: "หน้านี้เปิดได้เฉพาะคนในทีมและทีมงาน ถ้ายังไม่ได้เข้าสู่ระบบ เข้าด้วยบัญชีที่ใช้สมัคร หรือบัญชี Discord ของทีมงาน",
  signIn: "เข้าสู่ระบบ",
  homeCardTitle: "ความเห็นจากทีมงาน",
  homeCardBody: "ทีมงานเขียนถึงทีมของน้อง และประเมินโอกาสได้ไป Demo Day",
  homeCardLink: "อ่านความเห็น",
} as const;
