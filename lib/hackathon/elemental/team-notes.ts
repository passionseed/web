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
  minorsWarning: "น้องในทีมนี้จะอ่านทุกความเห็นในหน้านี้ และส่วนใหญ่ยังเป็นเยาวชน เขียนอย่างที่อยากให้น้องอ่าน ไม่ใส่ข้อมูลส่วนตัวของใคร",
  notePlaceholder: "ทีมนี้ทำอะไรได้ดี ควรลองอะไรต่อ",
  addNote: "บันทึกความเห็น",
  noNotesStaff: "ยังไม่มีความเห็น เป็นคนแรกได้เลย",
  noNotesTeam: "ทีมงานยังไม่ได้เขียนความเห็นถึงทีมนี้",
  notesHeading: "ความเห็น",
  onsiteHeading: "โอกาสได้ไป Demo Day",
  onsiteQuestion: "คิดว่าทีมนี้มีโอกาสได้ไป Demo Day เสาร์ 12 ธ.ค. กี่เปอร์เซ็นต์",
  onsiteYours: (n: number | null) => (n === null ? "คุณยังไม่ได้ให้ค่า" : `ค่าที่คุณให้ไว้: ${n}%`),
  onsiteSave: "บันทึกเปอร์เซ็นต์",
  onsiteSaveHint: "ให้ซ้ำได้ ค่าใหม่จะแทนค่าเดิมของคุณ",
  onsiteAverage: (avg: number, count: number) => `เฉลี่ย ${avg}% จากทีมงาน ${count} คน`,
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
