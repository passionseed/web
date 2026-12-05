/**
 * AirGradient kit requests for Elemental Air teams (Big, 2026-12-05).
 *
 * AirGradient sent 5 kits: 4 × Open Air (outdoor) and 1 × ONE (indoor).
 * Air teams ask for one kit per team until Sun 6 Dec 2026 09:00 Bangkok;
 * staff pick, lend, track the return, and mark the winners' kits.
 *
 * Pure logic only (no database), so the gate, deadline and validation are
 * tested on their own. Shipping data (name, address, phone) never leaves the
 * server and the admin list: it is not part of any type a team sees.
 */

import type { ElementKey } from "@/lib/elemental/core/elements";

/** Requests close Sun 6 Dec 2026 09:00 Bangkok (UTC+7), enforced on the server. */
export const KIT_REQUEST_DEADLINE = new Date("2026-12-06T09:00:00+07:00");

export function kitRequestsOpen(now: Date = new Date()): boolean {
  return now.getTime() < KIT_REQUEST_DEADLINE.getTime();
}

export const KIT_TYPES = ["outdoor", "indoor"] as const;
export type KitType = (typeof KIT_TYPES)[number];

export function isKitType(value: unknown): value is KitType {
  return typeof value === "string" && (KIT_TYPES as readonly string[]).includes(value);
}

/** The five physical kits, so staff can track which one went where. */
export const KIT_UNITS = [
  { id: "open_air_1", label: "Open Air 1", type: "outdoor" },
  { id: "open_air_2", label: "Open Air 2", type: "outdoor" },
  { id: "open_air_3", label: "Open Air 3", type: "outdoor" },
  { id: "open_air_4", label: "Open Air 4", type: "outdoor" },
  { id: "one_1", label: "ONE 1", type: "indoor" },
] as const satisfies readonly { id: string; label: string; type: KitType }[];

export type KitUnitId = (typeof KIT_UNITS)[number]["id"];

export function isKitUnitId(value: unknown): value is KitUnitId {
  return typeof value === "string" && KIT_UNITS.some((u) => u.id === value);
}

export function kitUnitLabel(id: string | null | undefined): string | null {
  return KIT_UNITS.find((u) => u.id === id)?.label ?? null;
}

export const KIT_STATUSES = ["pending", "approved", "declined"] as const;
export type KitStatus = (typeof KIT_STATUSES)[number];

export function isKitStatus(value: unknown): value is KitStatus {
  return typeof value === "string" && (KIT_STATUSES as readonly string[]).includes(value);
}

// ---------- Eligibility ----------

export type KitGate =
  | { kind: "signed_out" }
  | { kind: "not_found" }
  | { kind: "no_team" }
  | { kind: "no_element" }
  | { kind: "not_air"; element: ElementKey }
  | { kind: "requested" }
  | { kind: "closed" }
  | { kind: "open" };

/**
 * Who may ask: a signed-in student with a paid sign-up, on a team whose
 * element is air, that has not asked yet, before the deadline. A team that
 * already asked always sees its request, even after the deadline.
 */
export function kitGate(input: {
  signedIn: boolean;
  paid: boolean;
  teamId: string | null;
  element: ElementKey | null;
  hasRequest: boolean;
  now: Date;
}): KitGate {
  if (!input.signedIn) return { kind: "signed_out" };
  if (!input.paid) return { kind: "not_found" };
  if (!input.teamId) return { kind: "no_team" };
  if (!input.element) return { kind: "no_element" };
  if (input.element !== "air") return { kind: "not_air", element: input.element };
  if (input.hasRequest) return { kind: "requested" };
  if (!kitRequestsOpen(input.now)) return { kind: "closed" };
  return { kind: "open" };
}

// ---------- Validation ----------

/** Character caps, checked on the server (the form mirrors them). */
export const KIT_LIMITS = {
  why: { min: 20, max: 1200 },
  how: { min: 20, max: 1200 },
  data: { min: 20, max: 800 },
  recipientName: { min: 2, max: 120 },
  address: { min: 15, max: 500 },
  phone: { min: 9, max: 20 },
} as const;

export type KitTextField = keyof typeof KIT_LIMITS;
export type KitField = KitTextField | "kitType";

export type KitRequestInput = {
  kitType: KitType;
  why: string;
  how: string;
  data: string;
};

export type KitShippingInput = {
  recipientName: string;
  address: string;
  phone: string;
};

export type KitValidation =
  | { ok: true; request: KitRequestInput; shipping: KitShippingInput }
  | { ok: false; errors: Partial<Record<KitField, string>> };

// [TH-REVIEW] DRAFT error copy.
export const KIT_ERRORS = {
  kitType: "เลือกเครื่องที่อยากยืมก่อน",
  required: "ช่องนี้ต้องกรอก",
  tooShort: (min: number) => `เขียนอีกนิด อย่างน้อย ${min} ตัวอักษร`,
  tooLong: (max: number) => `ยาวเกินไป ไม่เกิน ${max} ตัวอักษร`,
  phone: "เบอร์โทรไม่ถูกต้อง ใส่ตัวเลข 9 ถึง 15 หลัก",
} as const;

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

function lengthError(value: string, field: KitTextField): string | null {
  const { min, max } = KIT_LIMITS[field];
  const n = [...value].length;
  if (n === 0) return KIT_ERRORS.required;
  if (n < min) return KIT_ERRORS.tooShort(min);
  if (n > max) return KIT_ERRORS.tooLong(max);
  return null;
}

/** A Thai or international phone: digits with optional +, spaces, dashes; 9 to 15 digits. */
export function validPhone(value: string): boolean {
  if (!/^\+?[\d\s-]+$/.test(value)) return false;
  const digits = value.replace(/\D/g, "");
  return digits.length >= 9 && digits.length <= 15;
}

export function validateKitRequest(raw: Record<string, unknown>): KitValidation {
  const errors: Partial<Record<KitField, string>> = {};
  const kitType = raw.kitType;
  if (!isKitType(kitType)) errors.kitType = KIT_ERRORS.kitType;

  const values = {
    why: clean(raw.why),
    how: clean(raw.how),
    data: clean(raw.data),
    recipientName: clean(raw.recipientName).replace(/\n/g, " "),
    address: clean(raw.address),
    phone: clean(raw.phone).replace(/\n/g, " "),
  } satisfies Record<KitTextField, string>;

  for (const field of Object.keys(values) as KitTextField[]) {
    const error = lengthError(values[field], field);
    if (error) errors[field] = error;
  }
  if (!errors.phone && !validPhone(values.phone)) errors.phone = KIT_ERRORS.phone;

  if (Object.keys(errors).length > 0 || !isKitType(kitType)) return { ok: false, errors };
  return {
    ok: true,
    request: { kitType, why: values.why, how: values.how, data: values.data },
    shipping: { recipientName: values.recipientName, address: values.address, phone: values.phone },
  };
}

// ---------- Admin ----------

export type KitAdminPatch =
  | { action: "approve" }
  | { action: "decline" }
  | { action: "reopen" }
  | { action: "lend"; unit: KitUnitId | null }
  | { action: "returned"; returned: boolean }
  | { action: "winner"; winner: boolean };

/** The kit a team asked for must match the unit staff lend (an outdoor team gets an Open Air). */
export function unitFitsType(unit: KitUnitId, type: KitType): boolean {
  return KIT_UNITS.find((u) => u.id === unit)?.type === type;
}

/**
 * The message for the team's Discord room on approve or decline. Never
 * carries the address, name or phone: return and delivery details go to the
 * borrower by direct message from staff.
 */
// [TH-REVIEW] DRAFT copy.
export function kitDecisionMessage(input: { status: "approved" | "declined"; kitType: KitType; teamName: string | null }): string {
  const kit = input.kitType === "outdoor" ? "AirGradient Open Air (วัดกลางแจ้ง)" : "AirGradient ONE (วัดในอาคาร)";
  const team = input.teamName ? `ทีม ${input.teamName}` : "ทีมของคุณ";
  if (input.status === "approved") {
    return [
      `${team} ได้ยืม ${kit} แล้ว`,
      "เราจะส่งเครื่องตามที่อยู่ที่กรอกไว้ ทีมงานจะทักผู้รับเครื่องทางข้อความส่วนตัวเรื่องการส่งและการคืน",
      "ยืมใช้ระหว่างสร้างงาน แล้วคืนให้ครบในกล่องเดิม",
      "ดูรายละเอียด: https://passionseed.org/hackathon/elemental/airgradient",
    ].join("\n");
  }
  return [
    `${team}: รอบนี้ยังไม่ได้ยืม ${kit}`,
    "เครื่องมีแค่ 5 เครื่อง ขอบคุณที่ส่งไอเดียมานะ ทีมยังสร้างงานด้านอากาศได้เต็มที่ เปิดดูเอกสารและข้อมูลเปิดของ AirGradient ได้ที่",
    "https://passionseed.org/hackathon/elemental/airgradient",
  ].join("\n");
}
