"use server";

import { revalidatePath } from "next/cache";

import { PRIZE_CLAIM_PATH, prizeClaimsOpen, validatePrizeClaim, type PrizeField } from "@/lib/hackathon/elemental/airgradient-prizes";
import { loadPrizeClaimContext, savePrizeClaim } from "@/lib/supabase/elemental-prize-claims";
import { createClient } from "@/utils/supabase/server";

export type PrizeFormState =
  | { status: "idle" }
  | { status: "error"; message: string; errors?: Partial<Record<PrizeField, string>> }
  | { status: "saved" };

// [TH-REVIEW] DRAFT copy.
const MESSAGES = {
  signedOut: "เข้าสู่ระบบก่อน แล้วส่งอีกครั้ง",
  notWinner: "หน้านี้สำหรับ 5 ทีมที่ได้รางวัลจาก AirGradient เท่านั้น",
  shipped: "ส่งเครื่องให้ทีมแล้ว แก้คำตอบไม่ได้แล้ว",
  closed: "ปิดรับคำตอบแล้ว",
  fix: "ยังกรอกไม่ครบ ดูช่องที่มีข้อความสีส้ม",
  notSetUp: "ระบบยังบันทึกไม่ได้ ลองใหม่อีกครั้งในอีกสักครู่",
  failed: "ส่งไม่สำเร็จ ลองใหม่อีกครั้ง",
} as const;

/**
 * A prize team sends or changes its answer. Everything is checked again here,
 * on the server: signed in, a paid member of one of the 5 prize teams, before
 * the deadline, monitor not shipped yet, and every field. Delivery details and
 * the email go only to the database: never logged, never returned.
 */
export async function submitPrizeClaim(_prev: PrizeFormState, formData: FormData): Promise<PrizeFormState> {
  const now = new Date();
  if (!prizeClaimsOpen(now)) return { status: "error", message: MESSAGES.closed };
  const {
    data: { user },
  } = await (await createClient()).auth.getUser();
  if (!user || user.is_anonymous) return { status: "error", message: MESSAGES.signedOut };

  let ctx;
  try {
    ctx = await loadPrizeClaimContext(user, now);
  } catch (error) {
    console.error("[prize claims] context failed", error instanceof Error ? error.message : "error");
    return { status: "error", message: MESSAGES.failed };
  }
  if (ctx.gate.kind === "shipped") return { status: "error", message: MESSAGES.shipped };
  if (ctx.gate.kind === "closed") return { status: "error", message: MESSAGES.closed };
  if (ctx.gate.kind !== "open" || !ctx.registrationId || !ctx.teamId) return { status: "error", message: MESSAGES.notWinner };

  const raw: Record<string, unknown> = {};
  for (const key of ["choice", "recipientName", "phone", "address", "postalCode", "note", "email"]) raw[key] = formData.get(key);
  const result = validatePrizeClaim(raw);
  if (!result.ok) return { status: "error", message: MESSAGES.fix, errors: result.errors };

  try {
    const saved = await savePrizeClaim({ teamId: ctx.teamId, registrationId: ctx.registrationId, claim: result.claim });
    if (saved.state === "shipped") return { status: "error", message: MESSAGES.shipped };
    if (saved.state === "not_set_up") return { status: "error", message: MESSAGES.notSetUp };
  } catch (error) {
    // Only the error's own message (a table name and Postgres code), never the form.
    console.error("[prize claims] save failed", error instanceof Error ? error.message : "error");
    return { status: "error", message: MESSAGES.failed };
  }
  revalidatePath(PRIZE_CLAIM_PATH);
  return { status: "saved" };
}
