import { Resend } from "resend";

import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";
import { formatThaiDate } from "@/lib/content/shift-cohort";
import { sendTransactional } from "@/lib/email/brevo-fallback";

import { DEMO_DAY_ICS_PATH, demoDayGoogleCalendarUrl } from "./demo-day-calendar";
import { linkBase } from "./registration-email";

/**
 * Emails to Demo Day guests who gave an email (Big, 2026-12-09): a confirmation
 * right after sign-up, and a reminder the day before (scripts/elemental-demo-day-guest-reminder.ts).
 * Both carry the date, time, room, map and calendar links.
 *
 * The form needs no login, so anyone can type any address. The emails therefore carry
 * nothing the guest typed (not even the name), and the table keeps one sign-up per
 * address, so an address gets at most one confirmation. Replies go to events@.
 */

export type GuestEmailKind = "confirm" | "reminder";

/** Confirmations sent across all guests in one hour: a cap on what a scripted form flood can send. */
export const CONFIRMS_PER_HOUR = 30;
/** Confirmations to one network (IP) in one hour, so one source can't use up the shared cap. */
export const CONFIRMS_PER_IP_PER_HOUR = 3;

/**
 * The inbox an address delivers to, so "a.b+x@gmail.com" and "ab@gmail.com" count as one:
 * lower case, no "+tag", and for Gmail no dots. Used to send one confirmation per inbox.
 */
export function inboxKey(email: string): string {
  const [local = "", domain = ""] = email.trim().toLowerCase().split("@");
  let user = local.split("+")[0];
  const gmail = domain === "gmail.com" || domain === "googlemail.com";
  if (gmail) user = user.replace(/\./g, "");
  return `${user}@${gmail ? "gmail.com" : domain}`;
}

const REPLY_TO = "events@passionseed.org";
const D = ELEMENTAL.demoDay;

const escape = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

// [TH-REVIEW] Draft copy.
export function guestEmailContent(kind: GuestEmailKind): { subject: string; html: string; text: string } {
  const date = formatThaiDate(D.date);
  const icsUrl = `${linkBase()}${DEMO_DAY_ICS_PATH}`;
  const calendarUrl = demoDayGoogleCalendarUrl();
  const subject =
    kind === "confirm"
      ? `ลงทะเบียน ${ELEMENTAL.edition} Demo Day แล้ว: ${date}`
      : `พรุ่งนี้เจอกันที่ ${ELEMENTAL.edition} Demo Day`;
  const lead =
    kind === "confirm"
      ? `ขอบคุณที่ลงทะเบียนร่วมงาน ${ELEMENTAL.edition} Hackathon Demo Day ทีมงานจะเตรียมป้ายชื่อไว้ให้ที่จุดลงทะเบียนหน้างาน`
      : `เตือนความจำ: ${ELEMENTAL.edition} Hackathon Demo Day คือพรุ่งนี้ ป้ายชื่อของคุณรออยู่ที่จุดลงทะเบียนหน้างาน`;
  const when = `${date} เวลา ${D.time} น.`;
  const where = `${D.room} ${D.buildingTh}`;
  const outro = "ต้องการแก้ไขชื่อหรือจำนวนผู้ที่มาด้วย ตอบกลับอีเมลนี้ได้เลย";
  const en = `${ELEMENTAL.edition} Hackathon Demo Day: ${D.time}, ${D.room}, ${D.buildingEn}. Map: ${D.mapsUrl}`;

  const link = (url: string, label: string) => `<a href="${escape(url)}">${escape(label)}</a>`;
  const html = [
    `<p>${escape(lead)}</p>`,
    `<p><b>วันเวลา</b> ${escape(when)}<br><b>สถานที่</b> ${escape(where)}<br>${link(D.mapsUrl, "เปิดแผนที่ Google Maps")}</p>`,
    `<p>${link(calendarUrl, "เพิ่มลง Google Calendar")} · ${link(icsUrl, "ไฟล์ปฏิทินอื่น ๆ (.ics)")}</p>`,
    `<p>${escape(outro)}</p>`,
    `<p style="color:#666">${escape(en)}</p>`,
  ].join("");
  const text = [
    lead,
    `วันเวลา: ${when}`,
    `สถานที่: ${where}`,
    `แผนที่: ${D.mapsUrl}`,
    `เพิ่มลง Google Calendar: ${calendarUrl}`,
    `ไฟล์ปฏิทิน (.ics): ${icsUrl}`,
    outro,
    en,
  ].join("\n\n");
  return { subject, html, text };
}

/**
 * Sends one guest email. Never throws; logs no address. `idempotencyKey` makes Resend
 * drop a repeat of the same send within 24 hours (the reminder script passes one).
 */
export async function sendGuestEmail(
  to: string,
  kind: GuestEmailKind,
  idempotencyKey?: string,
): Promise<"sent" | "skipped" | "failed"> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) return "skipped";
  const from = process.env.RESEND_FROM_EMAIL || "hi@noreply.passionseed.org";
  try {
    const message = { from: `PassionSeed <${from}>`, to: [to], replyTo: REPLY_TO, ...guestEmailContent(kind) };
    const { error } = await sendTransactional(message, () =>
      new Resend(apiKey).emails.send(message, idempotencyKey ? { idempotencyKey } : undefined),
    );
    if (!error) return "sent";
    console.error(`[demo day guests] ${kind} email failed`, error.message);
    return "failed";
  } catch (error) {
    console.error(`[demo day guests] ${kind} email failed`, error instanceof Error ? error.message : "error");
    return "failed";
  }
}
