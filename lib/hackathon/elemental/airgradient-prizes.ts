/**
 * AirGradient prize claims for the 5 Elemental prize teams (Big, 2026-12-14).
 *
 * AirGradient gives 5 monitors: 4 × Open Air (outdoor) and 1 × ONE (indoor).
 * Each prize team either claims its monitor (staff ship it, so the team gives
 * delivery details) or turns it down for 25 USD of Claude API credit (the team
 * gives one email; staff send the credit by hand, and no key is ever stored,
 * shown or made here).
 *
 * One answer per team. Any paid member of the team may send or change it
 * until the deadline; after that, and once the monitor ships, it is read-only.
 *
 * Pure logic only (no database), so the gate, deadline and validation are
 * tested on their own. Delivery details and the email never reach any type a
 * team sees.
 */

import { validPhone, type KitType } from "./airgradient-kits";

/** Answers close Mon 21 Dec 2026 23:59 Bangkok (UTC+7), enforced on the server. Change here only. */
export const PRIZE_CLAIM_DEADLINE = new Date("2026-12-21T23:59:59+07:00");

export function prizeClaimsOpen(now: Date = new Date()): boolean {
  return now.getTime() <= PRIZE_CLAIM_DEADLINE.getTime();
}

/** "จ. 21 ธ.ค. 23:59" style, Bangkok time, for the page and the form. */
export function formatBangkokTh(date: Date): string {
  return new Intl.DateTimeFormat("th-TH", {
    timeZone: "Asia/Bangkok",
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date);
}

export const PRIZE_CLAIM_PATH = "/hackathon/elemental/airgradient/claim";
/** The link staff send to the teams. The same for all 5: the page finds the signed-in student's team. */
export const PRIZE_CLAIM_URL = `https://passionseed.org${PRIZE_CLAIM_PATH}`;

/** Credit a team can take instead of its monitor, in US dollars. */
export const PRIZE_CREDIT_USD = 25;

export type PrizeTeam = {
  rank: 1 | 2 | 3 | 4 | 5;
  /** hackathon_event_teams.id, matched by name in production on 2026-12-14. */
  teamId: string;
  project: string;
  monitor: KitType;
};

/**
 * The 5 prize teams in rank order (Big, 2026-12-14). Compul gets the one
 * indoor monitor (Big's decision). Team names beside each id are for review.
 */
export const PRIZE_TEAMS: readonly PrizeTeam[] = [
  { rank: 1, teamId: "ae73a0fd-759b-46a5-a89f-4cb48f0e5bfb", project: "แต้มสู้ฝุ่น", monitor: "outdoor" }, // Primadon
  { rank: 2, teamId: "6fcb017d-bd13-4de3-9444-508273e0081e", project: "LomPad", monitor: "outdoor" }, // ไปกันต่อ
  { rank: 3, teamId: "3b972895-a4a7-44fb-b7f2-8f4c45ccdf57", project: "ห้องหายใจ", monitor: "indoor" }, // Compul
  { rank: 4, teamId: "89858344-e049-43c4-9f64-45750d047d76", project: "Aria BKK", monitor: "outdoor" }, // ทีม บ้านเด็กดอย จำกัด มหาชน
  { rank: 5, teamId: "b6eee1bf-da7c-4d26-b5f2-ada916b3b054", project: "ปอดภัย", monitor: "outdoor" }, // ทุงซาฮูรา ซาฮูรา ซาซาซิก เซเว่น
];

export function prizeTeamFor(teamId: string | null | undefined): PrizeTeam | null {
  return (teamId && PRIZE_TEAMS.find((t) => t.teamId === teamId)) || null;
}

export const MONITOR_NAME: Record<KitType, string> = {
  outdoor: "AirGradient Open Air (วัดกลางแจ้ง)",
  indoor: "AirGradient ONE (วัดในอาคาร)",
};

export const PRIZE_CHOICES = ["monitor", "credit"] as const;
export type PrizeChoice = (typeof PRIZE_CHOICES)[number];

export function isPrizeChoice(value: unknown): value is PrizeChoice {
  return typeof value === "string" && (PRIZE_CHOICES as readonly string[]).includes(value);
}

// ---------- Gate ----------

export type PrizeGate =
  | { kind: "signed_out" }
  | { kind: "not_found" }
  | { kind: "not_winner" }
  | { kind: "shipped" }
  | { kind: "closed" }
  | { kind: "open" };

/**
 * Who may answer: a signed-in student with a paid sign-up on one of the 5
 * prize teams, before the deadline and before the monitor ships. A team
 * always sees its current answer, even when it can no longer change it.
 */
export function prizeGate(input: { signedIn: boolean; paid: boolean; teamId: string | null; shipped: boolean; now: Date }): PrizeGate {
  if (!input.signedIn) return { kind: "signed_out" };
  if (!input.paid || !input.teamId) return { kind: "not_found" };
  if (!prizeTeamFor(input.teamId)) return { kind: "not_winner" };
  if (input.shipped) return { kind: "shipped" };
  if (!prizeClaimsOpen(input.now)) return { kind: "closed" };
  return { kind: "open" };
}

// ---------- Validation ----------

/** Character caps, checked on the server (the form mirrors them). */
export const PRIZE_LIMITS = {
  recipientName: { min: 2, max: 120 },
  phone: { min: 9, max: 20 },
  address: { min: 15, max: 500 },
  note: { min: 0, max: 300 },
  email: { min: 6, max: 254 },
} as const;

export type PrizeField = "choice" | "recipientName" | "phone" | "address" | "postalCode" | "note" | "email";

export type PrizeDelivery = {
  recipientName: string;
  phone: string;
  address: string;
  postalCode: string;
  note: string | null;
};

export type PrizeClaimInput = { choice: "monitor"; delivery: PrizeDelivery } | { choice: "credit"; email: string };

export type PrizeValidation = { ok: true; claim: PrizeClaimInput } | { ok: false; errors: Partial<Record<PrizeField, string>> };

// [TH-REVIEW] DRAFT error copy.
export const PRIZE_ERRORS = {
  choice: "เลือกก่อนว่าจะรับเครื่อง หรือรับเครดิตแทน",
  required: "ช่องนี้ต้องกรอก",
  tooShort: (min: number) => `เขียนอีกนิด อย่างน้อย ${min} ตัวอักษร`,
  tooLong: (max: number) => `ยาวเกินไป ไม่เกิน ${max} ตัวอักษร`,
  phone: "เบอร์โทรไม่ถูกต้อง ใส่ตัวเลข 9 ถึง 15 หลัก",
  postalCode: "รหัสไปรษณีย์คือตัวเลข 5 หลัก",
  email: "อีเมลไม่ถูกต้อง ลองดูอีกครั้ง",
} as const;

const THAI_DIGITS = "๐๑๒๓๔๕๖๗๘๙";

/** Thai numerals (๑๐๓๓๐) to Arabic, so a postal code or phone typed either way is accepted. */
export function toArabicDigits(value: string): string {
  return value.replace(/[๐-๙]/g, (d) => String(THAI_DIGITS.indexOf(d)));
}

/** Trims, collapses runs of spaces, keeps line breaks (an address has them). */
function clean(value: unknown): string {
  if (typeof value !== "string") return "";
  return value
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((line) => line.replace(/[\t ]+/g, " ").trim())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function oneLine(value: unknown): string {
  return clean(value).replace(/\n/g, " ");
}

function lengthError(value: string, field: keyof typeof PRIZE_LIMITS): string | null {
  const { min, max } = PRIZE_LIMITS[field];
  const n = [...value].length;
  if (n === 0) return min > 0 ? PRIZE_ERRORS.required : null;
  if (n < min) return PRIZE_ERRORS.tooShort(min);
  if (n > max) return PRIZE_ERRORS.tooLong(max);
  return null;
}

export function validEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)*\.[^\s@.]{2,}$/.test(value);
}

/** Only the fields of the chosen option are read; the other option's fields are dropped. */
export function validatePrizeClaim(raw: Record<string, unknown>): PrizeValidation {
  const choice = raw.choice;
  if (!isPrizeChoice(choice)) return { ok: false, errors: { choice: PRIZE_ERRORS.choice } };
  const errors: Partial<Record<PrizeField, string>> = {};

  if (choice === "credit") {
    const email = oneLine(raw.email).toLowerCase();
    const error = lengthError(email, "email") ?? (validEmail(email) ? null : PRIZE_ERRORS.email);
    if (error) return { ok: false, errors: { email: error } };
    return { ok: true, claim: { choice, email } };
  }

  const delivery = {
    recipientName: oneLine(raw.recipientName),
    phone: toArabicDigits(oneLine(raw.phone)),
    address: clean(raw.address),
    postalCode: toArabicDigits(oneLine(raw.postalCode)).replace(/\s/g, ""),
    note: clean(raw.note),
  };
  for (const field of ["recipientName", "phone", "address", "note"] as const) {
    const error = lengthError(delivery[field], field);
    if (error) errors[field] = error;
  }
  if (!errors.phone && !validPhone(delivery.phone)) errors.phone = PRIZE_ERRORS.phone;
  if (!delivery.postalCode) errors.postalCode = PRIZE_ERRORS.required;
  else if (!/^\d{5}$/.test(delivery.postalCode)) errors.postalCode = PRIZE_ERRORS.postalCode;

  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return { ok: true, claim: { choice, delivery: { ...delivery, note: delivery.note || null } } };
}
