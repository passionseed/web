import type { Tool, ToolKind } from "@/lib/next/types";
import { cleanText, whyNotText } from "@/lib/next/world/text";

/** The same caps cleanTool applies, so nothing typed here is cut later. */
export const LIMITS = {
  title: 40,
  who: { count: 12, length: 16 },
  what: { count: 12, length: 24 },
  pairs: { count: 8, q: 60, a: 200 },
  counter: { count: 10, length: 24 },
  rounds: { count: 10, length: 30 },
} as const;

export const KINDS: { kind: ToolKind; label: string; says: string }[] = [
  { kind: "board", label: "กระดานคิว", says: "จดว่าใครเอาอะไร แล้วกดเสร็จ" },
  { kind: "answers", label: "คำถามคำตอบ", says: "กดคำถาม แล้วหันคำตอบให้ดู" },
  { kind: "counter", label: "ตัวนับ", says: "กดนับของในแต่ละวัน" },
  { kind: "rounds", label: "รายการประจำวัน", says: "ทำแล้วกด พรุ่งนี้เริ่มใหม่" },
];

/** A fresh tool of this kind. The title, the type size and screen or paper stay; the lists start over. */
export function asKind(tool: Tool, kind: ToolKind): Tool {
  const base = { title: tool.title, big: tool.big, paper: tool.paper };
  switch (kind) {
    case "board":
      return { kind, ...base, who: ["โต๊ะ 1", "โต๊ะ 2", "โต๊ะ 3"], what: ["อย่างแรก", "อย่างที่สอง"] };
    case "answers":
      return { kind, ...base, pairs: [{ q: "คำถามที่โดนถามบ่อย", a: "คำตอบสั้น ๆ" }] };
    case "counter":
      return { kind, ...base, items: ["อย่างแรก", "อย่างที่สอง"] };
    case "rounds":
      return { kind, ...base, items: ["อย่างแรก", "อย่างที่สอง"] };
  }
}

/** What a typed line becomes, or why it can't go in. An empty line has no text and no reason. */
export function checkLine(raw: string, max: number, others: string[] = []): { text: string; why: string | null } {
  const text = cleanText(raw, max);
  const why = whyNotText(text) ?? (text && others.includes(text) ? "มีอันนี้แล้ว" : null);
  return { text: why ? "" : text, why };
}

export function moveUp<T>(list: T[], index: number): T[] {
  if (index <= 0 || index >= list.length) return list;
  const next = [...list];
  [next[index - 1], next[index]] = [next[index], next[index - 1]];
  return next;
}

export const without = <T,>(list: T[], index: number): T[] => list.filter((_, other) => other !== index);
export const replaced = <T,>(list: T[], index: number, item: T): T[] => list.map((old, other) => (other === index ? item : old));
