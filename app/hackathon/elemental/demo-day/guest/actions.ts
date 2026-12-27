"use server";

import { createHash } from "crypto";
import { headers } from "next/headers";
import { after } from "next/server";

import { GUEST_COPY } from "@/components/hackathon/elemental/demo-day/copy";
import { notifyConfirmCapReached, notifyGuestSignup } from "@/lib/hackathon/elemental/demo-day-guest-discord";
import { CONFIRMS_PER_HOUR, CONFIRMS_PER_IP_PER_HOUR, sendGuestEmail } from "@/lib/hackathon/elemental/demo-day-guest-email";
import { validateGuestSignup, type GuestField } from "@/lib/hackathon/elemental/demo-day-guests";
import { checkRateLimit } from "@/lib/expert-interview/rate-limiter";
import { countSignupsForInbox, saveGuestSignup } from "@/lib/supabase/elemental-demo-day-guests";

export type GuestFormState =
  | { status: "idle" }
  | { status: "error"; message: string; errors?: Partial<Record<GuestField, string>> }
  | { status: "sent"; name: string; heads: number };

/** Sign-ups per IP per hour. Loose: a company or school often shares one address. */
const GUEST_SIGNUPS_PER_IP_PER_HOUR = 20;
const GUEST_FIX_MESSAGE = GUEST_COPY.fixMessage;

// [TH-REVIEW] Draft copy: plain, polite Thai for adults, English beside it.
const GUEST_MESSAGES = {
  busy: "มีการส่งฟอร์มจากเครือข่ายนี้หลายครั้งในช่วงสั้น ๆ กรุณาลองใหม่ภายหลัง · Too many sign-ups from this network just now, please try again later",
  notSetUp: "ระบบยังบันทึกไม่ได้ กรุณาลองใหม่อีกครั้งในอีกสักครู่ · We cannot save yet, please try again in a moment",
  failed: "ส่งไม่สำเร็จ กรุณาลองใหม่อีกครั้ง · It did not send, please try again",
} as const;

async function clientIp(): Promise<string> {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "unknown";
}

/**
 * The confirmation email, after a new sign-up. The form needs no login, so it goes only to an
 * inbox's first sign-up ("x+1@" and "x+2@" are one inbox), at most CONFIRMS_PER_IP_PER_HOUR an hour
 * per network and CONFIRMS_PER_HOUR across everyone. Never throws.
 */
async function confirmByEmail(email: string, ipKey: string): Promise<void> {
  try {
    if ((await countSignupsForInbox(email)) > 1) return;
    // One network can't use up the shared cap: it gets a few confirmations an hour of its own first.
    const perIp = await checkRateLimit(`demo-day-guest:confirm-email:${ipKey}`, CONFIRMS_PER_IP_PER_HOUR);
    if (!perIp.allowed) return;
    const { allowed, remaining } = await checkRateLimit("demo-day-guest:confirm-email:all", CONFIRMS_PER_HOUR);
    if (!allowed) {
      console.warn("[demo day guests] confirmation skipped: hourly cap reached");
      return;
    }
    // The send that reaches the cap tells staff once, so a flood is seen.
    if (remaining === 0) await notifyConfirmCapReached();
    await sendGuestEmail(email, "confirm");
  } catch (error) {
    console.error("[demo day guests] confirmation failed", error instanceof Error ? error.message : "error");
  }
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

  // Typos cost nothing: they are answered before the rate limit or the database.
  if (!result.ok) return { status: "error", message: GUEST_FIX_MESSAGE, errors: result.errors };

  // On Vercel, x-forwarded-for is set by the platform from the connecting address, not passed through.
  const ipKey = createHash("sha256").update(`demo-day-guest:ip:${await clientIp()}`).digest("hex");
  try {
    const limit = await checkRateLimit(ipKey, GUEST_SIGNUPS_PER_IP_PER_HOUR);
    if (!limit.allowed) return { status: "error", message: GUEST_MESSAGES.busy };
  } catch (error) {
    // Fail closed, like the sign-in limiter. Never log the key or the address.
    console.error("[demo day guests] rate limit failed", error instanceof Error ? error.message : "error");
    return { status: "error", message: GUEST_MESSAGES.failed };
  }

  try {
    const saved = await saveGuestSignup(result.input);
    // A contact that is already signed up gets the same "sent" screen as a new one, so the form
    // never tells a stranger who is coming. Nothing is overwritten; the screen says how to correct.
    if (saved.state === "not_set_up") return { status: "error", message: GUEST_MESSAGES.notSetUp };
    // Staff hear about new guests on Discord, after the response so the guest never waits.
    // A repeat contact is not news.
    if (saved.state === "saved") {
      const input = result.input;
      after(async () => {
        await Promise.all([notifyGuestSignup(input), input.email ? confirmByEmail(input.email, ipKey) : null]);
      });
    }
  } catch (error) {
    // Only the error's own message (a table name and Postgres code), never the form.
    console.error("[demo day guests] save failed", error instanceof Error ? error.message : "error");
    return { status: "error", message: GUEST_MESSAGES.failed };
  }
  return { status: "sent", name: result.input.name, heads: 1 + result.input.companions.length };
}
