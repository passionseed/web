"use server";

import { createHash } from "crypto";
import { headers } from "next/headers";

import { validateGuestSignup, type GuestField } from "@/lib/hackathon/elemental/demo-day-guests";
import { checkRateLimit } from "@/lib/expert-interview/rate-limiter";
import { saveGuestSignup } from "@/lib/supabase/elemental-demo-day-guests";

export type GuestFormState =
  | { status: "idle" }
  | { status: "error"; message: string; errors?: Partial<Record<GuestField, string>> }
  | { status: "sent"; name: string; heads: number };

/** Sign-ups per IP per hour. Loose: a company or school often shares one address. */
const GUEST_SIGNUPS_PER_IP_PER_HOUR = 20;

// [TH-REVIEW] Draft copy: plain, polite Thai for adults.
const GUEST_MESSAGES = {
  fix: "ข้อมูลยังไม่ครบ กรุณาตรวจช่องที่มีข้อความสีแดง",
  duplicate: "อีเมลหรือเบอร์โทรนี้ลงทะเบียนไว้แล้ว หากต้องการแก้ไขชื่อบนป้าย กรุณาแจ้งทีมงาน",
  busy: "มีการส่งฟอร์มจากเครือข่ายนี้หลายครั้งในช่วงสั้น ๆ กรุณาลองใหม่อีกครั้งภายหลัง",
  notSetUp: "ระบบยังบันทึกไม่ได้ กรุณาลองใหม่อีกครั้งในอีกสักครู่",
  failed: "ส่งไม่สำเร็จ กรุณาลองใหม่อีกครั้ง",
} as const;

async function clientIp(): Promise<string> {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "unknown";
}

/**
 * A guest signs up for Demo Day. No login. Everything is checked here, on the server:
 * a honeypot, a rate limit, then every field. Nothing the guest typed is logged.
 */
export async function submitGuestSignup(_prev: GuestFormState, formData: FormData): Promise<GuestFormState> {
  const raw = {
    name: formData.get("name"),
    organisation: formData.get("organisation"),
    guestType: formData.get("guestType"),
    email: formData.get("email"),
    phone: formData.get("phone"),
    companions: formData.getAll("companion"),
    photoOk: formData.get("photoOk"),
    wish: formData.get("wish"),
  };
  const result = validateGuestSignup(raw);

  // A bot fills the hidden "website" field. Say it worked and save nothing.
  const trap = formData.get("website");
  if (typeof trap === "string" && trap.trim() !== "") {
    return { status: "sent", name: result.ok ? result.input.name : "", heads: 1 };
  }

  try {
    const key = createHash("sha256").update(`demo-day-guest:ip:${await clientIp()}`).digest("hex");
    const limit = await checkRateLimit(key, GUEST_SIGNUPS_PER_IP_PER_HOUR);
    if (!limit.allowed) return { status: "error", message: GUEST_MESSAGES.busy };
  } catch (error) {
    // Fail closed, like the sign-in limiter. Never log the key or the address.
    console.error("[demo day guests] rate limit failed", error instanceof Error ? error.message : "error");
    return { status: "error", message: GUEST_MESSAGES.failed };
  }

  if (!result.ok) return { status: "error", message: GUEST_MESSAGES.fix, errors: result.errors };

  try {
    const saved = await saveGuestSignup(result.input);
    if (saved.state === "duplicate") return { status: "error", message: GUEST_MESSAGES.duplicate };
    if (saved.state === "not_set_up") return { status: "error", message: GUEST_MESSAGES.notSetUp };
  } catch (error) {
    // Only the error's own message (a table name and Postgres code), never the form.
    console.error("[demo day guests] save failed", error instanceof Error ? error.message : "error");
    return { status: "error", message: GUEST_MESSAGES.failed };
  }
  return { status: "sent", name: result.input.name, heads: 1 + result.input.companions.length };
}
