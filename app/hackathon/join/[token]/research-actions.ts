"use server";

import { revalidatePath } from "next/cache";

import { SHIFT_PAYMENT } from "@/lib/content/shift-cohort";
import { configuredParentEmailTransport } from "@/lib/trials/parent-email";
import { sha256Hex } from "@/lib/seedstack/tokens";
import {
  handInOpen,
  handInSchema,
  needsParent,
  parentEmailSchema,
  parentState,
  teamKey,
  thaiShortDate,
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
import { ownsRegistration } from "@/lib/hackathon/elemental/research-owner";
import { createClient } from "@/utils/supabase/server";

export type ActionResult = { ok: true } | { ok: false; error: string };

const SYSTEM_ERROR = `ระบบขัดข้อง ลองใหม่อีกครั้ง หรือทักไลน์ ${SHIFT_PAYMENT.lineId}`;
const NOT_YOURS = "หน้านี้เป็นของบัญชีอื่น เข้าด้วยบัญชีที่ใช้เข้างานก่อนนะ";

/**
 * The pay token in the URL is shared freely (a parent may pay from it), so
 * every step here also needs the signed-in account the sign-up is linked to:
 * the one made when connecting Discord.
 */
async function ownedPaidRegistration(
  token: unknown,
): Promise<{ reg: OwnedRegistration; userId: string } | { error: string }> {
  if (typeof token !== "string") return { error: NOT_YOURS };
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "เข้าสู่ระบบก่อนนะ" };
  const reg = await getRegistrationForResearch(token);
  if (!reg || reg.status !== "paid") return { error: "หน้านี้ยังไม่ได้ยืนยันที่นั่ง" };
  if (!reg.userId || !ownsRegistration(reg, user)) return { error: NOT_YOURS };
  return { reg, userId: user.id };
}

function memberOf(reg: OwnedRegistration, memberId: unknown) {
  return typeof memberId === "string" ? reg.members.find((m) => m.id === memberId) ?? null : null;
}

/** Saves the parent's email and sends them the sign-off link. Also resends. */
export async function sendParentLink(input: { token: string; memberId: string; parentEmail: string }): Promise<ActionResult> {
  try {
    const owned = await ownedPaidRegistration(input?.token);
    if ("error" in owned) return { ok: false, error: owned.error };
    const member = memberOf(owned.reg, input.memberId);
    if (!member) return { ok: false, error: SYSTEM_ERROR };
    if (!needsParent(member.age)) return { ok: false, error: "อายุ 20 ปีขึ้นไป ไม่ต้องให้ผู้ปกครองยืนยัน" };
    const state = parentState(member);
    if (state === "agreed") return { ok: false, error: "ผู้ปกครองยืนยันแล้ว" };
    if (state === "withdrawn") return { ok: false, error: `ผู้ปกครองถอนความยินยอมแล้ว ทักไลน์ ${SHIFT_PAYMENT.lineId}` };

    const parsed = parentEmailSchema.safeParse(input.parentEmail);
    if (!parsed.success) return { ok: false, error: "อีเมลผู้ปกครองไม่ถูกต้อง" };
    const email = parsed.data;
    if (parentEmailCapReached(await parentEmailsSentToday(email))) {
      return { ok: false, error: `วันนี้ส่งไปที่อีเมลนี้ครบ 3 ครั้งแล้ว ลองใหม่พรุ่งนี้ หรือทักไลน์ ${SHIFT_PAYMENT.lineId}` };
    }

    const link = await setParentLink(member.id, email);
    if (!link) return { ok: false, error: "ผู้ปกครองยืนยันแล้ว" };
    const nickname = member.nickname || member.full_name;
    const result = await configuredParentEmailTransport().send({
      to: email,
      ...buildElementalParentEmail({ nickname, url: elementalParentUrl(link.token), until: thaiShortDate(link.expiresAt) }),
      idempotencyKey: `elemental-parent-${sha256Hex(link.token).slice(0, 32)}`,
    });
    if (!result.ok) {
      console.error(`[elemental-parent] email not sent: ${result.code}`);
      return { ok: false, error: `ส่งอีเมลไม่สำเร็จ ลองใหม่ หรือทักไลน์ ${SHIFT_PAYMENT.lineId}` };
    }
    await markParentEmailSent(member.id);
    revalidatePath(`/hackathon/join/${input.token}`);
    return { ok: true };
  } catch (error) {
    console.error("[elemental-parent] send failed:", error);
    return { ok: false, error: SYSTEM_ERROR };
  }
}

/** One member's questionnaire for one phase. Start also records the research choice. */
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
    if (input.phase !== "start" && input.phase !== "end") return { ok: false, error: SYSTEM_ERROR };
    if (input.phase === "start" && typeof input.researchOptIn !== "boolean") {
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
      studentResearchOptIn: input.phase === "start" ? input.researchOptIn : undefined,
    });
    revalidatePath(`/hackathon/join/${input.token}`);
    return { ok: true };
  } catch (error) {
    console.error("[elemental-research] questionnaire failed:", error);
    return { ok: false, error: SYSTEM_ERROR };
  }
}

/** The student changes their own research choice later. */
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
