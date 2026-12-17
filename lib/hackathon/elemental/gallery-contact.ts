/**
 * "Contact this team" on an Elemental gallery project (Big, 2026-12-17).
 *
 * A visitor writes to staff, not to the team. Staff read it and make the introduction:
 * most teams are minors, so no form may open a private channel to them, and the page
 * never shows a student's contact. Pure rules only; the database is in
 * lib/supabase/elemental-gallery-contacts.ts.
 */

import { normalizeEmail } from "./demo-day-guests";

/** The form's id on a project page, so an email can link straight to it (#contact). */
export const CONTACT_ANCHOR = "contact";

export const CONTACT_LIMITS = { name: 80, organisation: 100, email: 120, phoneOrLine: 60, message: 1000 } as const;

export type ContactField = "name" | "organisation" | "contact" | "message";

export type ContactInput = {
  name: string;
  organisation: string | null;
  email: string | null;
  phoneOrLine: string | null;
  message: string;
};

export type ContactValidation = { ok: true; input: ContactInput } | { ok: false; errors: Partial<Record<ContactField, string>> };

// [TH-REVIEW] Draft copy: plain, polite Thai for adults, English beside it.
export const CONTACT_ERRORS = {
  nameRequired: "กรุณาใส่ชื่อของคุณ · Please enter your name",
  tooLong: (max: number) => `ยาวเกิน ${max} ตัวอักษร · Longer than ${max} characters`,
  contactRequired: "กรุณาใส่อีเมล เบอร์โทร หรือ LINE ID อย่างน้อยหนึ่งอย่าง · Please enter an email, a phone number or a LINE ID",
  emailBad: "อีเมลนี้ดูไม่ถูกต้อง · This email does not look right",
  messageRequired: "กรุณาเล่าสั้น ๆ ว่าอยากคุยเรื่องอะไร · Please tell us what you would like to talk about",
} as const;

// Control characters and zero-width characters; the message keeps its line breaks.
const INVISIBLE = /[\u0000-\u0009\u000b-\u001f\u007f\u200b-\u200f\u2028-\u202e\ufeff]/g;

function oneLine(value: unknown): string {
  return typeof value === "string" ? value.replace(INVISIBLE, " ").replace(/\s+/g, " ").trim() : "";
}

function paragraphs(value: unknown): string {
  if (typeof value !== "string") return "";
  return value
    .replace(/\r\n?/g, "\n")
    .replace(INVISIBLE, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function validateContact(raw: Record<string, unknown>): ContactValidation {
  const errors: Partial<Record<ContactField, string>> = {};

  const name = oneLine(raw.name);
  if (!name) errors.name = CONTACT_ERRORS.nameRequired;
  else if (name.length > CONTACT_LIMITS.name) errors.name = CONTACT_ERRORS.tooLong(CONTACT_LIMITS.name);

  const organisation = oneLine(raw.organisation);
  if (organisation.length > CONTACT_LIMITS.organisation) errors.organisation = CONTACT_ERRORS.tooLong(CONTACT_LIMITS.organisation);

  const emailText = oneLine(raw.email);
  const email = emailText ? normalizeEmail(emailText) : null;
  const phoneOrLine = oneLine(raw.phoneOrLine);
  if (!emailText && !phoneOrLine) errors.contact = CONTACT_ERRORS.contactRequired;
  else if (emailText && !email) errors.contact = CONTACT_ERRORS.emailBad;
  else if (phoneOrLine.length > CONTACT_LIMITS.phoneOrLine) errors.contact = CONTACT_ERRORS.tooLong(CONTACT_LIMITS.phoneOrLine);

  const message = paragraphs(raw.message);
  if (!message) errors.message = CONTACT_ERRORS.messageRequired;
  else if (message.length > CONTACT_LIMITS.message) errors.message = CONTACT_ERRORS.tooLong(CONTACT_LIMITS.message);

  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return { ok: true, input: { name, organisation: organisation || null, email, phoneOrLine: phoneOrLine || null, message } };
}

// ---------- Staff list ----------

export const CONTACT_STATUSES = ["new", "linked", "declined"] as const;
export type ContactStatus = (typeof CONTACT_STATUSES)[number];

export function isContactStatus(value: unknown): value is ContactStatus {
  return typeof value === "string" && (CONTACT_STATUSES as readonly string[]).includes(value);
}

/** One request as the admin page sees it. */
export type ContactRow = ContactInput & {
  id: string;
  /** Null once the hand-in is deleted. */
  handinId: string | null;
  projectName: string;
  teamName: string | null;
  status: ContactStatus;
  handledAt: string | null;
  createdAt: string;
};

export function countByStatus(rows: readonly Pick<ContactRow, "status">[]): Record<ContactStatus, number> {
  const counts: Record<ContactStatus, number> = { new: 0, linked: 0, declined: 0 };
  for (const r of rows) counts[r.status]++;
  return counts;
}

/** Waiting requests first; otherwise the order given (newest first). */
export function waitingFirst(rows: readonly ContactRow[]): ContactRow[] {
  return [...rows.filter((r) => r.status === "new"), ...rows.filter((r) => r.status !== "new")];
}
