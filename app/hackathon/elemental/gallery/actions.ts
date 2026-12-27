"use server";

import { headers } from "next/headers";
import { after } from "next/server";

import { checkRateLimit } from "@/lib/expert-interview/rate-limiter";
import { demoPagesAllowed } from "@/lib/hackathon/elemental/demo-gate";
import { validateContact, type ContactField } from "@/lib/hackathon/elemental/gallery-contact";
import { notifyGalleryContact } from "@/lib/hackathon/elemental/gallery-contact-discord";
import { DEMO_GALLERY } from "@/lib/hackathon/elemental/gallery-demo";
import { getGalleryEntry } from "@/lib/supabase/elemental-gallery";
import { saveContact } from "@/lib/supabase/elemental-gallery-contacts";

export type ContactFormState =
  | { status: "idle" }
  | { status: "error"; message: string; errors?: Partial<Record<ContactField, string>> }
  | { status: "sent" };

/** Requests per IP per hour. Loose: a company or school often shares one address. */
const CONTACTS_PER_IP_PER_HOUR = 10;

// [TH-REVIEW] Draft copy: plain, polite Thai for adults, English beside it.
const MESSAGES = {
  fix: "ยังส่งไม่ได้ กรุณาแก้ช่องที่มีข้อความเตือน · Not sent yet, please fix the marked fields",
  busy: "มีการส่งฟอร์มจากเครือข่ายนี้หลายครั้งในช่วงสั้น ๆ กรุณาลองใหม่ภายหลัง · Too many messages from this network just now, please try again later",
  gone: "ผลงานนี้ไม่ได้อยู่ในแกลเลอรีแล้ว · This project is no longer in the gallery",
  failed: "ส่งไม่สำเร็จ กรุณาลองใหม่อีกครั้ง · It did not send, please try again",
} as const;

async function clientIp(): Promise<string> {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "unknown";
}

/**
 * A visitor asks to meet the team behind one gallery project. No login. It goes to staff,
 * never to the team. Everything is checked here: a honeypot, every field, a rate limit,
 * then that the project is really in the public gallery. Nothing the visitor typed is logged.
 */
export async function submitGalleryContact(_prev: ContactFormState, formData: FormData): Promise<ContactFormState> {
  // A bot fills the hidden "website" field. Say it worked and save nothing.
  const trap = formData.get("website");
  if (typeof trap === "string" && trap.trim() !== "") return { status: "sent" };

  const result = validateContact({
    name: formData.get("name"),
    organisation: formData.get("organisation"),
    email: formData.get("email"),
    phoneOrLine: formData.get("phoneOrLine"),
    message: formData.get("message"),
  });
  // Typos cost nothing: they are answered before the rate limit or the database.
  if (!result.ok) return { status: "error", message: MESSAGES.fix, errors: result.errors };

  const id = String(formData.get("entryId") ?? "");
  // The made-up demo entries show the whole flow on a preview, and save and send nothing.
  if (demoPagesAllowed() && DEMO_GALLERY.some((e) => e.id === id)) return { status: "sent" };

  try {
    // The limiter hashes the key before it stores it.
    const limit = await checkRateLimit(`gallery-contact:ip:${await clientIp()}`, CONTACTS_PER_IP_PER_HOUR);
    if (!limit.allowed) return { status: "error", message: MESSAGES.busy };

    const entry = await getGalleryEntry(id);
    if (!entry) return { status: "error", message: MESSAGES.gone };

    await saveContact(entry, result.input);
    // Staff hear about it after the response, so the visitor never waits for Discord.
    after(() => notifyGalleryContact(entry, result.input));
    return { status: "sent" };
  } catch (error) {
    // Only the error's own message (a table name and a code), never the form.
    console.error("[gallery contact] failed", error instanceof Error ? error.message : "error");
    return { status: "error", message: MESSAGES.failed };
  }
}
