"use server";

import { cookies } from "next/headers";

import { COPY } from "@/components/hackathon/elemental/demo-day-rsvp/copy";
import { ddParentFormMatches, ddParentTokenFrom } from "@/lib/hackathon/elemental/demo-day-parent-session";
import { parentSignSchema } from "@/lib/hackathon/elemental/demo-day-rsvp";
import { requestOrigin } from "@/lib/hackathon/elemental/request-origin";
import { findByParentToken, saveParentSignature } from "@/lib/supabase/elemental-demo-day-rsvp";

const REOPEN = "เปิดลิงก์ที่นักเรียนส่งมาอีกครั้งนะคะ แล้วลองใหม่ค่ะ";
const OTHER_LINK = "ยังไม่ได้บันทึกค่ะ มีการเปิดลิงก์ของนักเรียนอีกคนหลังจากเปิดหน้านี้ เปิดลิงก์ของน้องคนนี้อีกครั้งแล้วลองใหม่นะคะ";
const DEAD = "ลิงก์นี้ใช้ไม่ได้แล้วค่ะ ขอลิงก์ใหม่จากนักเรียนได้เลยค่ะ";

/** A parent signs from the link the student shared (mode link). Who they sign for comes from the cookie, never the page. */
export async function signByLink(formId: string, raw: unknown): Promise<{ ok: true } | { ok: false; error: string }> {
  const token = ddParentTokenFrom((await cookies()).getAll());
  if (!token) return { ok: false, error: REOPEN };
  if (!ddParentFormMatches(token, formId)) return { ok: false, error: OTHER_LINK };
  const parsed = parentSignSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: COPY.invalid };
  try {
    const found = await findByParentToken(token);
    if (!found) return { ok: false, error: DEAD };
    const r = await saveParentSignature(found.student.memberId, { ...parsed.data, mode: "link", ...(await requestOrigin()) });
    if (r === "ok") return { ok: true };
    return { ok: false, error: r === "not_drawn" ? COPY.notDrawn : r === "not_attending" ? COPY.notAttending : COPY.notInvited };
  } catch (error) {
    console.error("[demo day parent] sign failed", error instanceof Error ? error.message : "error");
    return { ok: false, error: COPY.systemError };
  }
}
