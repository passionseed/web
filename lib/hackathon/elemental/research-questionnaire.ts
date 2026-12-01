import { z } from "zod";

import { SCALE_SECTIONS, SCALES_VERSION } from "./research-scales";

/**
 * The Elemental start and end questionnaires.
 *
 * Start: screening (Dr. Jing Tang's advice, 2026-11-30: screen experience by
 * asking students to describe a past project and who it was for, not by
 * titles), then the scales, then the research question. End: the scales
 * again, so the two can be compared.
 *
 * Answers are stored as one JSON object keyed by item id. Change an item's
 * meaning only together with QUESTIONNAIRE_VERSION.
 */

export type Phase = "start" | "end";

export type ChoiceItem = {
  kind: "choice";
  id: string;
  th: string;
  options: readonly { value: string; th: string }[];
};
export type TextItem = { kind: "text"; id: string; th: string; hint?: string; min: number; max: number };
export type LikertItem = { kind: "likert"; id: string; th: string };

export type Item = ChoiceItem | TextItem | LikertItem;

export type Section = {
  id: string;
  title: string;
  intro?: string;
  /** Labels for 1..n on this section's likert items. */
  scale?: readonly string[];
  items: readonly Item[];
};

export const SCREENING: Section = {
  id: "screening",
  title: "เคยทำอะไรมาบ้าง",
  intro: "ไม่มีถูกผิด ไม่มีผลกับการตัดสิน ตอบตามจริงช่วยให้ทีมงานจัดเวิร์กช็อปและพี่ mentor ให้เหมาะกับแต่ละคน",
  items: [
    {
      kind: "choice",
      id: "hackathons",
      th: "เคยแข่ง hackathon หรือแข่งทำโปรเจกต์มาแล้วกี่ครั้ง",
      options: [
        { value: "0", th: "ยังไม่เคย" },
        { value: "1", th: "1 ครั้ง" },
        { value: "2-3", th: "2 ถึง 3 ครั้ง" },
        { value: "4+", th: "4 ครั้งขึ้นไป" },
      ],
    },
    {
      kind: "choice",
      id: "shipped",
      th: "เคยทำอะไรที่มีคนอื่นใช้จริงไหม เช่น แอป เว็บ สินค้า หรือกิจกรรม",
      options: [
        { value: "none", th: "ยังไม่เคย" },
        { value: "one", th: "เคย 1 อย่าง" },
        { value: "many", th: "เคยหลายอย่าง" },
      ],
    },
    {
      kind: "choice",
      id: "aiBuild",
      th: "เคยใช้ AI ช่วยเขียนโค้ดหรือสร้างแอปไหม",
      options: [
        { value: "never", th: "ไม่เคย" },
        { value: "tried", th: "เคยลอง" },
        { value: "often", th: "ใช้บ่อย" },
      ],
    },
    {
      kind: "text",
      id: "pastProject",
      th: "เล่าโปรเจกต์ที่เคยทำมาหนึ่งอย่าง ทำอะไร และส่วนไหนที่เราลงมือทำเอง",
      hint: "ถ้ายังไม่เคยทำ พิมพ์ว่า ยังไม่เคย",
      min: 5,
      max: 800,
    },
    {
      kind: "text",
      id: "pastCustomer",
      th: "โปรเจกต์นั้นทำให้ใคร ใครเป็นคนใช้หรือได้ประโยชน์",
      hint: "ถ้ายังไม่เคยทำ พิมพ์ว่า ยังไม่เคย",
      min: 2,
      max: 400,
    },
  ],
};

export const RESEARCH_ITEM_ID = "researchOptIn";

export const QUESTIONNAIRE_VERSION = `2026-11-30+${SCALES_VERSION}`;

export function sectionsFor(phase: Phase): readonly Section[] {
  return phase === "start" ? [SCREENING, ...SCALE_SECTIONS] : SCALE_SECTIONS;
}

export function itemsFor(phase: Phase): Item[] {
  return sectionsFor(phase).flatMap((s) => [...s.items]);
}

function likertMax(phase: Phase, itemId: string): number {
  const section = sectionsFor(phase).find((s) => s.items.some((i) => i.id === itemId));
  return section?.scale?.length ?? 5;
}

/**
 * Validates one phase's answers: every item answered, choices from the list,
 * likert within its section's range. The start phase also needs the research
 * yes or no, which is stored on the member, not in the answers.
 */
export function answersSchema(phase: Phase) {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const item of itemsFor(phase)) {
    if (item.kind === "choice") {
      const values = item.options.map((o) => o.value) as [string, ...string[]];
      shape[item.id] = z.enum(values);
    } else if (item.kind === "text") {
      shape[item.id] = z.string().trim().min(item.min).max(item.max);
    } else {
      shape[item.id] = z.number().int().min(1).max(likertMax(phase, item.id));
    }
  }
  return z.object(shape).strict();
}
