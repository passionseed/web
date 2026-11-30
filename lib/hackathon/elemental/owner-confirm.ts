/**
 * A problem owner's confirmation: which parts they take on (the clip,
 * judging, mentor time) and their typed name, which serves as their
 * e-signature on the terms below. They can come back to the same signed link
 * and save again; each save is a new record and the newest one counts.
 * Pure functions, shared by the API route, the page and the tests.
 */

/** Mentor days: owners open time that student teams book (Big, 2026-11-29). */
export const MENTOR_DAYS = [
  { date: "2026-12-06", label: "อา. 6 ธ.ค." },
  { date: "2026-12-07", label: "จ. 7 ธ.ค." },
  { date: "2026-12-08", label: "อ. 8 ธ.ค." },
  { date: "2026-12-09", label: "พ. 9 ธ.ค." },
] as const;

/**
 * What the owner agrees to by saving. Stored word for word with each record,
 * so a later edit here doesn't change what an earlier owner agreed to.
 */
export const CONFIRM_TERMS = [
  "ไม่มีค่าใช้จ่ายทั้งสองฝ่าย",
  "PassionSeed ใส่ชื่อและโลโก้ของคุณในฐานะเจ้าของโจทย์บนเว็บ โพสต์ และในวัน Demo Day ได้",
  "คลิปและรูปที่ส่งมา PassionSeed ตัดและใช้ในงานกับโซเชียลของงานได้ พร้อมให้เครดิต",
  "คุยกับน้อง ๆ ในห้องกลุ่มของงานเท่านั้น ไม่ทักแชตส่วนตัว",
  "เปลี่ยนสิ่งที่เลือก ขอให้ลบคลิปหรือชื่อออก หรือถอนตัวได้ทุกเมื่อ แค่บอกทีมงาน",
] as const;

export type OwnerRoles = {
  clip: boolean;
  judge: boolean;
  /** Also comes to Demo Day, Sat 12 Dec at CSII. Only counts with judge. */
  demoDay: boolean;
  /** ISO dates from MENTOR_DAYS. Empty means no mentor time. */
  mentorDays: string[];
  mentorTime: string;
};

export type OwnerConfirmInput = { name: string; title: string; credit: string; roles: OwnerRoles };

export type OwnerConfirmRecord = OwnerConfirmInput & {
  v: 1;
  org: string;
  element: string | null;
  terms: string[];
  savedAt: string;
};

const LIMIT = { name: 120, title: 120, credit: 120, mentorTime: 200 };

const text = (v: unknown, max: number): string | null => {
  if (v === undefined || v === null) return "";
  if (typeof v !== "string") return null;
  const t = v.trim().replace(/\s+/g, " ");
  return t.length > max ? null : t;
};

export type OwnerConfirmCheck = { ok: true; value: OwnerConfirmInput } | { ok: false; error: string };

/** Checks what the form sent. Errors are Thai, shown to the owner as is. */
export function checkOwnerConfirm(body: Record<string, unknown>): OwnerConfirmCheck {
  const name = text(body.name, LIMIT.name);
  const title = text(body.title, LIMIT.title);
  const credit = text(body.credit, LIMIT.credit);
  if (name === null || title === null || credit === null) return { ok: false, error: "ข้อความยาวเกินไป" };
  if (!name) return { ok: false, error: "ใส่ชื่อ-นามสกุลของคุณ" };
  if (!credit) return { ok: false, error: "ใส่ชื่อที่ให้แสดงเป็นเครดิต" };
  if (body.agree !== true) return { ok: false, error: "ติ๊กยืนยันก่อนบันทึก" };

  const r = (typeof body.roles === "object" && body.roles !== null ? body.roles : {}) as Record<string, unknown>;
  const allowed = new Set<string>(MENTOR_DAYS.map((d) => d.date));
  const days = Array.isArray(r.mentorDays) ? [...new Set(r.mentorDays)] : [];
  if (!days.every((d): d is string => typeof d === "string" && allowed.has(d))) return { ok: false, error: "วันที่ไม่ถูกต้อง" };
  const mentorTime = text(r.mentorTime, LIMIT.mentorTime);
  if (mentorTime === null) return { ok: false, error: "ช่วงเวลายาวเกินไป" };

  const roles: OwnerRoles = {
    clip: r.clip === true,
    judge: r.judge === true,
    demoDay: r.judge === true && r.demoDay === true,
    mentorDays: [...days].sort(),
    mentorTime: days.length > 0 ? mentorTime : "",
  };
  if (!roles.clip && !roles.judge && roles.mentorDays.length === 0) {
    return { ok: false, error: "เลือกอย่างน้อย 1 อย่าง" };
  }
  return { ok: true, value: { name, title, credit, roles } };
}

const PREFIX = (org: string) => `elemental-owners/${org}/_confirm/`;

/** Where confirmations live. The random part keeps them unguessable (the bucket is public; listing needs the key). */
export function ownerConfirmPrefix(org: string): string {
  return PREFIX(org);
}

export function ownerConfirmKey(org: string, random: string, now = new Date()): string {
  return `${PREFIX(org)}${now.getTime()}_${random}.json`;
}

/** Reads a stored record back, or null if it isn't one. */
export function parseOwnerConfirmRecord(raw: unknown): OwnerConfirmRecord | null {
  if (typeof raw !== "object" || raw === null) return null;
  const r = raw as Record<string, unknown>;
  if (r.v !== 1 || typeof r.org !== "string" || typeof r.savedAt !== "string" || typeof r.roles !== "object" || r.roles === null) return null;
  const check = checkOwnerConfirm({ ...r, agree: true });
  if (!check.ok) return null;
  return {
    ...check.value,
    v: 1,
    org: r.org,
    element: typeof r.element === "string" ? r.element : null,
    terms: Array.isArray(r.terms) ? r.terms.filter((t): t is string => typeof t === "string") : [],
    savedAt: r.savedAt,
  };
}

const dayLabel = (date: string) => MENTOR_DAYS.find((d) => d.date === date)?.label ?? date;

/** One line per role, in Thai, for the saved summary on the page. */
export function ownerRolesSummary(roles: OwnerRoles): string[] {
  const lines: string[] = [];
  if (roles.clip) lines.push("คลิปเล่าโจทย์");
  if (roles.judge) lines.push(roles.demoDay ? "ร่วมตัดสิน และมา Demo Day" : "ร่วมตัดสินทางออนไลน์");
  if (roles.mentorDays.length > 0) {
    lines.push(`พี่เลี้ยง ${roles.mentorDays.map(dayLabel).join(", ")}${roles.mentorTime ? ` เวลา ${roles.mentorTime}` : ""}`);
  }
  return lines;
}

/** The team's Discord ping when an owner saves. */
export function ownerConfirmMessage(record: OwnerConfirmRecord, isUpdate: boolean): string {
  const who = record.element ? `**${record.org}** (${record.element})` : `**${record.org}**`;
  const { roles } = record;
  const parts = [
    `clip ${roles.clip ? "✓" : "✗"}`,
    `judge ${roles.judge ? (roles.demoDay ? "✓ + Demo Day" : "✓ online") : "✗"}`,
    roles.mentorDays.length > 0 ? `mentor ${roles.mentorDays.map((d) => d.slice(8)).join(", ")} Dec${roles.mentorTime ? `, ${roles.mentorTime}` : ""}` : "mentor ✗",
  ];
  return [
    `✍️ ${who} ${isUpdate ? "updated their" : "signed the"} owner confirmation`,
    `${record.name}${record.title ? `, ${record.title}` : ""} · credit: ${record.credit}`,
    parts.join(" · "),
  ].join("\n");
}
