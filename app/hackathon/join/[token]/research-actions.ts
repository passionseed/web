"use server";

import type { User } from "@supabase/supabase-js";
import { revalidatePath } from "next/cache";

import { SHIFT_PAYMENT } from "@/lib/content/shift-cohort";
import { configuredParentEmailTransport } from "@/lib/trials/parent-email";
import { sha256Hex } from "@/lib/seedstack/tokens";
import {
  RESEARCH_VOICE_TH,
  actsAsSelf,
  HAND_IN_NOT_YET_TH,
  handInAllowed,
  handInOpen,
  handInStarted,
  handInSchema,
  needsParent,
  parentEmailSchema,
  parentState,
  teamKey,
} from "@/lib/hackathon/elemental/research";
import { QUESTIONNAIRE_VERSION, answersSchema, type Phase } from "@/lib/hackathon/elemental/research-questionnaire";
import { buildElementalParentEmail, elementalParentUrl } from "@/lib/hackathon/elemental/research-email";
import {
  getHandIn,
  getRegistrationForResearch,
  markParentEmailSent,
  openSharedParentLink,
  parentEmailCapReached,
  parentEmailsSentToday,
  saveHandIn,
  saveResponse,
  setParentLink,
  setStudentResearchOptIn,
  teamReadiness,
  type OwnedRegistration,
} from "@/lib/supabase/hackathon-research";
import { emailDomain, parentEmailIsStudents } from "@/lib/hackathon/elemental/parent-email-guard";
import { ownsRegistration, researchVoiceOf } from "@/lib/hackathon/elemental/research-owner";
import { createClient } from "@/utils/supabase/server";
import { b2 } from "@/lib/backblaze";
import {
  HANDIN_UPLOADS,
  handInPrefix,
  handInUploadKey,
  isHandInUploadKind,
  resolveRef,
  uploadProblem,
  type HandInUploadKind,
} from "@/lib/hackathon/elemental/handin-uploads";
import { changeTeamElement, loadTeamElement } from "@/lib/supabase/elemental-team-element";

export type ActionResult = { ok: true } | { ok: false; error: string };

const SYSTEM_ERROR = `ระบบขัดข้อง ลองใหม่อีกครั้ง หรือทักไลน์ ${SHIFT_PAYMENT.lineId}`;
const NOT_YOURS = "หน้านี้เป็นของบัญชีอื่น เข้าด้วยบัญชีที่ใช้เข้างานก่อนนะ";
// Reviewed by Gemini and Codex. Neutral on purpose: it doesn't say whose address it is.
const PARENT_EMAIL_REFUSED = `ใช้อีเมลนี้เป็นอีเมลผู้ปกครองไม่ได้ ใส่อีเมลอื่นของผู้ปกครอง หรือทักไลน์ ${SHIFT_PAYMENT.lineId}`;
// A group sign-up's account can't answer for a member (research.ts, soloSignUp).
const NOT_SELF = "สมัครเป็นกลุ่ม ไม่ต้องตอบคำถามชุดนี้";

/**
 * The pay token in the URL is shared freely (a parent may pay from it), so
 * every step here also needs the signed-in account the sign-up is linked to:
 * the one made when connecting Discord.
 */
async function ownedPaidRegistration(
  token: unknown,
): Promise<{ reg: OwnedRegistration; userId: string; user: User } | { error: string }> {
  if (typeof token !== "string") return { error: NOT_YOURS };
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "เข้าสู่ระบบก่อนนะ" };
  const reg = await getRegistrationForResearch(token);
  if (!reg || reg.status !== "paid") return { error: "หน้านี้ยังไม่ได้ยืนยันที่นั่ง" };
  if (!reg.userId || !ownsRegistration(reg, user)) return { error: NOT_YOURS };
  return { reg, userId: user.id, user };
}

function memberOf(reg: OwnedRegistration, memberId: unknown) {
  return typeof memberId === "string" ? reg.members.find((m) => m.id === memberId) ?? null : null;
}

export type ParentShareResult = { ok: true; url: string } | { ok: false; error: string };

/**
 * The parent's sign-off link for the student to open on this phone or send
 * themselves, by LINE or any chat (Big, 2026-12-10: fewer emails). Nothing is
 * emailed. Only while the parent hasn't answered: after a no or a withdrawal
 * the parent's own answer stands, so those keep the emailed link to the same
 * parent (sendParentLink).
 */
export async function getParentShareLink(input: { token: string; memberId: string }): Promise<ParentShareResult> {
  try {
    const owned = await ownedPaidRegistration(input?.token);
    if ("error" in owned) return { ok: false, error: owned.error };
    const member = memberOf(owned.reg, input.memberId);
    if (!member) return { ok: false, error: SYSTEM_ERROR };
    if (!needsParent(member.age)) return { ok: false, error: "อายุ 20 ปีขึ้นไป ไม่ต้องให้ผู้ปกครองยืนยัน" };
    const state = parentState(member);
    if (state === "agreed" || state === "agreed_offline") return { ok: false, error: "ผู้ปกครองยืนยันแล้ว" };
    if (state === "declined" || state === "withdrawn") {
      return { ok: false, error: `ผู้ปกครองตอบไปแล้ว ถ้าจะเปลี่ยนคำตอบ ส่งลิงก์ทางอีเมลไปที่ผู้ปกครองคนเดิม หรือทักไลน์ ${SHIFT_PAYMENT.lineId}` };
    }
    const link = await openSharedParentLink(member.id, member.parent_email);
    if (!link) return { ok: false, error: "ผู้ปกครองยืนยันแล้ว" };
    console.info("[elemental-parent] share link opened");
    return { ok: true, url: elementalParentUrl(link.token) };
  } catch (error) {
    console.error("[elemental-parent] share link failed:", error);
    return { ok: false, error: SYSTEM_ERROR };
  }
}

/**
 * Saves the parent's email and sends them the sign-off link. Also resends.
 * Without parentEmail it resends to the address already saved: the page only
 * ever shows that address masked.
 */
export async function sendParentLink(input: { token: string; memberId: string; parentEmail?: string }): Promise<ActionResult> {
  try {
    const owned = await ownedPaidRegistration(input?.token);
    if ("error" in owned) return { ok: false, error: owned.error };
    const member = memberOf(owned.reg, input.memberId);
    if (!member) return { ok: false, error: SYSTEM_ERROR };
    if (!needsParent(member.age)) return { ok: false, error: "อายุ 20 ปีขึ้นไป ไม่ต้องให้ผู้ปกครองยืนยัน" };
    const state = parentState(member);
    if (state === "agreed") return { ok: false, error: "ผู้ปกครองยืนยันแล้ว" };

    const parsed = parentEmailSchema.safeParse(input.parentEmail || member.parent_email);
    if (!parsed.success) return { ok: false, error: "อีเมลผู้ปกครองไม่ถูกต้อง" };
    const email = parsed.data;
    // After a withdrawal only the same parent may be asked again: another
    // address could be anyone's, and would overrule the parent's no.
    if (state === "withdrawn" && email !== member.parent_email?.trim().toLowerCase()) {
      return { ok: false, error: `ผู้ปกครองถอนความยินยอมแล้ว ส่งลิงก์ใหม่ได้ที่อีเมลเดิมเท่านั้น ถ้าจะเปลี่ยนอีเมล ทักไลน์ ${SHIFT_PAYMENT.lineId}` };
    }
    if (parentEmailIsStudents(email, owned.user, owned.reg)) {
      console.info(`[elemental-parent] refused a student's own address as the parent's (domain ${emailDomain(email)})`);
      return { ok: false, error: PARENT_EMAIL_REFUSED };
    }
    if (parentEmailCapReached(await parentEmailsSentToday(email))) {
      return { ok: false, error: `วันนี้ส่งไปที่อีเมลนี้ครบ 3 ครั้งแล้ว ลองใหม่พรุ่งนี้ หรือทักไลน์ ${SHIFT_PAYMENT.lineId}` };
    }

    const link = await setParentLink(member.id, email);
    if (!link) return { ok: false, error: "ผู้ปกครองยืนยันแล้ว" };
    const nickname = member.nickname || member.full_name;
    const result = await configuredParentEmailTransport().send({
      to: email,
      ...buildElementalParentEmail({ nickname, url: elementalParentUrl(link.token) }),
      // The link is the same on every resend (parent-link.ts), so the key adds the minute: a double tap sends once, a resend sends again.
      idempotencyKey: `elemental-parent-${sha256Hex(link.token).slice(0, 24)}-${new Date().toISOString().slice(0, 16)}`,
    });
    if (!result.ok) {
      console.error(`[elemental-parent] email not sent: ${result.code}`);
      return { ok: false, error: `ส่งอีเมลไม่สำเร็จ ลองใหม่ หรือทักไลน์ ${SHIFT_PAYMENT.lineId}` };
    }
    await markParentEmailSent(member.id);
    console.info(`[elemental-parent] link sent (domain ${emailDomain(email)})`);
    revalidatePath(`/hackathon/join/${input.token}`);
    return { ok: true };
  } catch (error) {
    console.error("[elemental-parent] send failed:", error);
    return { ok: false, error: SYSTEM_ERROR };
  }
}

/**
 * One member's questionnaire for one phase. The account answers it; the start
 * phase also records the research choice, but only from the student's own
 * Discord session (research.ts, researchVoice). From any other session the
 * answers are saved and the research choice is left as it is: no, until the
 * student chooses.
 */
export async function submitQuestionnaire(input: {
  token: string;
  memberId: string;
  phase: Phase;
  answers: Record<string, unknown>;
  researchOptIn?: boolean;
}): Promise<ActionResult> {
  try {
    const owned = await ownedPaidRegistration(input?.token);
    if ("error" in owned) return { ok: false, error: owned.error };
    const member = memberOf(owned.reg, input.memberId);
    if (!member) return { ok: false, error: SYSTEM_ERROR };
    if (!actsAsSelf(owned.reg, member.id)) return { ok: false, error: NOT_SELF };
    if (input.phase !== "start" && input.phase !== "end") return { ok: false, error: SYSTEM_ERROR };
    const studentChooses = input.phase === "start" && (await researchVoiceOf(owned.reg, owned.user)) === "student";
    if (studentChooses && typeof input.researchOptIn !== "boolean") {
      return { ok: false, error: "เลือกเรื่องงานวิจัยก่อนส่ง เลือก \"ไม่ให้ใช้\" ก็ส่งได้" };
    }
    if (input.phase === "end") {
      if (!member.start_answered_at) return { ok: false, error: "ตอบคำถามก่อนเริ่มให้ครบก่อนนะ" };
      const handIn = await getHandIn(owned.reg.eventSlug, teamKey(owned.reg.teamId, owned.reg.id));
      if (!handIn) return { ok: false, error: "แบบสอบถามหลังจบเปิดหลังทีมส่งผลงาน" };
    }
    const parsed = answersSchema(input.phase).safeParse(input.answers);
    if (!parsed.success) return { ok: false, error: "ยังตอบไม่ครบ หรือบางข้อสั้นไป" };

    await saveResponse({
      eventSlug: owned.reg.eventSlug,
      registrationId: owned.reg.id,
      memberId: member.id,
      userId: owned.userId,
      phase: input.phase,
      version: QUESTIONNAIRE_VERSION,
      answers: parsed.data,
      studentResearchOptIn: studentChooses ? input.researchOptIn : undefined,
    });
    revalidatePath(`/hackathon/join/${input.token}`);
    return { ok: true };
  } catch (error) {
    console.error("[elemental-research] questionnaire failed:", error);
    return { ok: false, error: SYSTEM_ERROR };
  }
}

/** The student changes their own research choice later, from their own Discord session only. */
export async function setStudentResearchChoice(input: {
  token: string;
  memberId: string;
  researchOptIn: boolean;
}): Promise<ActionResult> {
  try {
    const owned = await ownedPaidRegistration(input?.token);
    if ("error" in owned) return { ok: false, error: owned.error };
    const member = memberOf(owned.reg, input.memberId);
    if (!member || !member.start_answered_at || typeof input.researchOptIn !== "boolean") {
      return { ok: false, error: SYSTEM_ERROR };
    }
    if (!actsAsSelf(owned.reg, member.id)) return { ok: false, error: NOT_SELF };
    const voice = await researchVoiceOf(owned.reg, owned.user);
    if (voice !== "student") return { ok: false, error: RESEARCH_VOICE_TH[voice] };
    await setStudentResearchOptIn(member.id, input.researchOptIn);
    revalidatePath(`/hackathon/join/${input.token}`);
    return { ok: true };
  } catch (error) {
    console.error("[elemental-research] research choice failed:", error);
    return { ok: false, error: SYSTEM_ERROR };
  }
}

/**
 * The team's hand-in. Locked until every paid member of the team has a
 * parent's yes (under 20) and has answered the start questionnaire.
 */
/** A presigned PUT for one hand-in file, under the team's own prefix. */
export async function handInUploadUrl(input: {
  token: string;
  kind: HandInUploadKind;
  contentType: string;
  size: number;
}): Promise<{ ok: true; uploadUrl: string; ref: string } | { ok: false; error: string }> {
  try {
    if (!handInStarted()) return { ok: false, error: HAND_IN_NOT_YET_TH };
    if (!isHandInUploadKind(input?.kind)) return { ok: false, error: SYSTEM_ERROR };
    const problem = uploadProblem(input.kind, String(input.contentType), Number(input.size));
    if (problem) return { ok: false, error: problem };
    const owned = await ownedPaidRegistration(input.token);
    if ("error" in owned) return { ok: false, error: owned.error };
    // After the deadline only a team with no hand-in, or a late one, may upload (research.ts, lateHandIn).
    const saved = handInOpen() ? null : await getHandIn(owned.reg.eventSlug, teamKey(owned.reg.teamId, owned.reg.id));
    if (!handInAllowed(saved?.submittedAt)) return { ok: false, error: "ปิดรับผลงานแล้ว" };
    const prefix = handInPrefix(owned.reg.eventSlug, teamKey(owned.reg.teamId, owned.reg.id));
    const key = handInUploadKey(prefix, input.kind, input.contentType, crypto.randomUUID());
    const uploadUrl = await b2.getPresignedPutUrl(key, input.contentType, 3 * 3600);
    return { ok: true, uploadUrl, ref: key };
  } catch (error) {
    console.error("[elemental-handin] upload url failed:", error);
    return { ok: false, error: SYSTEM_ERROR };
  }
}

const MISSING_FILE = "ไฟล์ยังอัปโหลดไม่เสร็จ ลองอัปโหลดใหม่อีกครั้ง";

/** A file ref from the form as a public URL, checking a new upload is really there and not too big. */
async function fileUrl(
  ref: string,
  prefix: string,
  kind: HandInUploadKind,
  saved: readonly (string | null | undefined)[],
): Promise<{ url: string; key: string | null } | { error: string }> {
  const resolved = resolveRef(ref, prefix, kind, saved);
  if (!resolved) return { error: MISSING_FILE };
  if (resolved.kind === "saved") return { url: resolved.url, key: null };
  const head = await b2.headObject(resolved.key);
  if (!head) return { error: MISSING_FILE };
  if (head.size > HANDIN_UPLOADS[kind].maxBytes) return { error: `ไฟล์ใหญ่เกินไป ใช้${HANDIN_UPLOADS[kind].labelTh}` };
  return { url: b2.publicUrl(resolved.key), key: resolved.key };
}

export async function submitHandIn(input: {
  token: string;
  projectName: string;
  projectNameEn?: string;
  element: string;
  problemTh: string;
  problemEn?: string;
  description: string;
  solutionEn?: string;
  prototypeUrl?: string;
  video?: string;
  cover: string;
  screenshots: string[];
}): Promise<ActionResult> {
  try {
    if (!handInStarted()) return { ok: false, error: HAND_IN_NOT_YET_TH };
    const owned = await ownedPaidRegistration(input?.token);
    if ("error" in owned) return { ok: false, error: owned.error };
    // After the deadline only a team with no hand-in, or a late one, may hand in (research.ts, lateHandIn).
    const saved = handInOpen() ? null : await getHandIn(owned.reg.eventSlug, teamKey(owned.reg.teamId, owned.reg.id));
    if (!handInAllowed(saved?.submittedAt)) return { ok: false, error: "ปิดรับผลงานแล้ว" };
    const parsed = handInSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "ข้อมูลไม่ครบ" };
    const d = parsed.data;

    const team = await teamReadiness(owned.reg.teamId, owned.reg.id);
    const waiting = team.filter((m) => !m.ready).map((m) => m.name);
    if (waiting.length > 0) {
      return { ok: false, error: `ยังส่งไม่ได้ รอ ${waiting.join(", ")} ทำหัวข้อ "ก่อนเริ่ม" ให้ครบก่อน` };
    }

    const key = teamKey(owned.reg.teamId, owned.reg.id);
    const prefix = handInPrefix(owned.reg.eventSlug, key);
    const existing = await getHandIn(owned.reg.eventSlug, key);

    // The video: a new upload, or the one already handed in (an older entry may hold a YouTube link).
    let videoUrl = existing?.videoUrl ?? null;
    let videoKey: string | null = null;
    if (d.video && d.video !== existing?.videoUrl) {
      const v = await fileUrl(d.video, prefix, "video", []);
      if ("error" in v) return { ok: false, error: v.error };
      videoUrl = v.url;
      videoKey = v.key;
    }
    if (!videoUrl) return { ok: false, error: "อัปโหลดคลิปผลงานก่อนส่ง" };

    // The cover is optional (Angpao, 2026-12-10).
    let coverImageUrl: string | null = null;
    if (d.cover) {
      const cover = await fileUrl(d.cover, prefix, "cover", [existing?.coverImageUrl]);
      if ("error" in cover) return { ok: false, error: cover.error };
      coverImageUrl = cover.url;
    }
    const shots: string[] = [];
    for (const ref of d.screenshots) {
      const s = await fileUrl(ref, prefix, "screenshot", existing?.screenshotUrls ?? []);
      if ("error" in s) return { ok: false, error: s.error };
      shots.push(s.url);
    }

    // The element is the track, and the team may change it here (Angpao, 2026-12-10). Judges
    // and the Discord rooms follow the team's own element, so a change moves the team too.
    const element = d.element;
    if (owned.reg.teamId && (await loadTeamElement(owned.reg.teamId)) !== element) {
      const moved = await changeTeamElement({ registrationId: owned.reg.id, teamId: owned.reg.teamId, element });
      if (moved.state === "handed_in") return { ok: false, error: "ทีมส่งงานผ่าน Discord แล้ว เปลี่ยนธาตุไม่ได้ ทักสตาฟใน Discord" };
    }

    await saveHandIn({
      eventSlug: owned.reg.eventSlug,
      key,
      teamId: owned.reg.teamId,
      registrationId: owned.reg.id,
      userId: owned.userId,
      projectName: d.projectName,
      projectNameEn: d.projectNameEn || null,
      element,
      problemTh: d.problemTh,
      problemEn: d.problemEn || null,
      description: d.description,
      solutionEn: d.solutionEn || null,
      videoUrl,
      videoKey,
      prototypeUrl: d.prototypeUrl || null,
      coverImageUrl,
      screenshotUrls: shots,
    });
    revalidatePath(`/hackathon/join/${input.token}`);
    return { ok: true };
  } catch (error) {
    console.error("[elemental-handin] failed:", error);
    return { ok: false, error: SYSTEM_ERROR };
  }
}
