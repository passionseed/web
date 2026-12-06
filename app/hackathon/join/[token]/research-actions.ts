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
export async function submitHandIn(input: {
  token: string;
  projectName: string;
  videoUrl: string;
  description: string;
  prototypeUrl?: string;
}): Promise<ActionResult> {
  try {
    if (!handInStarted()) return { ok: false, error: HAND_IN_NOT_YET_TH };
    if (!handInOpen()) return { ok: false, error: "ปิดรับผลงานแล้ว" };
    const owned = await ownedPaidRegistration(input?.token);
    if ("error" in owned) return { ok: false, error: owned.error };
    const parsed = handInSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "ข้อมูลไม่ครบ" };

    const team = await teamReadiness(owned.reg.teamId, owned.reg.id);
    const waiting = team.filter((m) => !m.ready).map((m) => m.name);
    if (waiting.length > 0) {
      return { ok: false, error: `ยังส่งไม่ได้ รอ ${waiting.join(", ")} ทำหัวข้อ "ก่อนเริ่ม" ให้ครบก่อน` };
    }

    await saveHandIn({
      eventSlug: owned.reg.eventSlug,
      key: teamKey(owned.reg.teamId, owned.reg.id),
      teamId: owned.reg.teamId,
      registrationId: owned.reg.id,
      userId: owned.userId,
      projectName: parsed.data.projectName,
      videoUrl: parsed.data.videoUrl,
      description: parsed.data.description,
      prototypeUrl: parsed.data.prototypeUrl || null,
    });
    revalidatePath(`/hackathon/join/${input.token}`);
    return { ok: true };
  } catch (error) {
    console.error("[elemental-handin] failed:", error);
    return { ok: false, error: SYSTEM_ERROR };
  }
}
