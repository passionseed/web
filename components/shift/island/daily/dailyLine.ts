/**
 * Today's line as the student builds it: one quick chip, optional words, or
 * both. Pure, so the rule is easy to test: what is saved, and whether it is
 * long enough to be the day's line (the roots rule, REFLECTION_MIN_CHARS).
 */
import { REFLECTION_MIN_CHARS } from "@/lib/shift-island/rounds-rules";
import { TEXT_LIMITS } from "@/lib/supabase/shift-quests/types";

import { DAILY_LINE, type DailyChip } from "./copy";

export type DailyLineCheck =
  | { ok: true; line: string }
  | { ok: false; reason: "short" | "long" };

/** Characters as the database counts them (code points). */
const chars = (text: string) => Array.from(text).length;

/**
 * The line to save: the chip's sentence, then the student's words after a
 * colon; or the words alone. Refused when nothing reaches the minimum (no
 * chip and a short note) or the whole is over the journal's limit.
 */
export function dailyLine(chip: DailyChip | null, text: string): DailyLineCheck {
  const words = text.trim().replace(/\s+/g, " ");
  const sentence = chip ? DAILY_LINE.saved[chip] : "";
  const line = sentence && words ? `${sentence}: ${words}` : sentence || words;
  if (chars(line) < REFLECTION_MIN_CHARS) return { ok: false, reason: "short" };
  if (chars(line) > TEXT_LIMITS.learned) return { ok: false, reason: "long" };
  return { ok: true, line };
}
