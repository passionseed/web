"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";

import { SHIFT_PAYMENT } from "@/lib/content/shift-cohort";
import { PARENT_RELATIONSHIPS, parentState } from "@/lib/hackathon/elemental/research";
import { ELEMENTAL_PARENT_PREFIX } from "@/lib/hackathon/elemental/research-email";
import {
  findParentTarget,
  recordParentDecision,
  setParentResearchChoice,
  withdrawParentConsent,
  type ParentSignature,
} from "@/lib/supabase/hackathon-research";

type Result = { ok: true } | { ok: false; error: string };

const LINK_DEAD = `ลิงก์นี้ใช้ไม่ได้แล้วค่ะ ถ้ายังไม่ได้ตอบ ขอลิงก์ใหม่จากนักเรียนได้เลยค่ะ ถ้าตอบไปแล้ว ทักไลน์ ${SHIFT_PAYMENT.lineId} ได้เลยค่ะ`;
const ALREADY_AGREED = "บันทึกความยินยอมไว้แล้วค่ะ";
const SYSTEM_ERROR = `ระบบขัดข้อง ลองใหม่อีกครั้ง หรือทักไลน์ ${SHIFT_PAYMENT.lineId} ได้เลยค่ะ`;
const RELATIONSHIPS = new Set<string>(PARENT_RELATIONSHIPS);

/** Where the parent answered from, kept with their typed name as the signature record. */
async function requestOrigin(): Promise<Pick<ParentSignature, "ip" | "userAgent">> {
  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || null;
  return { ip, userAgent: h.get("user-agent")?.slice(0, 400) ?? null };
}

/** The parent's answer from their emailed link. No account: the link token is the credential. */
export async function submitElementalParentDecision(input: {
  token: string;
  agree: boolean;
  parentName: string;
  relationship: string;
  confirmed: boolean;
  /** Required either way when agreeing: research yes or no. */
  researchOptIn: boolean | null;
}): Promise<Result> {
  // Server actions are callable directly, so don't trust the client's types.
  if (typeof input?.token !== "string" || typeof input.agree !== "boolean") return { ok: false, error: LINK_DEAD };
  const parentName = typeof input.parentName === "string" ? input.parentName.trim().slice(0, 120) : "";
  if (parentName.length < 2) return { ok: false, error: "พิมพ์ชื่อ-นามสกุลผู้ปกครองก่อนนะคะ" };
  if (!RELATIONSHIPS.has(input.relationship)) return { ok: false, error: "เลือกความเกี่ยวข้องก่อนนะคะ" };
  if (input.agree && input.confirmed !== true) return { ok: false, error: "ติ๊กยืนยันว่าอ่านรายละเอียดแล้วก่อนนะคะ" };
  if (input.agree && typeof input.researchOptIn !== "boolean") {
    return { ok: false, error: "เลือกคำตอบเรื่องงานวิจัยก่อนนะคะ เลือกไม่ยินยอมก็ยังให้เข้าร่วมงานได้ค่ะ" };
  }

  try {
    const target = await findParentTarget(input.token);
    if (!target) return { ok: false, error: LINK_DEAD };
    const state = parentState(target);
    if (state === "agreed") return { ok: false, error: ALREADY_AGREED };
    if (state === "withdrawn" || state === "not_needed") return { ok: false, error: LINK_DEAD };

    const saved = await recordParentDecision(
      input.token,
      { agree: input.agree, researchOptIn: input.agree && input.researchOptIn === true },
      { parentName, relationship: input.relationship, ...(await requestOrigin()) },
    );
    // The update itself refuses an already-agreed row, so a racing answer lands here too.
    if (!saved) return { ok: false, error: ALREADY_AGREED };
    revalidatePath(`${ELEMENTAL_PARENT_PREFIX}${input.token}`);
    return { ok: true };
  } catch (error) {
    console.error("[elemental-parent] decision failed:", error);
    return { ok: false, error: SYSTEM_ERROR };
  }
}

/** After agreeing, the parent may change the research choice alone. */
export async function changeElementalParentResearch(token: string, researchOptIn: boolean): Promise<Result> {
  if (typeof token !== "string" || typeof researchOptIn !== "boolean") return { ok: false, error: LINK_DEAD };
  try {
    const changed = await setParentResearchChoice(token, researchOptIn);
    if (!changed) return { ok: false, error: LINK_DEAD };
    revalidatePath(`${ELEMENTAL_PARENT_PREFIX}${token}`);
    return { ok: true };
  } catch (error) {
    console.error("[elemental-parent] research choice failed:", error);
    return { ok: false, error: SYSTEM_ERROR };
  }
}

/** Withdraws everything, research included. */
export async function withdrawElementalParentDecision(token: string): Promise<Result> {
  if (typeof token !== "string") return { ok: false, error: LINK_DEAD };
  try {
    const withdrawn = await withdrawParentConsent(token);
    if (!withdrawn) return { ok: false, error: LINK_DEAD };
    revalidatePath(`${ELEMENTAL_PARENT_PREFIX}${token}`);
    return { ok: true };
  } catch (error) {
    console.error("[elemental-parent] withdraw failed:", error);
    return { ok: false, error: SYSTEM_ERROR };
  }
}
