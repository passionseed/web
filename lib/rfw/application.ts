import { z } from "zod";

/**
 * Request for Winners application contract, shared by the form on /rfw and
 * POST /api/rfw/apply. No login: winners arrive from posts in in-app
 * browsers. One row per email; see lib/rfw/store.ts.
 *
 * [TH-REVIEW] every Thai message below is draft copy.
 */

export const RFW_STAGES = [
  { value: "m1-3", label: "ม.ต้น" },
  { value: "m4", label: "ม.4" },
  { value: "m5", label: "ม.5" },
  { value: "m6", label: "ม.6" },
  { value: "vocational", label: "ปวช. / ปวส." },
  { value: "university", label: "มหาวิทยาลัย" },
  { value: "other", label: "อื่น ๆ" },
] as const;

export type RfwStage = (typeof RFW_STAGES)[number]["value"];

/** School stages: these applicants are minors, so a parent must know they applied. */
export const RFW_SCHOOL_STAGES: readonly RfwStage[] = ["m1-3", "m4", "m5", "m6"];

export function needsParent(stage: string | null | undefined): boolean {
  return RFW_SCHOOL_STAGES.includes(stage as RfwStage);
}

export const RFW_WIN_YEARS = [
  { value: "2569", label: "2569" },
  { value: "2568", label: "2568" },
  { value: "2567", label: "2567" },
  { value: "older", label: "ก่อนนั้น" },
] as const;

export type RfwWinYear = (typeof RFW_WIN_YEARS)[number]["value"];

/** Team size at the contest; 5 means five or more. */
export const RFW_TEAM_SIZES = [
  { value: "1", label: "คนเดียว" },
  { value: "2", label: "2 คน" },
  { value: "3", label: "3 คน" },
  { value: "4", label: "4 คน" },
  { value: "5", label: "5 คนขึ้นไป" },
] as const;

export const RFW_LIMITS = {
  fullName: 80,
  nickname: 30,
  school: 120,
  email: 120,
  phone: 20,
  contestName: 150,
  award: 80,
  proofUrl: 500,
  project: { min: 10, max: 800 },
  business: { min: 10, max: 800 },
  parentName: 80,
  source: 80,
} as const;

const TOO_LONG = "ยาวเกินไปนิด ลองย่อหน่อย";

const required = (min: number, max: number, message: string) =>
  z.string({ required_error: message }).trim().min(min, message).max(max, TOO_LONG);

const optional = (max: number) =>
  z
    .string()
    .trim()
    .max(max, TOO_LONG)
    .optional()
    .nullable()
    .transform((value) => (value ? value : null));

const PHONE = /^[0-9+\-\s()]{9,20}$/;

const phone = (message: string) =>
  optional(RFW_LIMITS.phone).refine((value) => value === null || PHONE.test(value), message);

function enumOf<T extends string>(values: readonly { value: T }[], message: string) {
  return z.enum(values.map((v) => v.value) as [T, ...T[]], {
    errorMap: () => ({ message }),
  });
}

export const rfwApplicationSchema = z
  .object({
    fullName: required(2, RFW_LIMITS.fullName, "ใส่ชื่อและนามสกุล"),
    nickname: optional(RFW_LIMITS.nickname),
    stage: enumOf(RFW_STAGES, "เลือกว่าตอนนี้เรียนอยู่ชั้นไหน"),
    school: required(2, RFW_LIMITS.school, "ใส่ชื่อโรงเรียนหรือมหาวิทยาลัย"),
    email: z
      .string({ required_error: "ใส่อีเมลไว้ให้เราติดต่อกลับ" })
      .trim()
      .toLowerCase()
      .min(1, "ใส่อีเมลไว้ให้เราติดต่อกลับ")
      .max(RFW_LIMITS.email, TOO_LONG)
      .email("อีเมลดูไม่ถูกต้อง"),
    phone: phone("เบอร์โทรดูไม่ถูกต้อง"),
    contestName: required(2, RFW_LIMITS.contestName, "ใส่ชื่อรายการแข่งขัน"),
    award: required(1, RFW_LIMITS.award, "บอกหน่อยว่าได้รางวัลอะไร"),
    winYear: enumOf(RFW_WIN_YEARS, "เลือกปีที่ได้รางวัล"),
    proofUrl: optional(RFW_LIMITS.proofUrl).refine(
      (value) => value === null || /^https?:\/\/\S+$/i.test(value),
      "ลิงก์ต้องขึ้นต้นด้วย https://",
    ),
    teamSize: enumOf(RFW_TEAM_SIZES, "เลือกจำนวนคนในทีม").transform(Number),
    project: required(RFW_LIMITS.project.min, RFW_LIMITS.project.max, "เล่าผลงานสั้น ๆ อย่างน้อย 1 ประโยค"),
    business: required(RFW_LIMITS.business.min, RFW_LIMITS.business.max, "เล่าสั้น ๆ ว่าอยากพาไปทางไหน"),
    parentName: optional(RFW_LIMITS.parentName),
    parentPhone: phone("เบอร์ผู้ปกครองดูไม่ถูกต้อง"),
    parentAware: z.boolean().optional().default(false),
    consent: z.literal(true, { errorMap: () => ({ message: "ติ๊กยินยอมก่อนส่ง" }) }),
    source: optional(RFW_LIMITS.source),
    /** Honeypot. Humans never see it; bots fill it. The route drops a filled one with a fake "ok". */
    website: z.string().max(500).optional(),
  })
  .superRefine((app, ctx) => {
    if (!needsParent(app.stage)) return;
    if (!app.parentName) ctx.addIssue({ code: "custom", path: ["parentName"], message: "ใส่ชื่อผู้ปกครอง" });
    if (!app.parentPhone) ctx.addIssue({ code: "custom", path: ["parentPhone"], message: "ใส่เบอร์ผู้ปกครอง" });
    if (!app.parentAware) {
      ctx.addIssue({ code: "custom", path: ["parentAware"], message: "บอกผู้ปกครองก่อน แล้วติ๊กช่องนี้" });
    }
  });

export type RfwApplicationInput = z.input<typeof rfwApplicationSchema>;
export type RfwApplication = z.output<typeof rfwApplicationSchema>;
export type RfwField = keyof RfwApplicationInput;
export type RfwErrors = Partial<Record<RfwField, string>>;

export function toRfwErrors(error: z.ZodError): RfwErrors {
  const errors: RfwErrors = {};
  for (const issue of error.issues) {
    const field = issue.path[0] as RfwField | undefined;
    if (field && !errors[field]) errors[field] = issue.message;
  }
  return errors;
}

export function labelOf(options: readonly { value: string; label: string }[], value: string | number): string {
  return options.find((o) => o.value === String(value))?.label ?? String(value);
}
