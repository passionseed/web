/**
 * A problem owner's confirmation: which parts they take on (the clip,
 * judging, mentor time) and their typed name, which serves as their
 * e-signature on the terms below. The email they give is how they log in to
 * their dashboard later (/hackathon/elemental/owner), once they open the link
 * we send to it. They can come back and save again; each save is a new record
 * and the newest one counts.
 * Pure functions, shared by the API route, the page and the tests.
 */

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

/** The registration form's element choice for someone with no problem of their own: a plain mentor. */
export const NO_PROBLEM = "none";

export type OwnerRoles = {
  clip: boolean;
  judge: boolean;
  /** Also comes to Demo Day, Sat 12 Dec at CSII. Only counts with judge. */
  demoDay: boolean;
  /** Will mentor student teams. Days and times come later, not on this form (Big, 2026-11-30). */
  mentor: boolean;
};

export type OwnerConfirmInput = {
  name: string;
  title: string;
  credit: string;
  /** Lowercased. Logs the owner in to their dashboard. Records saved before 30 Nov 2026 have "". */
  email: string;
  roles: OwnerRoles;
};

export type OwnerConfirmRecord = OwnerConfirmInput & {
  v: 1;
  org: string;
  element: string | null;
  terms: string[];
  savedAt: string;
  /**
   * A new email typed on the form, waiting for the owner to open the link we
   * sent to it. Not a login yet: `email` stays the one that logs in until then.
   */
  pendingEmail?: string;
};

/** Longest text each field takes. The staff prefill (owner-prefill.ts) uses the same. */
export const OWNER_FIELD_LIMIT = { name: 120, title: 120, credit: 120, email: 200 } as const;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** A trimmed, lowercased email, or null if it doesn't look like one. */
export function normalizeOwnerEmail(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const email = value.trim().toLowerCase();
  return email.length <= OWNER_FIELD_LIMIT.email && EMAIL_PATTERN.test(email) ? email : null;
}

/** Trimmed, with runs of spaces made one; "" when missing, null when not text or longer than max. */
export const ownerFieldText = (v: unknown, max: number): string | null => {
  if (v === undefined || v === null) return "";
  if (typeof v !== "string") return null;
  const t = v.trim().replace(/\s+/g, " ");
  return t.length > max ? null : t;
};

export type OwnerConfirmCheck = { ok: true; value: OwnerConfirmInput } | { ok: false; error: string };

/**
 * Checks what the form sent. Errors are Thai, shown to the owner as is.
 * `requireEmail: false` only for reading back records saved before the email field.
 */
export function checkOwnerConfirm(body: Record<string, unknown>, { requireEmail = true } = {}): OwnerConfirmCheck {
  const name = ownerFieldText(body.name, OWNER_FIELD_LIMIT.name);
  const title = ownerFieldText(body.title, OWNER_FIELD_LIMIT.title);
  const credit = ownerFieldText(body.credit, OWNER_FIELD_LIMIT.credit);
  if (name === null || title === null || credit === null) return { ok: false, error: "ข้อความยาวเกินไป" };
  if (!name) return { ok: false, error: "ใส่ชื่อ-นามสกุลของคุณ" };
  if (!credit) return { ok: false, error: "ใส่ชื่อที่ให้แสดงเป็นเครดิต" };
  const typedEmail = typeof body.email === "string" ? body.email.trim() : "";
  const email = typedEmail ? normalizeOwnerEmail(typedEmail) : "";
  if (email === null) return { ok: false, error: "อีเมลไม่ถูกต้อง" };
  if (!email && requireEmail) return { ok: false, error: "ใส่อีเมลของคุณ" };
  if (body.agree !== true) return { ok: false, error: "ติ๊กยืนยันก่อนบันทึก" };

  const r = (typeof body.roles === "object" && body.roles !== null ? body.roles : {}) as Record<string, unknown>;

  const roles: OwnerRoles = {
    clip: r.clip === true,
    judge: r.judge === true,
    demoDay: r.judge === true && r.demoDay === true,
    mentor: r.mentor === true,
  };
  if (!roles.clip && !roles.judge && !roles.mentor) {
    return { ok: false, error: "เลือกอย่างน้อย 1 อย่าง" };
  }
  return { ok: true, value: { name, title, credit, email, roles } };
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
  const check = checkOwnerConfirm({ ...r, agree: true }, { requireEmail: false });
  if (!check.ok) return null;
  const pendingEmail = normalizeOwnerEmail(r.pendingEmail);
  return {
    ...check.value,
    v: 1,
    org: r.org,
    element: typeof r.element === "string" ? r.element : null,
    terms: Array.isArray(r.terms) ? r.terms.filter((t): t is string => typeof t === "string") : [],
    savedAt: r.savedAt,
    ...(pendingEmail ? { pendingEmail } : {}),
  };
}

/** One line per role, in Thai, for the saved summary on the page. */
export function ownerRolesSummary(roles: OwnerRoles): string[] {
  const lines: string[] = [];
  if (roles.clip) lines.push("คลิปเล่าโจทย์");
  if (roles.judge) lines.push(roles.demoDay ? "ร่วมตัดสิน และมา Demo Day" : "ร่วมตัดสินทางออนไลน์");
  if (roles.mentor) lines.push("Mentor ให้ทีมน้อง ๆ");
  return lines;
}

/** The team's Discord ping when an owner saves. */
export function ownerConfirmMessage(record: OwnerConfirmRecord, isUpdate: boolean): string {
  const who = record.element ? `**${record.org}** (${record.element})` : `**${record.org}**`;
  const { roles } = record;
  const parts = [
    `clip ${roles.clip ? "✓" : "✗"}`,
    `judge ${roles.judge ? (roles.demoDay ? "✓ + Demo Day" : "✓ online") : "✗"}`,
    `mentor ${roles.mentor ? "✓" : "✗"}`,
  ];
  return [
    `✍️ ${who} ${isUpdate ? "updated their" : "signed the"} owner confirmation`,
    `${record.name}${record.title ? `, ${record.title}` : ""} · credit: ${record.credit}`,
    parts.join(" · "),
  ].join("\n");
}
