"use server";

import { cookies, headers } from "next/headers";
import { revalidatePath } from "next/cache";

import { SHIFT_PAYMENT } from "@/lib/content/shift-cohort";
import { emailDomain } from "@/lib/hackathon/elemental/parent-email-guard";
import {
  OTHER_LINK_OPENED,
  PARENT_PAGE_PATH,
  parentFormMatches,
  parentTokenFrom,
} from "@/lib/hackathon/elemental/parent-session";
import { PARENT_RELATIONSHIPS, parentState } from "@/lib/hackathon/elemental/research";
import { buildElementalParentNotice, type ParentNoticeKind } from "@/lib/hackathon/elemental/research-email";
import {
  findParentTarget,
  recordParentDecision,
  setParentResearchChoice,
  withdrawParentConsent,
  type ParentSignature,
  type ParentTarget,
} from "@/lib/supabase/hackathon-research";
import { configuredParentEmailTransport } from "@/lib/trials/parent-email";

type Result = { ok: true } | { ok: false; error: string };

const LINK_DEAD = `ลิงก์นี้ใช้ไม่ได้แล้วค่ะ ถ้ายังไม่ได้ตอบ ขอลิงก์ใหม่จากนักเรียนได้เลยค่ะ ถ้าตอบไปแล้ว ทักไลน์ ${SHIFT_PAYMENT.lineId} ได้เลยค่ะ`;
// The page sat open past the cookie's hour.
const REOPEN = "เปิดลิงก์ที่ได้รับอีกครั้งนะคะ แล้วลองใหม่ค่ะ";
const ALREADY_AGREED = "บันทึกความยินยอมไว้แล้วค่ะ";
const SYSTEM_ERROR = `ระบบขัดข้อง ลองใหม่อีกครั้ง หรือทักไลน์ ${SHIFT_PAYMENT.lineId} ได้เลยค่ะ`;
const RELATIONSHIPS = new Set<string>(PARENT_RELATIONSHIPS);

/**
 * The parent's link token, from the short-lived httpOnly cookie the emailed
 * link set (lib/hackathon/elemental/parent-session.ts), and only when it is
 * the link this page was opened from: a parent with two children may have
 * opened the other child's link since (parentFormId). Never from the client:
 * the page holds no token.
 */
async function parentTokenFor(formId: unknown): Promise<{ token: string } | { error: string }> {
  const token = parentTokenFrom((await cookies()).getAll());
  if (!token) return { error: REOPEN };
  if (!parentFormMatches(token, formId)) return { error: OTHER_LINK_OPENED };
  return { token };
}

/** Where the parent answered from, kept with their typed name as the signature record. */
async function requestOrigin(): Promise<Pick<ParentSignature, "ip" | "userAgent">> {
  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || null;
  return { ip, userAgent: h.get("user-agent")?.slice(0, 400) ?? null };
}

/**
 * Tells the sign-up's contact email that a parent withdrew (security review
 * of #451). Skipped when the contact is the parent's own address. A failed
 * notice never fails the parent's answer. An answer sends nothing since
 * 2026-12-10 (Big: fewer emails): the student's home shows it, and the
 * parent may now sign on the student's own phone, which a notice to the
 * student's own inbox never guarded against.
 */
async function noticeToContact(target: ParentTarget, kind: ParentNoticeKind): Promise<void> {
  const to = target.contactEmail;
  if (!to || to === target.parent_email?.trim().toLowerCase()) return;
  try {
    const result = await configuredParentEmailTransport().send({
      to,
      ...buildElementalParentNotice({ nickname: target.nickname || target.full_name, kind }),
      idempotencyKey: `elemental-parent-notice-${kind}-${target.id}-${new Date().toISOString().slice(0, 16)}`,
    });
    if (!result.ok) console.error(`[elemental-parent] contact notice not sent: ${result.code}`);
  } catch (error) {
    console.error("[elemental-parent] contact notice failed:", error instanceof Error ? error.message : error);
  }
}

const NAME_NEEDED = "พิมพ์ชื่อ-นามสกุลผู้ปกครองก่อนนะคะ";

/** The research answer as sent, or null: it is optional and never assumed (Big, 2026-12-01). */
function researchAnswer(value: unknown): boolean | null {
  return value === true ? true : value === false ? false : null;
}

/**
 * The parent's answer from their emailed link: one tap on the page (Big,
 * 2026-12-01). No account: the link token is the credential. The tap is the
 * deliberate act; opening the emailed link records nothing, since mail
 * scanners open links too. The parent signs with the name given at sign-up
 * unless they type another; the relationship and the research answer are
 * optional.
 */
export async function submitElementalParentDecision(input: {
  agree: boolean;
  /** Only when the parent changed it: otherwise the parent's name from the sign-up. */
  parentName?: string;
  /** Optional: one of PARENT_RELATIONSHIPS, or left out. */
  relationship?: string | null;
  /** Optional, never pre-selected: null when not answered. */
  researchOptIn?: boolean | null;
  /** The page's link (parent-session.ts, parentFormId). */
  formId: string;
}): Promise<Result> {
  // Server actions are callable directly, so don't trust the client's types.
  if (typeof input?.agree !== "boolean") return { ok: false, error: LINK_DEAD };
  const typedName = typeof input.parentName === "string" ? input.parentName.trim().slice(0, 120) : "";
  if (typedName && typedName.length < 2) return { ok: false, error: NAME_NEEDED };
  const relationship = typeof input.relationship === "string" && input.relationship ? input.relationship : null;
  if (relationship !== null && !RELATIONSHIPS.has(relationship)) return { ok: false, error: "เลือกความเกี่ยวข้องอีกครั้งนะคะ" };
  const research = researchAnswer(input.researchOptIn);

  try {
    const link = await parentTokenFor(input.formId);
    if ("error" in link) return { ok: false, error: link.error };
    const { token } = link;
    const target = await findParentTarget(token);
    if (!target) return { ok: false, error: LINK_DEAD };
    const state = parentState(target);
    if (state === "agreed") return { ok: false, error: ALREADY_AGREED };
    // A parent who withdrew may answer again (Big, 2026-12-05).
    if (state === "not_needed") return { ok: false, error: LINK_DEAD };
    const parentName = typedName || (target.parent_name ?? "").trim().slice(0, 120);
    if (parentName.length < 2) return { ok: false, error: NAME_NEEDED };

    const saved = await recordParentDecision(
      token,
      { agree: input.agree, researchOptIn: input.agree ? research : false },
      { parentName, relationship, ...(await requestOrigin()) },
    );
    // The update itself refuses an already-agreed row, so a racing answer lands here too.
    if (!saved) return { ok: false, error: ALREADY_AGREED };
    console.info(`[elemental-parent] answer recorded (domain ${emailDomain(target.parent_email)})`);
    revalidatePath(PARENT_PAGE_PATH);
    return { ok: true };
  } catch (error) {
    console.error("[elemental-parent] decision failed:", error);
    return { ok: false, error: SYSTEM_ERROR };
  }
}

/** After agreeing, the parent may change the research choice alone. */
export async function changeElementalParentResearch(researchOptIn: boolean, formId: string): Promise<Result> {
  if (typeof researchOptIn !== "boolean") return { ok: false, error: LINK_DEAD };
  try {
    const link = await parentTokenFor(formId);
    if ("error" in link) return { ok: false, error: link.error };
    const changed = await setParentResearchChoice(link.token, researchOptIn);
    if (!changed) return { ok: false, error: LINK_DEAD };
    revalidatePath(PARENT_PAGE_PATH);
    return { ok: true };
  } catch (error) {
    console.error("[elemental-parent] research choice failed:", error);
    return { ok: false, error: SYSTEM_ERROR };
  }
}

/** Withdraws everything, research included. */
export async function withdrawElementalParentDecision(formId: string): Promise<Result> {
  try {
    const link = await parentTokenFor(formId);
    if ("error" in link) return { ok: false, error: link.error };
    const { token } = link;
    const target = await findParentTarget(token);
    if (!target) return { ok: false, error: LINK_DEAD };
    const withdrawn = await withdrawParentConsent(token);
    if (!withdrawn) return { ok: false, error: LINK_DEAD };
    console.info(`[elemental-parent] withdrawal recorded (domain ${emailDomain(target.parent_email)})`);
    await noticeToContact(target, "withdrew");
    revalidatePath(PARENT_PAGE_PATH);
    return { ok: true };
  } catch (error) {
    console.error("[elemental-parent] withdraw failed:", error);
    return { ok: false, error: SYSTEM_ERROR };
  }
}
