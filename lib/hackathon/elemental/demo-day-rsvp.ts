import { z } from "zod";

/**
 * Demo Day RSVP for invited Elemental teams (Angpao, 2026-12-09). Pure rules,
 * shared by the student page, the parent page, the admin page and their tests.
 * Design: docs/superpowers/specs/2026-12-09-elemental-demo-day-rsvp-design.md.
 */

export const DEMO_DAY = {
  /** Angpao's map link (2026-12-09). */
  mapUrl: "https://maps.app.goo.gl/1kKDiYk2h9Ph1VnH9",
  prepFrom: "11:00",
  startAt: "13:00",
  /** Answer by Thu 10 Dec 21:00 Bangkok (Angpao, 2026-12-09). Later answers save, marked late. */
  deadline: new Date("2026-12-10T21:00:00+07:00"),
  /** One guest per student (Angpao, 2026-12-09). */
  maxGuests: 1,
} as const;

/** What students read before anything else (Angpao, 2026-12-09). */
export const DEMO_DAY_INFO_TH = [
  "วันเสาร์ที่ 12 ธ.ค. ที่ตึก CSII จุฬาฯ",
  `งานเริ่ม ${DEMO_DAY.startAt} น. มาเตรียมบูธได้ตั้งแต่ ${DEMO_DAY.prepFrom} น.`,
  "มีขนมและเครื่องดื่มให้ แต่อาหารมื้อหลักต้องเตรียมมาเองหรือหาซื้อเองนะคะ",
  // Dress code (Angpao, 2026-12-09). DRAFT copy.
  "การแต่งกาย: ชุดสุภาพแบบ business casual หรือชุดนักเรียน",
  "ตอบแบบฟอร์มนี้ภายในวันพฤหัสบดีที่ 10 ธ.ค. เวลา 21:00 น.",
] as const;

/**
 * Whether real students see the Demo Day card and form (Angpao, 2026-12-09: "make sure
 * it doesn't notify students in a team yet until I tell you"). Off unless
 * ELEMENTAL_DEMO_DAY_STUDENTS=open; staff test links work either way. The bot has its
 * own switch (ELEMENTAL_DEMO_DAY), also off by default.
 */
export function demoDayOpenToStudents(env: Record<string, string | undefined> = process.env): boolean {
  return env.ELEMENTAL_DEMO_DAY_STUDENTS?.trim() === "open";
}

export function isLate(now: Date = new Date()): boolean {
  return now.getTime() > DEMO_DAY.deadline.getTime();
}

// ---------------------------------------------------------------------------
// The parent's signature: drawn by hand on a pad, sent as strokes, never an image
// (Angpao, 2026-12-09: "consent is drawn by hand, not upload pic or click approve").

export const PAD = { width: 600, height: 200 } as const;
const LIMITS = {
  maxStrokes: 40,
  maxPoints: 4000,
  /** Enough to be a signature, not a tap: 2 strokes or 60 points ... */
  minStrokes: 2,
  minPoints: 60,
  /** ... and real ink: a total line length and a size on the pad. */
  minInk: 150,
  minWidth: 60,
  minHeight: 20,
  minMs: 300,
  maxMs: 5 * 60_000,
  /** Points may sit just off the pad edge while drawing. */
  slack: 10,
} as const;

export type Point = { x: number; y: number; t: number };
export type Stroke = Point[];
export type StrokeCheck = { ok: true; strokes: Stroke[] } | { ok: false; reason: "shape" | "too_little" | "too_fast" | "too_slow" };

function isPoint(p: unknown): p is Point {
  if (!p || typeof p !== "object") return false;
  const { x, y, t } = p as Record<string, unknown>;
  return [x, y, t].every((v) => typeof v === "number" && Number.isFinite(v));
}

/** Whether these strokes look drawn by a hand. The server runs this before it renders or stores anything. */
export function validateStrokes(input: unknown): StrokeCheck {
  if (!Array.isArray(input) || input.length > LIMITS.maxStrokes) return { ok: false, reason: "shape" };
  let points = 0;
  for (const s of input) {
    if (!Array.isArray(s)) return { ok: false, reason: "shape" };
    points += s.length;
  }
  if (points > LIMITS.maxPoints) return { ok: false, reason: "shape" };
  const strokes: Stroke[] = [];
  let ink = 0;
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity, minT = Infinity, maxT = -Infinity;
  for (const s of input as unknown[][]) {
    const stroke: Stroke = [];
    for (const p of s) {
      if (!isPoint(p)) return { ok: false, reason: "shape" };
      const { x, y, t } = p;
      if (x < -LIMITS.slack || x > PAD.width + LIMITS.slack || y < -LIMITS.slack || y > PAD.height + LIMITS.slack || t < 0) {
        return { ok: false, reason: "shape" };
      }
      const prev = stroke[stroke.length - 1];
      if (prev) {
        if (t < prev.t) return { ok: false, reason: "shape" };
        ink += Math.hypot(x - prev.x, y - prev.y);
      }
      stroke.push({ x, y, t });
      minX = Math.min(minX, x); maxX = Math.max(maxX, x);
      minY = Math.min(minY, y); maxY = Math.max(maxY, y);
      minT = Math.min(minT, t); maxT = Math.max(maxT, t);
    }
    if (stroke.length) strokes.push(stroke);
  }
  const enough = strokes.length >= LIMITS.minStrokes || points >= LIMITS.minPoints;
  if (!enough || ink < LIMITS.minInk || maxX - minX < LIMITS.minWidth || maxY - minY < LIMITS.minHeight) {
    return { ok: false, reason: "too_little" };
  }
  const span = maxT - minT;
  if (span < LIMITS.minMs) return { ok: false, reason: "too_fast" };
  if (span > LIMITS.maxMs) return { ok: false, reason: "too_slow" };
  return { ok: true, strokes };
}

const r1 = (n: number) => Math.round(n * 10) / 10;

/** The signature as an SVG the server renders to PNG: black round lines on a white pad. */
export function strokesToSvg(strokes: Stroke[]): string {
  const paths = strokes
    .map((s) => {
      const d = s.map((p, i) => `${i ? "L" : "M"}${r1(p.x)} ${r1(p.y)}`).join(" ") + (s.length === 1 ? ` l0.1 0` : "");
      return `<path d="${d}" fill="none" stroke="#111" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`;
    })
    .join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${PAD.width}" height="${PAD.height}" viewBox="0 0 ${PAD.width} ${PAD.height}"><rect width="100%" height="100%" fill="#fff"/>${paths}</svg>`;
}

// ---------------------------------------------------------------------------
// The form.

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Digits only, +66 written as 0; null when it isn't a phone number. */
export function normalisePhone(raw: string): string | null {
  let digits = raw.replace(/[\s\-().]/g, "");
  if (digits.startsWith("+66")) digits = "0" + digits.slice(3);
  return /^[0-9]{9,15}$/.test(digits) ? digits : null;
}

/** A guest's contact as stored: { email } or { phone }, or null when it is neither. */
export function parseContact(raw: string): { email: string } | { phone: string } | null {
  const v = raw.trim();
  if (EMAIL.test(v) && v.length <= 120) return { email: v.toLowerCase() };
  const phone = normalisePhone(v);
  return phone ? { phone } : null;
}

export const GUEST_RELATIONSHIPS = ["parent", "teacher", "other"] as const;
export const GUEST_RELATIONSHIP_TH: Record<(typeof GUEST_RELATIONSHIPS)[number], string> = {
  parent: "ผู้ปกครอง",
  teacher: "ครู",
  other: "อื่นๆ",
};

const guestSchema = z
  .object({
    name: z.string().trim().min(1).max(80),
    contact: z.string().trim().min(1).max(120).refine((v) => parseContact(v) !== null),
    relationship: z.enum(GUEST_RELATIONSHIPS),
    relationshipOther: z.string().trim().max(60).optional(),
  })
  .refine((g) => g.relationship !== "other" || (g.relationshipOther ?? "").length > 0, { path: ["relationshipOther"] });

export const rsvpFormSchema = z
  .object({
    letterWanted: z.boolean(),
    letterSchool: z.string().trim().max(200).optional(),
    letterFullNameTh: z.string().trim().max(200).optional(),
    guests: z.array(guestSchema).max(DEMO_DAY.maxGuests),
  })
  .refine((f) => !f.letterWanted || ((f.letterSchool ?? "").length > 0 && (f.letterFullNameTh ?? "").length > 0), {
    path: ["letterSchool"],
  });
export type RsvpForm = z.infer<typeof rsvpFormSchema>;

export const parentSignSchema = z.object({
  parentName: z.string().trim().min(1).max(120),
  relationship: z.string().trim().min(1).max(60),
  /** For emergencies on the day (the consent document, section 4). */
  parentPhone: z.string().trim().min(1).max(30).refine((v) => normalisePhone(v) !== null),
  photoOk: z.boolean(),
  strokes: z.unknown(),
});
export type ParentSign = z.infer<typeof parentSignSchema>;

// ---------------------------------------------------------------------------
// Where a student stands.

export type RsvpState = "none" | "not_coming" | "waiting_parent" | "done";

export function rsvpState(row: { attending: boolean; parent_signed_at: string | null } | null): RsvpState {
  if (!row) return "none";
  if (!row.attending) return "not_coming";
  return row.parent_signed_at ? "done" : "waiting_parent";
}
