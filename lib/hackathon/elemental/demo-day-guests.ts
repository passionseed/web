/**
 * Demo Day guest sign-up (Linear HAC-121, Big, 2026-12-07).
 *
 * Guests (press, NGOs, sponsors, partners, judges, CSII, teachers, parents) sign up
 * on /hackathon/elemental/demo-day/guest so staff can print name tags and stickers.
 * Pure rules only: what the form accepts, which tag colour a guest type gets, and the
 * CSV the print shop reads. No database here (lib/supabase/elemental-demo-day-guests.ts).
 *
 * Privacy: the form collects only what is listed in GuestInput. No student data.
 */

export const GUEST_TYPES = [
  "press",
  "ngo",
  "sponsor",
  "partner",
  "judge",
  "university",
  "school",
  "family",
  "other",
] as const;
export type GuestType = (typeof GUEST_TYPES)[number];

/** Labels on the form: Thai first, English beside it. */
export const GUEST_TYPE_LABELS: Record<GuestType, { th: string; en: string }> = {
  press: { th: "สื่อมวลชนหรือครีเอเตอร์", en: "Press or creator" },
  ngo: { th: "NGO หรือเจ้าของโจทย์", en: "NGO or problem owner" },
  sponsor: { th: "สปอนเซอร์", en: "Sponsor" },
  partner: { th: "พันธมิตร", en: "Partner" },
  judge: { th: "กรรมการ", en: "Judge" },
  university: { th: "CSII หรือมหาวิทยาลัย", en: "CSII or university" },
  school: { th: "ครูหรือตัวแทนโรงเรียน", en: "Teacher or school representative" },
  family: { th: "ผู้ปกครองหรือครอบครัวของผู้เข้าร่วม", en: "Parent or family of a participant" },
  other: { th: "อื่น ๆ", en: "Other" },
};

/**
 * The five tag colours the printables use. `judge_owner` is one colour for judges and
 * problem owners. Guests never get `team` or `staff`; those are in the type for the
 * print file only.
 */
export const TAG_TYPES = ["team", "judge_owner", "sponsor", "staff", "guest"] as const;
export type TagType = (typeof TAG_TYPES)[number];

/** Big's default (HAC-121): only judges, problem owners and sponsors are not plain guests. */
const TAG_FOR_TYPE: Record<GuestType, TagType> = {
  press: "guest",
  ngo: "judge_owner",
  sponsor: "sponsor",
  partner: "guest",
  judge: "judge_owner",
  university: "guest",
  school: "guest",
  family: "guest",
  other: "guest",
};

export function tagTypeFor(type: GuestType): TagType {
  return TAG_FOR_TYPE[type];
}

export function isGuestType(value: unknown): value is GuestType {
  return typeof value === "string" && (GUEST_TYPES as readonly string[]).includes(value);
}

export const GUEST_LIMITS = {
  name: { max: 80 },
  organisation: { max: 100 },
  email: { max: 120 },
  phone: { min: 9, max: 15 },
  /** People who come with the guest, each with their own tag. */
  companions: { max: 9 },
  wish: { max: 300 },
} as const;

export type GuestField = "name" | "organisation" | "guestType" | "contact" | "companions" | "wish";

/** What the form sends. Strings come from FormData, so every one is `unknown` until checked. */
export type GuestInput = {
  name: string;
  organisation: string | null;
  guestType: GuestType;
  email: string | null;
  /** Digits only, Thai numbers written 0xxxxxxxxx. */
  phone: string | null;
  /** Names for the extra tags. */
  companions: string[];
  /** False means the "ขอไม่ถ่ายภาพ" sticker. */
  photoOk: boolean;
  wish: string | null;
};

export type GuestValidation = { ok: true; input: GuestInput } | { ok: false; errors: Partial<Record<GuestField, string>> };

// [TH-REVIEW] Draft copy: plain, polite Thai for adults.
export const GUEST_ERRORS = {
  nameRequired: "กรุณาใส่ชื่อที่ต้องการให้พิมพ์บนป้าย · Please enter the name for your tag",
  nameLong: `ชื่อยาวเกิน ${GUEST_LIMITS.name.max} ตัวอักษร · Name is longer than ${GUEST_LIMITS.name.max} characters`,
  organisationLong: `ยาวเกิน ${GUEST_LIMITS.organisation.max} ตัวอักษร · Longer than ${GUEST_LIMITS.organisation.max} characters`,
  typeRequired: "กรุณาเลือกว่าคุณมางานในฐานะใด · Please choose how you are coming",
  contactRequired: "กรุณาใส่อีเมลหรือเบอร์โทรอย่างน้อยหนึ่งอย่าง · Please enter an email or a phone number",
  emailBad: "อีเมลนี้ดูไม่ถูกต้อง · This email does not look right",
  phoneBad: "กรุณาใส่เบอร์โทร 9 ถึง 10 หลัก เช่น 081-234-5678 · Please enter a phone number, e.g. 081-234-5678",
  companionsMany: `เพิ่มผู้ที่มาด้วยได้ไม่เกิน ${GUEST_LIMITS.companions.max} คน · At most ${GUEST_LIMITS.companions.max} people can come with you`,
  companionLong: `ชื่อผู้ที่มาด้วยยาวเกิน ${GUEST_LIMITS.name.max} ตัวอักษร · A name is longer than ${GUEST_LIMITS.name.max} characters`,
  wishLong: `ยาวเกิน ${GUEST_LIMITS.wish.max} ตัวอักษร · Longer than ${GUEST_LIMITS.wish.max} characters`,
} as const;

/**
 * Text that ends up on a tag or in a spreadsheet: control characters out, spaces
 * collapsed, and no leading = + - @ so a cell can never open as a formula in Excel.
 */
export function cleanText(value: unknown): string {
  if (typeof value !== "string") return "";
  const flat = value.replace(/[\u0000-\u001f\u007f​-‍﻿]/g, " ").replace(/\s+/g, " ").trim();
  return flat.replace(/^[=+\-@]+\s*/, "");
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** Lowercase, trimmed. Returns null when it is not an address. */
export function normalizeEmail(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const email = value.trim().toLowerCase();
  return email.length <= GUEST_LIMITS.email.max && EMAIL.test(email) ? email : null;
}

/**
 * Digits only, +66 written as 0, so the same phone typed two ways is one contact.
 * Returns null when the length is out of range.
 */
export function normalizePhone(value: unknown): string | null {
  if (typeof value !== "string") return null;
  let digits = value.replace(/\D/g, "");
  if (digits.startsWith("66") && digits.length === 11) digits = `0${digits.slice(2)}`;
  return digits.length >= GUEST_LIMITS.phone.min && digits.length <= GUEST_LIMITS.phone.max ? digits : null;
}

/** The form fields as a plain object: `companion` may arrive once, many times or not at all. */
export function validateGuestSignup(raw: Record<string, unknown>): GuestValidation {
  const errors: Partial<Record<GuestField, string>> = {};

  const name = cleanText(raw.name);
  if (!name) errors.name = GUEST_ERRORS.nameRequired;
  else if (name.length > GUEST_LIMITS.name.max) errors.name = GUEST_ERRORS.nameLong;

  const organisation = cleanText(raw.organisation);
  if (organisation.length > GUEST_LIMITS.organisation.max) errors.organisation = GUEST_ERRORS.organisationLong;

  if (!isGuestType(raw.guestType)) errors.guestType = GUEST_ERRORS.typeRequired;

  const emailText = typeof raw.email === "string" ? raw.email.trim() : "";
  const phoneText = typeof raw.phone === "string" ? raw.phone.trim() : "";
  const email = emailText ? normalizeEmail(emailText) : null;
  const phone = phoneText ? normalizePhone(phoneText) : null;
  if (!emailText && !phoneText) errors.contact = GUEST_ERRORS.contactRequired;
  else if (emailText && !email) errors.contact = GUEST_ERRORS.emailBad;
  else if (phoneText && !phone) errors.contact = GUEST_ERRORS.phoneBad;

  const rawCompanions = Array.isArray(raw.companions) ? raw.companions : raw.companions == null ? [] : [raw.companions];
  const companions = rawCompanions.map(cleanText).filter(Boolean);
  if (companions.length > GUEST_LIMITS.companions.max) errors.companions = GUEST_ERRORS.companionsMany;
  else if (companions.some((c) => c.length > GUEST_LIMITS.name.max)) errors.companions = GUEST_ERRORS.companionLong;

  const wish = cleanText(raw.wish);
  if (wish.length > GUEST_LIMITS.wish.max) errors.wish = GUEST_ERRORS.wishLong;

  if (Object.keys(errors).length > 0 || !isGuestType(raw.guestType)) return { ok: false, errors };

  return {
    ok: true,
    input: {
      name,
      organisation: organisation || null,
      guestType: raw.guestType,
      email,
      phone,
      companions,
      // Unticked is the default: no photos.
      photoOk: raw.photoOk === true || raw.photoOk === "on" || raw.photoOk === "true",
      wish: wish || null,
    },
  };
}

// ---------- Staff list ----------

/** One sign-up as the admin list and the export see it. */
export type GuestRow = {
  id: string;
  name: string;
  organisation: string | null;
  guestType: GuestType;
  email: string | null;
  phone: string | null;
  companions: string[];
  photoOk: boolean;
  wish: string | null;
  checkedInAt: string | null;
  createdAt: string;
};

/** The guest plus everyone who comes with them. */
export function headCount(row: Pick<GuestRow, "companions">): number {
  return 1 + row.companions.length;
}

export type GuestSummary = {
  signUps: number;
  heads: number;
  checkedIn: number;
  /** Heads by guest type, in the form's order, zero rows left out. */
  byType: { type: GuestType; signUps: number; heads: number }[];
};

export function summarizeGuests(rows: GuestRow[]): GuestSummary {
  const byType = GUEST_TYPES.map((type) => {
    const of = rows.filter((r) => r.guestType === type);
    return { type, signUps: of.length, heads: of.reduce((n, r) => n + headCount(r), 0) };
  }).filter((t) => t.signUps > 0);
  return {
    signUps: rows.length,
    heads: rows.reduce((n, r) => n + headCount(r), 0),
    checkedIn: rows.filter((r) => r.checkedInAt).length,
    byType,
  };
}

/** Search over name, organisation, contact and companions' names. Empty query keeps every row. */
export function filterGuests(rows: GuestRow[], query: string): GuestRow[] {
  const q = query.trim().toLowerCase();
  if (!q) return rows;
  return rows.filter((r) =>
    [r.name, r.organisation, r.email, r.phone, ...r.companions].some((field) => field?.toLowerCase().includes(q))
  );
}

// ---------- Name-tag CSV ----------

/** Exactly these columns, in this order: the print shop's mail merge reads them. */
export const TAG_CSV_COLUMNS = ["name", "organisation", "tag_type", "no_photo"] as const;

function csvCell(value: string): string {
  // Names are cleaned on the way in; this keeps old or hand-edited rows safe too.
  const safe = value.replace(/^[=+\-@\t\r]+/, "");
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

/**
 * One row per tag: the guest, then each companion. Companions share the guest's
 * organisation, tag colour and photo choice (the tick is for the whole party).
 * no_photo is "yes" when the "ขอไม่ถ่ายภาพ" sticker is needed, "no" otherwise.
 */
export function guestsToTagCsv(rows: GuestRow[]): string {
  const lines: string[] = [TAG_CSV_COLUMNS.join(",")];
  for (const r of rows) {
    const tag = tagTypeFor(r.guestType);
    const noPhoto = r.photoOk ? "no" : "yes";
    for (const person of [r.name, ...r.companions]) {
      lines.push([person, r.organisation ?? "", tag, noPhoto].map(csvCell).join(","));
    }
  }
  // CRLF and a byte-order mark: Excel and the print shop's tools read Thai correctly.
  return `﻿${lines.join("\r\n")}\r\n`;
}
