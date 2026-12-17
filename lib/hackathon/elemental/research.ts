import { z } from "zod";

import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";
import { formatThaiDate } from "@/lib/content/shift-cohort";

import { ADULT_AGE, contactEmailSchema } from "./registration";

/**
 * Elemental's "before you start" steps and the hand-in gate (Big, 2026-11-30).
 *
 * After paying and connecting Discord (which makes the PassionSeed account),
 * every member answers the start questionnaire, and a parent of anyone under
 * 20 signs from an emailed link. Neither step blocks Discord or the
 * workshops. Since 2026-12-10 (Angpao) a team can hand in once every paid
 * member has answered the questionnaire and no parent has said no; a member
 * under 20 with no parent's yes yet gets no certificate until there is one.
 *
 * Research use is separate and optional: it needs a yes from the student and,
 * under 20, from the parent too. Saying no changes nothing else.
 *
 * Bump RESEARCH_NOTICE_VERSION whenever the notice or the consent wording
 * changes in substance.
 */

// 2026-12-01.2: one-tap parent page; the parent signs with the name from the sign-up, relationship and research optional.
export const RESEARCH_NOTICE_VERSION = "2026-12-01.2";

export const PARENT_RELATIONSHIPS = ["พ่อ", "แม่", "ผู้ปกครอง"] as const;

/**
 * The hand-in slot in facts.ts: the last deadline in ELEMENTAL.schedule (the
 * first is sign-up closing), the same rule as the home (home-phase.ts). The
 * time lives only there, so changing it in facts.ts moves the lock and every
 * line of copy here.
 */
function handInSlot() {
  const slot = ELEMENTAL.schedule.filter((s) => s.kind === "due").at(-1);
  if (!slot?.time) throw new Error("ELEMENTAL.schedule has no timed hand-in");
  return { date: slot.date, time: slot.time };
}

const HAND_IN = handInSlot();

/** When hand-ins close, Bangkok time. */
export const HAND_IN_DEADLINE = new Date(`${HAND_IN.date}T${HAND_IN.time}:00+07:00`);

/** For copy, e.g. "พฤ. 10 ธ.ค. 18:00 น." */
export const HAND_IN_TH = `${formatThaiDate(HAND_IN.date)} ${HAND_IN.time} น.`;

/**
 * The opening night in facts.ts (the first "open" slot in ELEMENTAL.schedule).
 * The hand-in step shows, and hand-ins are taken, only from here on; before
 * it, the paid page and the home show a save-the-date card instead (Big,
 * 2026-12-01). The home's phases turn over at the same moment
 * (home-phase.ts, homeMoments().openAt).
 */
function kickoffSlot() {
  const slot = ELEMENTAL.schedule.find((s) => s.kind === "open");
  if (!slot?.time) throw new Error("ELEMENTAL.schedule has no timed opening");
  return { date: slot.date, time: slot.time };
}

const KICKOFF = kickoffSlot();

/** When the event opens on Discord, Bangkok time. */
export const KICKOFF_AT = new Date(`${KICKOFF.date}T${KICKOFF.time}:00+07:00`);

/** For copy, e.g. "ศ. 4 ธ.ค. 19:00 น." */
export const KICKOFF_TH = `${formatThaiDate(KICKOFF.date)} ${KICKOFF.time} น.`;

/** Before kickoff, on the hand-in page and from its action. */
export const HAND_IN_NOT_YET_TH = `เริ่มส่งผลงานได้ตั้งแต่เปิดงาน ${KICKOFF_TH}`;

/** The hand-in step shows from kickoff on, never before. */
export function handInStarted(now: Date = new Date()): boolean {
  return now.getTime() >= KICKOFF_AT.getTime();
}

/** Hand-ins are taken from kickoff until the deadline. */
export function handInOpen(now: Date = new Date()): boolean {
  return handInStarted(now) && now.getTime() <= HAND_IN_DEADLINE.getTime();
}

/**
 * After the deadline (Angpao, 2026-12-13): a team that never handed in may
 * still hand in, for the gallery and the certificate. Judging is over, so a
 * late hand-in is not judged, and one that made the deadline stays as the
 * judges saw it. A late one can still be edited. `submittedAt` is the team's
 * hand-in, or null when it has none.
 */
export function lateHandIn(submittedAt: string | null | undefined, now: Date = new Date()): boolean {
  if (now.getTime() <= HAND_IN_DEADLINE.getTime()) return false;
  return !submittedAt || new Date(submittedAt).getTime() > HAND_IN_DEADLINE.getTime();
}

/** Whether this team may hand in or edit now: before the deadline, or late (lateHandIn). */
export function handInAllowed(submittedAt: string | null | undefined, now: Date = new Date()): boolean {
  return handInOpen(now) || lateHandIn(submittedAt, now);
}

/** The certificate, for a team with a hand-in. */
export const CERTIFICATE_PATH = "/hackathon/elemental/certificate";

/**
 * How long a parent's emailed link works. The link is a permalink (Big,
 * 2026-12-06; parent-link.ts), so this is far past the event: a parent can
 * answer, change the research choice or withdraw from the same email for as
 * long as it matters. Pages and emails don't show this date.
 */
export const PARENT_LINK_DAYS = 365;

export function parentLinkExpiry(now: Date = new Date()): Date {
  return new Date(now.getTime() + PARENT_LINK_DAYS * 24 * 60 * 60 * 1000);
}

/** False when there is no link, or it has expired. */
export function parentLinkLive(expiresAt: string | null | undefined, now: Date = new Date()): boolean {
  if (!expiresAt) return false;
  const t = new Date(expiresAt).getTime();
  return Number.isFinite(t) && t > now.getTime();
}

/** For copy: "15 ธ.ค." in Bangkok time. */
export function thaiShortDate(iso: string): string {
  return new Date(iso).toLocaleDateString("th-TH", { day: "numeric", month: "short", timeZone: "Asia/Bangkok" });
}

/**
 * agreed_offline: the parent never answered the email but confirmed by LINE
 * or on paper, and staff recorded it on /admin/hackathon/before-start. It
 * unlocks the hand-in like "agreed" but is never a research yes.
 */
export type ParentState =
  | "not_needed"
  | "not_sent"
  | "waiting"
  | "agreed"
  | "agreed_offline"
  | "declined"
  | "withdrawn";

/** The parent step is done: no parent needed, or the parent said yes (on the link, or recorded by staff). */
export function parentStateDone(s: ParentState): boolean {
  return s === "not_needed" || s === "agreed" || s === "agreed_offline";
}

/**
 * A parent who hasn't answered yet no longer holds up the team's hand-in
 * (Angpao, 2026-12-10): the team hands in, and that member gets no
 * certificate until the parent says yes (certificateAllowed). A parent's own
 * no, declined or withdrawn, still holds it up.
 */
export function parentBlocksHandIn(s: ParentState): boolean {
  return s === "declined" || s === "withdrawn";
}

/**
 * Who may get a certificate: a member under 20 only with a parent's yes.
 * Anything that makes or sends a certificate must check this per member.
 */
export function certificateAllowed(s: ParentState): boolean {
  return parentStateDone(s);
}

/** The member columns these rules read (hackathon_event_registration_members). */
export type MemberResearchRow = {
  age: number;
  parent_email: string | null;
  parent_consented_at: string | null;
  parent_declined_at: string | null;
  parent_withdrawn_at: string | null;
  parent_research_opt_in: boolean | null;
  student_research_opt_in: boolean | null;
  start_answered_at: string | null;
  /** Staff recorded a sign-off received by LINE or on paper. */
  parent_offline_consent_at: string | null;
};

/** What the parent and readiness rules read: never the research choices. */
export type ParentRow = Pick<
  MemberResearchRow,
  | "age"
  | "parent_email"
  | "parent_consented_at"
  | "parent_declined_at"
  | "parent_withdrawn_at"
  | "parent_offline_consent_at"
>;

export function needsParent(age: number): boolean {
  return !(Number.isFinite(age) && age >= ADULT_AGE);
}

/**
 * The parent's own answer on the link wins over everything else, including a
 * sign-off staff recorded from LINE or paper.
 */
export function parentState(m: ParentRow): ParentState {
  if (!needsParent(m.age)) return "not_needed";
  if (m.parent_withdrawn_at) return "withdrawn";
  if (m.parent_consented_at) return "agreed";
  if (m.parent_declined_at) return "declined";
  if (m.parent_offline_consent_at) return "agreed_offline";
  return m.parent_email ? "waiting" : "not_sent";
}

export function parentDone(m: ParentRow): boolean {
  return parentStateDone(parentState(m));
}

/**
 * Staff may record a sign-off received another way only while the parent
 * hasn't answered on the link: never over a decline or a withdrawal.
 */
export function offlineConsentAllowed(s: ParentState): boolean {
  return s === "not_sent" || s === "waiting";
}

export const OFFLINE_CONSENT_VIA = ["line", "paper"] as const;
export type OfflineConsentVia = (typeof OFFLINE_CONSENT_VIA)[number];

/** What staff type when recording it: how it came in and a short note. */
export const offlineConsentSchema = z.object({
  memberId: z.string().uuid(),
  via: z.enum(OFFLINE_CONSENT_VIA),
  note: z.string().trim().min(3, "Write a short note (at least 3 characters).").max(300),
});
export type OfflineConsentInput = z.input<typeof offlineConsentSchema>;

/**
 * Whose answers the signed-in account may give (security review of #451).
 * The questionnaire and the research choice belong to one person, so only
 * that person's own verified account may make them. Today the only such
 * account is the sign-up's own, on a sign-up of one person (most sign-ups,
 * member_count 1). On a group sign-up the account belongs to whoever made it,
 * and nothing says which member that is, so nobody answers for anyone: no
 * member answers the questionnaire, every research choice stays no, and the
 * account can't read one. The parent sign-off still counts for everyone.
 */
export function soloSignUp(reg: { memberCount: number; members: readonly unknown[] }): boolean {
  return reg.memberCount === 1 && reg.members.length === 1;
}

/** The signed-in owner of `reg` is this member: answering and the research choice are theirs. */
export function actsAsSelf(reg: { memberCount: number; members: readonly { id: string }[] }, memberId: string): boolean {
  return soloSignUp(reg) && reg.members[0]?.id === memberId;
}

/**
 * Who may give the student's own research yes or no (security review of
 * #451). Owning the sign-up isn't enough: a parent who made it can sign into
 * its account with the contact email's code. Students join Discord
 * themselves, so the choice comes only from a session signed in with the
 * Discord linked to the sign-up:
 * - "student": that session. It may choose, yes or no.
 * - "no_discord": no Discord is linked yet. The choice waits and stays no.
 * - "other_session": signed in another way (the email code, another
 *   provider) or as someone else. It can't choose.
 * The questionnaire itself stays with the account (actsAsSelf).
 */
export type ResearchVoice = "student" | "no_discord" | "other_session";

/**
 * `session.viaOAuth` is the JWT's amr saying "oauth". Supabase doesn't say
 * which provider, so it only counts on an account whose one OAuth sign-in is
 * that Discord (`otherOAuth` false); anything less stays no.
 */
export function researchVoice(
  linkedDiscordId: string | null,
  session: { discordId: string | null; viaOAuth: boolean; otherOAuth: boolean },
): ResearchVoice {
  if (!linkedDiscordId) return "no_discord";
  if (session.discordId !== linkedDiscordId) return "other_session";
  return session.viaOAuth && !session.otherOAuth ? "student" : "other_session";
}

/** What a session that can't choose sees in place of the research choice. Student copy, reviewed by Gemini and Codex. */
export const RESEARCH_VOICE_TH: Record<Exclude<ResearchVoice, "student">, string> = {
  no_discord: "เชื่อม Discord ก่อน แล้วเลือกได้",
  other_session: "เรื่องงานวิจัยต้องเลือกเองด้วย Discord ของเรา กดเข้าด้วย Discord แล้วเลือกได้เลย",
};

/** The same, under a questionnaire not sent yet: leaving for Discord would lose the answers. */
export const RESEARCH_VOICE_LATER_TH =
  "เรื่องงานวิจัยต้องเลือกเองด้วย Discord ของเรา ส่งคำตอบชุดนี้ได้เลย แล้วค่อยเข้าด้วย Discord มาเลือกทีหลัง";

/**
 * This member doesn't hold up the team's hand-in: the parent hasn't said no,
 * and the questionnaire is answered where the member can answer it (a
 * one-person sign-up). A parent who hasn't answered yet doesn't hold it up;
 * that member just gets no certificate (certificateAllowed).
 */
export function memberReady(
  m: ParentRow & Pick<MemberResearchRow, "start_answered_at">,
  questionnaireRequired: boolean,
): boolean {
  // Since 2026-12-10 17:55 (Angpao) the start questionnaire doesn't hold up the hand-in either: only a parent's no does.
  void questionnaireRequired;
  return !parentBlocksHandIn(parentState(m));
}

/** One member's "before you start" card is done: the questionnaire where they owe it, and the parent. */
export function beforeStartMemberDone(m: { answered: boolean; needsAnswers: boolean; parent: ParentState }): boolean {
  return (!m.needsAnswers || m.answered) && parentStateDone(m.parent);
}

/**
 * Whether this member's answers may be used for research. Only the parent's
 * own yes on the link counts: a sign-off staff recorded from LINE or paper
 * never does. Never on a group sign-up, where nobody could say yes for
 * themselves (`solo` false).
 */
export function researchCounts(m: MemberResearchRow, solo: boolean): boolean {
  if (!solo) return false;
  if (m.student_research_opt_in !== true) return false;
  if (!needsParent(m.age)) return true;
  return parentState(m) === "agreed" && m.parent_research_opt_in === true;
}

export const parentEmailSchema = contactEmailSchema;

const httpsUrl = z
  .string()
  .trim()
  .max(500)
  .url()
  .refine((u) => /^https?:\/\//i.test(u), "ลิงก์ต้องขึ้นต้นด้วย https://");

const optionalText = (max: number) => z.string().trim().max(max).optional().default("");

/**
 * The gallery-style hand-in (Angpao, 2026-12-10): Thai required, English
 * optional, the element as the track (teams may change it here,
 * Angpao 2026-12-10), the cover optional. Files arrive as refs (handin-uploads.ts):
 * a key the team just uploaded, or the URL already saved on its hand-in.
 */
export const handInSchema = z.object({
  projectName: z.string().trim().min(2, "ใส่ชื่อผลงาน").max(80),
  projectNameEn: optionalText(80),
  element: z.enum(["water", "earth", "air", "fire", "aether"], { message: "เลือกธาตุของผลงาน" }),
  problemTh: z.string().trim().min(10, "เล่าปัญหาอีกนิด อย่างน้อย 10 ตัวอักษร").max(300),
  problemEn: optionalText(300),
  description: z.string().trim().min(20, "เล่าวิธีแก้อีกนิด อย่างน้อย 20 ตัวอักษร").max(1000),
  solutionEn: optionalText(1000),
  prototypeUrl: z.union([httpsUrl, z.literal("")]).optional(),
  video: z.string().trim().max(500).optional().default(""),
  cover: z.string().trim().max(500).optional().default(""),
  screenshots: z.array(z.string().trim().min(1).max(500)).min(1, "ใส่ภาพหน้าจออย่างน้อย 1 รูป").max(4, "ภาพหน้าจอได้สูงสุด 4 รูป"),
});
export type HandInInput = z.input<typeof handInSchema>;

/** The team a hand-in belongs to: the team id, or the sign-up itself when alone. */
export function teamKey(teamId: string | null, registrationId: string): string {
  return teamId ?? `reg:${registrationId}`;
}

/** "a•••@gmail.com": enough for the student to recognise, nothing more. */
export function maskEmail(email: string | null): string | null {
  if (!email) return null;
  const [user, domain] = email.split("@");
  if (!user || !domain) return null;
  return `${user[0]}•••@${domain}`;
}
