import { z } from "zod";

import type { ElementKey } from "@/components/hackathon/elemental/media";

import type { CertificateKind } from "./certificate";

/**
 * The Elemental end-of-event feedback form (HAC-128, Big, 2026-12-13): a
 * student answers it, then the certificate unlocks.
 *
 * PROPOSED, waiting for Big's OK before it is locked. Adapted from the SHIFT
 * feedback form (lib/shift/feedback.ts: satisfaction, recommend, canDoNow,
 * confidence, changeNext, continueProject) and company-brain
 * feedback-form-brief.md (project status, support interest; skipping is
 * allowed for the open questions). The "what helped" options are the parts of
 * the event the site already names: the three workshops (facts.ts SCHEDULE),
 * mentors, the owner Q&A, the team's Discord room, the island and the AI
 * tools guide.
 *
 * Every question has its own small game, named by `widget` (Big, 2026-12-13:
 * "not just multiple choice and a text box"): lighting the orb, friends
 * walking onto the island, a reason map, the project's trail, stairs, sparks
 * on the event map, a sentence to finish, a fork in the road, a raised hand
 * and a message in a bottle. Under each is a plain scale, choice, multi-pick
 * or text, so staff totals and validation stay simple.
 *
 * Five question steps, one per element, then the name. Answers are stored as
 * one JSON object keyed by question id. Change a question's meaning only
 * together with FEEDBACK_FORM_VERSION.
 *
 * Privacy (participants are minors): no question asks for a name, school,
 * contact or family detail. Staff see totals only (/admin/hackathon/feedback).
 */

export const FEEDBACK_FORM_VERSION = "2026-12-13.2";

export type Option = { value: string; th: string };
export type ReasonOption = Option & { side: "like" | "block" };

export type ScaleQuestion = {
  kind: "scale";
  id: string;
  th: string;
  min: number;
  max: number;
  lowTh: string;
  highTh: string;
  widget: "orb" | "friends" | "stairs";
  /** One word per point, shown big as the student picks. */
  levelsTh?: readonly string[];
};
export type ChoiceQuestion = { kind: "choice"; id: string; th: string; options: readonly Option[]; widget: "trail" | "fork" | "hands" };
export type MultiQuestion = {
  kind: "multi";
  id: string;
  th: string;
  hint: string;
  options: readonly (Option | ReasonOption)[];
  max: number;
  widget: "reasonMap" | "sparks";
};
export type TextQuestion = {
  kind: "text";
  id: string;
  th: string;
  hint: string;
  max: number;
  widget: "sentence" | "bottle" | "mapNode";
  /** The sentence around the blank (widget "sentence"). */
  prefix?: string;
  suffix?: string;
  /** Tap to drop into the blank. */
  suggestions?: readonly string[];
};
export type Question = ScaleQuestion | ChoiceQuestion | MultiQuestion | TextQuestion;

export type FeedbackStep = {
  element: ElementKey;
  /** The step's short name, shown under its element in the progress bar. */
  title: string;
  questions: readonly Question[];
};

export const REASON_OPTIONS: readonly ReasonOption[] = [
  { value: "real_problem", th: "ได้แก้ปัญหาจริง", side: "like" },
  { value: "team", th: "ได้ทีมดี", side: "like" },
  { value: "mentors", th: "พี่ mentor ช่วยได้จริง", side: "like" },
  { value: "owners", th: "ได้คุยกับเจ้าของโจทย์", side: "like" },
  { value: "portfolio", th: "ได้ผลงานใส่พอร์ต", side: "like" },
  { value: "ai", th: "ได้ลองเครื่องมือ AI", side: "like" },
  { value: "fun", th: "สนุก", side: "like" },
  { value: "time", th: "เวลาน้อยไป", side: "block" },
  { value: "unclear", th: "โจทย์ไม่ค่อยชัด", side: "block" },
  { value: "team_gap", th: "ทีมไม่ค่อยลงตัว", side: "block" },
  { value: "discord", th: "Discord ใช้ยาก", side: "block" },
  { value: "school", th: "ชนกับเรียนหรือสอบ", side: "block" },
  { value: "online", th: "ออนไลน์แล้วไม่ค่อยอิน", side: "block" },
];

export const FEEDBACK_STEPS: readonly FeedbackStep[] = [
  {
    element: "earth",
    title: "ภาพรวม",
    questions: [
      {
        kind: "scale",
        id: "overall",
        widget: "orb",
        th: "โดยรวม Elemental เป็นยังไง",
        min: 1,
        max: 5,
        lowTh: "ไม่โอเคเลย",
        highTh: "ดีมาก",
        levelsTh: ["ไม่โอเคเลย", "พอได้", "โอเค", "ดี", "ดีมาก"],
      },
      { kind: "scale", id: "recommend", widget: "friends", th: "ถ้ามีอีกรอบ จะชวนเพื่อนมาไหม", min: 0, max: 10, lowTh: "ไม่ชวนเลย", highTh: "ชวนแน่นอน" },
    ],
  },
  {
    element: "water",
    title: "เหตุผล",
    questions: [
      {
        kind: "multi",
        id: "reasons",
        widget: "reasonMap",
        th: "อะไรทำให้รู้สึกแบบนี้",
        hint: "แตะเพื่อโยงเข้าแผนที่ ได้สูงสุด 5 ข้อ ทั้งที่ชอบและที่ติด",
        max: 5,
        options: REASON_OPTIONS,
      },
      { kind: "text", id: "reasonOther", widget: "mapNode", th: "เหตุผลอื่น", hint: "เพิ่มเองได้ 1 ข้อ", max: 120 },
    ],
  },
  {
    element: "air",
    title: "ผลงาน",
    questions: [
      {
        kind: "choice",
        id: "projectStage",
        widget: "trail",
        th: "ผลงานของทีมเดินมาถึงไหนแล้ว",
        options: [
          { value: "idea", th: "ไอเดียหรือแผน" },
          { value: "prototype", th: "ต้นแบบ ยังใช้จริงไม่ได้" },
          { value: "working", th: "ใช้งานได้ ยังไม่มีคนลอง" },
          { value: "tested", th: "คนที่เจอปัญหาได้ลองใช้แล้ว" },
          { value: "unsure", th: "ไม่แน่ใจ" },
        ],
      },
      {
        kind: "scale",
        id: "confidence",
        widget: "stairs",
        th: "ถ้าพรุ่งนี้ต้องเริ่มโปรเจกต์ใหม่เอง โดยไม่มีพี่ mentor มั่นใจแค่ไหน",
        min: 1,
        max: 5,
        lowTh: "ยังไม่ไหว",
        highTh: "ลุยเลย",
        levelsTh: ["ยังไม่ไหว", "ลังเล", "พอไหว", "มั่นใจ", "ลุยเลย"],
      },
    ],
  },
  {
    element: "fire",
    title: "สิ่งที่ได้",
    questions: [
      {
        kind: "multi",
        id: "helped",
        widget: "sparks",
        th: "อะไรช่วยทีมเรามากที่สุด",
        hint: "วางประกายไฟได้ 3 ดวง",
        max: 3,
        options: [
          { value: "ws_interview", th: "เวิร์กช็อปสัมภาษณ์" },
          { value: "ws_build", th: "เวิร์กช็อปสร้างผลงาน" },
          { value: "ws_pitch", th: "เวิร์กช็อปนำเสนอ" },
          { value: "mentors", th: "พี่ mentor" },
          { value: "owner_qa", th: "Q&A เจ้าของโจทย์" },
          { value: "team_room", th: "ห้องทีมใน Discord" },
          { value: "island", th: "เกาะ Elemental" },
          { value: "ai_tools", th: "คู่มือ AI" },
        ],
      },
      {
        kind: "text",
        id: "canDoNow",
        widget: "sentence",
        th: "เติมประโยคให้จบ",
        hint: "เล่าเป็นงานจริงสักอย่าง ข้ามได้",
        prefix: "ตอนนี้ฉัน",
        suffix: "ได้แล้ว",
        suggestions: ["สัมภาษณ์คนที่เจอปัญหา", "ทำต้นแบบด้วย AI", "pitch ต่อหน้ากรรมการ", "ทำงานกับทีมออนไลน์"],
        max: 300,
      },
    ],
  },
  {
    element: "aether",
    title: "ต่อจากนี้",
    questions: [
      {
        kind: "choice",
        id: "continueProject",
        widget: "fork",
        th: "จบงานแล้ว จะเดินทางไหนต่อ",
        options: [
          { value: "own", th: "ทำผลงานทีมเราต่อ" },
          { value: "new", th: "เริ่มโปรเจกต์ใหม่" },
          { value: "join", th: "ไปช่วยโปรเจกต์เพื่อน" },
          { value: "not_now", th: "พักก่อน" },
        ],
      },
      {
        kind: "choice",
        id: "supportInterest",
        widget: "hands",
        th: "ถ้ามีที่ให้ทำโปรเจกต์ต่อ โดยมีพี่ช่วยดู ยกมือไหม",
        options: [
          { value: "yes", th: "ยกเลย" },
          { value: "maybe", th: "อาจจะ" },
          { value: "unsure", th: "ยังไม่รู้" },
          { value: "no", th: "ไม่ยก" },
        ],
      },
      { kind: "text", id: "changeNext", widget: "bottle", th: "ฝากข้อความใส่ขวด: ถ้าจัดอีกครั้ง อยากให้เปลี่ยนหรือเพิ่มอะไร", hint: "ตรงๆ ได้เลย ข้ามได้", max: 600 },
    ],
  },
];

/** The last step: the name that goes on the certificate. */
export const NAME_STEP = { element: null, title: "เกียรติบัตร" } as const;

export const STEP_COUNT = FEEDBACK_STEPS.length + 1;

export const QUESTIONS: readonly Question[] = FEEDBACK_STEPS.flatMap((s) => [...s.questions]);

export type Answers = Record<string, number | string | string[]>;

/** Scales, choices and the multi-pick need an answer; the open questions can be skipped. */
export function isRequired(q: Question): boolean {
  return q.kind !== "text";
}

export function isAnswered(q: Question, value: unknown): boolean {
  if (q.kind === "scale") return typeof value === "number";
  if (q.kind === "choice") return typeof value === "string" && value.length > 0;
  if (q.kind === "multi") return Array.isArray(value) && value.length > 0;
  return typeof value === "string" && value.trim().length > 0;
}

/** The first question on `step` still missing an answer, or null when the step is done. */
export function firstMissing(step: number, answers: Answers): Question | null {
  const s = FEEDBACK_STEPS[step];
  if (!s) return null;
  return s.questions.find((q) => isRequired(q) && !isAnswered(q, answers[q.id])) ?? null;
}

function questionSchema(q: Question): z.ZodTypeAny {
  if (q.kind === "scale") return z.number().int().min(q.min).max(q.max);
  if (q.kind === "choice") return z.enum(q.options.map((o) => o.value) as [string, ...string[]]);
  if (q.kind === "multi") return z.array(z.enum(q.options.map((o) => o.value) as [string, ...string[]])).min(1).max(q.max).refine((v) => new Set(v).size === v.length);
  return z.string().trim().max(q.max);
}

/** A draft: any subset of valid answers. Unknown keys are dropped, so an old form's draft never fails to save. */
export const draftAnswersSchema = z.object(Object.fromEntries(QUESTIONS.map((q) => [q.id, questionSchema(q).optional()]))).strip();

/** The finished form: every required question answered. */
export const finalAnswersSchema = z
  .object(Object.fromEntries(QUESTIONS.map((q) => [q.id, isRequired(q) ? questionSchema(q) : questionSchema(q).optional()])))
  .strip();

/** The name on the certificate: what the student types or confirms. Letters, marks, spaces and . - ' only. */
export const CERTIFICATE_NAME_MAX = 60;
export const certificateNameSchema = z
  .string()
  .transform((v) => v.normalize("NFC").replace(/\s+/g, " ").trim())
  .pipe(
    z
      .string()
      .min(2, "ใส่ชื่ออย่างน้อย 2 ตัวอักษร")
      .max(CERTIFICATE_NAME_MAX, `ชื่อยาวได้ไม่เกิน ${CERTIFICATE_NAME_MAX} ตัวอักษร`)
      .regex(/^[\p{L}\p{M}][\p{L}\p{M} .'-]*$/u, "ใช้ได้แค่ตัวอักษร เว้นวรรค จุด และขีด"),
  );

/** The name on the English certificate: Latin letters, spaces and . - ' only (Angpao, 2026-12-14). */
export const certificateNameEnSchema = z
  .string()
  .transform((v) => v.normalize("NFC").replace(/\s+/g, " ").trim())
  .pipe(
    z
      .string()
      .min(2, "ใส่ชื่ออย่างน้อย 2 ตัวอักษร")
      .max(CERTIFICATE_NAME_MAX, `ชื่อยาวได้ไม่เกิน ${CERTIFICATE_NAME_MAX} ตัวอักษร`)
      .regex(/^[A-Za-z][A-Za-z .'-]*$/, "ใช้ตัวอักษรภาษาอังกฤษ เว้นวรรค จุด และขีด"),
  );

export const saveFeedbackSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("draft"), step: z.number().int().min(0).max(STEP_COUNT - 1), answers: draftAnswersSchema }),
  z.object({ action: z.literal("submit"), answers: finalAnswersSchema, certificateName: certificateNameSchema }),
  z.object({ action: z.literal("rename"), certificateName: certificateNameSchema }),
  z.object({ action: z.literal("rename_en"), certificateNameEn: certificateNameEnSchema }),
]);
export type SaveFeedbackInput = z.input<typeof saveFeedbackSchema>;

/** Where a student stands on the way to the certificate. */
export type CertificateGate =
  /** The team has no hand-in: no project in the gallery, so no certificate (Big, 2026-12-13). */
  | "no_handin"
  /** Under 20 with no parent's yes (research.ts certificateAllowed). */
  | "parent"
  | "open";

export type CertificateFacts = {
  /** The name on the sign-up, offered for the student to confirm or change. */
  suggestedName: string;
  teamName: string | null;
  element: ElementKey | null;
  /** Which certificate the team earned (certificate-awards.ts). Default: participation. */
  kind?: CertificateKind;
};

export type FeedbackRecord = {
  answers: Answers;
  step: number;
  certificateName: string | null;
  /** The name in Latin letters, for the English certificate. Null until the student types it. */
  certificateNameEn?: string | null;
  submittedAt: string | null;
  updatedAt: string | null;
};

export type CertificatePageState = {
  gate: CertificateGate;
  facts: CertificateFacts;
  feedback: FeedbackRecord | null;
  /** Gate "no_handin": the team's own hand-in page, still open to a team with no hand-in (research.ts, lateHandIn). */
  handInHref?: string | null;
  /** The team's hand-in is approved for the public gallery, so the A4 carries a QR to its page. */
  galleryQr?: boolean;
};
