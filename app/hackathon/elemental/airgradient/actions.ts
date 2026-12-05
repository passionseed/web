"use server";

import { revalidatePath } from "next/cache";

import { kitRequestsOpen, validateKitRequest, type KitField } from "@/lib/hackathon/elemental/airgradient-kits";
import { createKitRequest, loadKitContext } from "@/lib/supabase/elemental-kit-requests";
import { createClient } from "@/utils/supabase/server";

export type KitFormState =
  | { status: "idle" }
  | { status: "error"; message: string; errors?: Partial<Record<KitField, string>> }
  | { status: "sent" };

// [TH-REVIEW] DRAFT copy.
const MESSAGES = {
  signedOut: "เข้าสู่ระบบก่อน แล้วส่งคำขออีกครั้ง",
  notEligible: "ทีมต้องเลือกธาตุก่อน แล้วค่อยส่งคำขอ",
  requested: "ทีมของคุณส่งคำขอไปแล้ว ทีมละ 1 คำขอ",
  closed: "ปิดรับคำขอแล้ว (อาทิตย์ 6 ธ.ค. 09:00 น.)",
  fix: "ยังกรอกไม่ครบ ดูช่องที่มีข้อความสีส้ม",
  notSetUp: "ระบบยังบันทึกไม่ได้ ลองใหม่อีกครั้งในอีกสักครู่",
  failed: "ส่งไม่สำเร็จ ลองใหม่อีกครั้ง",
} as const;

/**
 * A team asks for a kit. Everything is checked again here, on the server:
 * signed in, paid seat on a team with an element, no request yet, before the deadline,
 * and every field. The shipping fields go only to the database: never logged,
 * never returned.
 */
export async function submitKitRequest(_prev: KitFormState, formData: FormData): Promise<KitFormState> {
  const now = new Date();
  if (!kitRequestsOpen(now)) return { status: "error", message: MESSAGES.closed };
  const {
    data: { user },
  } = await (await createClient()).auth.getUser();
  if (!user || user.is_anonymous) return { status: "error", message: MESSAGES.signedOut };

  let ctx;
  try {
    ctx = await loadKitContext(user, now);
  } catch (error) {
    console.error("[kit requests] context failed", error instanceof Error ? error.message : "error");
    return { status: "error", message: MESSAGES.failed };
  }
  if (ctx.gate.kind === "requested") return { status: "error", message: MESSAGES.requested };
  if (ctx.gate.kind === "closed") return { status: "error", message: MESSAGES.closed };
  if (ctx.gate.kind !== "open" || !ctx.registrationId || !ctx.teamId || ctx.element !== "air") {
    return { status: "error", message: MESSAGES.notEligible };
  }

  const raw: Record<string, unknown> = {};
  for (const key of ["kitType", "why", "how", "data", "recipientName", "address", "phone"]) raw[key] = formData.get(key);
  const result = validateKitRequest(raw);
  if (!result.ok) return { status: "error", message: MESSAGES.fix, errors: result.errors };

  try {
    const saved = await createKitRequest({
      registrationId: ctx.registrationId,
      teamId: ctx.teamId,
      element: ctx.element,
      boardUrl: ctx.boardUrl,
      request: result.request,
      shipping: result.shipping,
    });
    if (saved.state === "duplicate") return { status: "error", message: MESSAGES.requested };
    if (saved.state === "not_set_up") return { status: "error", message: MESSAGES.notSetUp };
  } catch (error) {
    // Only the error's own message (a table name and Postgres code), never the form.
    console.error("[kit requests] save failed", error instanceof Error ? error.message : "error");
    return { status: "error", message: MESSAGES.failed };
  }
  revalidatePath("/hackathon/elemental/airgradient");
  return { status: "sent" };
}
