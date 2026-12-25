import type { Tool } from "../types";
import { ANNOYANCES, OWN_ANNOYANCE } from "../problems/content";
import { makerGuide } from "../problems/guide";
import { SAMPLE_SKETCHES } from "./sketch-shapes";

/**
 * Our own words: labels, choices and ready-made content. They pass at once.
 * Anything else was typed by a person, so พี่แนน reads it before the other side does.
 */
export function wordsOf(tool: Tool): string[] {
  switch (tool.kind) {
    case "board": return [tool.title, ...tool.who, ...tool.what];
    case "answers": return [tool.title, ...tool.pairs.flatMap((pair) => [pair.q, pair.a])];
    default: return [tool.title, ...tool.items];
  }
}

/** "โต๊ะ 7" is as much ours as "โต๊ะ 6". */
const plain = (text: string): string => text.replace(/[\d๐-๙]+/g, "#").replace(/\s+/g, " ").trim();

/** Ready answers for "what did you change". The maker taps one or types their own. */
export const CHANGED = ["ทำตัวหนังสือใหญ่ขึ้น", "ลดปุ่มให้เหลือแค่ที่ใช้", "เพิ่มอย่างที่ขาดไป", "เปลี่ยนคำให้ตรงกับที่ใช้จริง"] as const;

/** What to try first when the thing is a printed sheet. */
export const PAPER_TRY = ["ใช้ใบนี้ตอนที่ยุ่งที่สุด", "วางไว้ตรงที่หยิบง่ายที่สุด"] as const;

let known: Set<string> | undefined;
function all(): Set<string> {
  if (known) return known;
  const lines: string[] = [...SAMPLE_SKETCHES.map((sketch) => sketch.label), "แบบที่ 1", "ลองใช้ตอนที่ยุ่งที่สุด", ...CHANGED, ...PAPER_TRY];
  for (const item of [...ANNOYANCES, OWN_ANNOYANCE]) {
    const guide = makerGuide({ kindId: item.id });
    lines.push(item.label, ...item.today.map((choice) => choice.text), ...wordsOf(guide.tool), ...guide.tryThis, ...guide.heard);
  }
  known = new Set(lines.map(plain));
  return known;
}

export const ours = (text: string): boolean => !text.trim() || all().has(plain(text));

/** The lines someone typed themselves, joined for พี่แนน to read, or undefined when there are none. */
export function typedOnly(lines: string[]): string | undefined {
  const typed = [...new Set(lines.filter((line) => !ours(line)))];
  return typed.length ? typed.join(" · ") : undefined;
}
