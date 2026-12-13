import { z } from "zod";

import type { ElementKey } from "@/components/hackathon/elemental/media";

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
 * Five steps, one per element, so the progress bar is the five elements
 * lighting up. Answers are stored as one JSON object keyed by question id.
 * Change a question's meaning only together with FEEDBACK_FORM_VERSION.
 *
 * Privacy (participants are minors): no question asks for a name, school,
 * contact or family detail. Staff see totals only (/admin/hackathon/feedback).
 */

export const FEEDBACK_FORM_VERSION = "2026-12-13";

export type Option = { value: string; th: string };

export type ScaleQuestion = { kind: "scale"; id: string; th: string; min: number; max: number; lowTh: string; highTh: string };
export type ChoiceQuestion = { kind: "choice"; id: string; th: string; options: readonly Option[] };
export type MultiQuestion = { kind: "multi"; id: string; th: string; hint: string; options: readonly Option[]; max: number };
export type TextQuestion = { kind: "text"; id: string; th: string; hint: string; max: number };
export type Question = ScaleQuestion | ChoiceQuestion | MultiQuestion | TextQuestion;

export type FeedbackStep = {
  element: ElementKey;
  /** The step's short name, shown under its element in the progress bar. */
  title: string;
  questions: readonly Question[];
};

export const FEEDBACK_STEPS: readonly FeedbackStep[] = [
  {
    element: "earth",
    title: "ภาพรวม",
    questions: [
      { kind: "scale", id: "overall", th: "โดยรวม Elemental เป็นยังไงบ้าง", min: 1, max: 5, lowTh: "ไม่โอเคเลย", highTh: "ดีมาก" },
      { kind: "scale", id: "recommend", th: "ถ้ามีงานแบบนี้อีก จะชวนเพื่อนมาไหม", min: 0, max: 10, lowTh: "ไม่ชวนแน่นอน", highTh: "ชวนแน่นอน" },
    ],
  },
  {
    element: "water",
    title: "ผลงาน",
    questions: [
      {
        kind: "choice",
        id: "projectStage",
        th: "ผลงานของทีมไปถึงไหนแล้ว",
        options: [
          { value: "idea", th: "ยังเป็นไอเดียหรือแผน" },
          { value: "prototype", th: "มีต้นแบบ แต่ยังใช้งานไม่ได้จริง" },
          { value: "working", th: "ใช้งานได้ แต่ยังไม่ได้ให้คนที่เจอปัญหาลองใช้" },
          { value: "tested", th: "ใช้งานได้ และให้คนที่เจอปัญหาลองใช้แล้ว" },
          { value: "unsure", th: "ไม่แน่ใจ" },
        ],
      },
      { kind: "scale", id: "confidence", th: "ตอนนี้มั่นใจแค่ไหน ที่จะเริ่มโปรเจกต์ใหม่เองโดยไม่มีพี่ mentor", min: 1, max: 5, lowTh: "ยังไม่มั่นใจ", highTh: "มั่นใจมาก" },
    ],
  },
  {
    element: "air",
    title: "สิ่งที่ได้",
    questions: [
      {
        kind: "multi",
        id: "helped",
        th: "อะไรช่วยทีมเรามากที่สุด",
        hint: "เลือกได้สูงสุด 3 ข้อ",
        max: 3,
        options: [
          { value: "ws_interview", th: "เวิร์กช็อปสัมภาษณ์และหากลุ่มลูกค้า" },
          { value: "ws_build", th: "เวิร์กช็อปสร้างผลงาน" },
          { value: "ws_pitch", th: "เวิร์กช็อปการนำเสนอ" },
          { value: "mentors", th: "พี่ mentor" },
          { value: "owner_qa", th: "Q&A กับเจ้าของโจทย์" },
          { value: "team_room", th: "ห้องทีมใน Discord" },
          { value: "island", th: "เกาะ Elemental" },
          { value: "ai_tools", th: "คู่มือเครื่องมือ AI" },
        ],
      },
      { kind: "text", id: "canDoNow", th: "ตอนนี้ทำอะไรได้ ที่ก่อนมา Elemental ยังทำไม่ได้", hint: "เล่าเป็นงานจริงสักอย่าง สั้นๆ ก็ได้ ข้ามได้", max: 600 },
    ],
  },
  {
    element: "fire",
    title: "ต่อจากนี้",
    questions: [
      {
        kind: "choice",
        id: "continueProject",
        th: "หลังจบงาน อยากทำอะไรต่อ",
        options: [
          { value: "own", th: "ทำผลงานของทีมเราต่อ" },
          { value: "new", th: "เริ่มโปรเจกต์ใหม่" },
          { value: "join", th: "ไปช่วยโปรเจกต์ของเพื่อน" },
          { value: "not_now", th: "ยังไม่ตอนนี้" },
        ],
      },
      {
        kind: "choice",
        id: "supportInterest",
        th: "ถ้ามีที่ให้ทำโปรเจกต์ต่อ โดยมีพี่ช่วยดู สนใจไหม",
        options: [
          { value: "yes", th: "สนใจ" },
          { value: "maybe", th: "อาจจะ" },
          { value: "no", th: "ไม่สนใจ" },
          { value: "unsure", th: "ยังไม่แน่ใจ" },
        ],
      },
      { kind: "text", id: "changeNext", th: "ถ้าจัดอีกครั้ง อยากให้เปลี่ยนหรือเพิ่มอะไร", hint: "ตรงๆ ได้เลย ข้ามได้", max: 600 },
    ],
  },
];

/** The fifth step, Aether: the name that goes on the certificate. */
export const NAME_STEP = { element: "aether" as ElementKey, title: "เกียรติบัตร" };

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

export const saveFeedbackSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("draft"), step: z.number().int().min(0).max(STEP_COUNT - 1), answers: draftAnswersSchema }),
  z.object({ action: z.literal("submit"), answers: finalAnswersSchema, certificateName: certificateNameSchema }),
  z.object({ action: z.literal("rename"), certificateName: certificateNameSchema }),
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
};

export type FeedbackRecord = {
  answers: Answers;
  step: number;
  certificateName: string | null;
  submittedAt: string | null;
  updatedAt: string | null;
};

export type CertificatePageState = {
  gate: CertificateGate;
  facts: CertificateFacts;
  feedback: FeedbackRecord | null;
};
