import type { Tool } from "@/lib/next/types";
import { splitLabel } from "./logic";

type Board = Extract<Tool, { kind: "board" }>;

/** "โต๊ะ 1", "โต๊ะ 2"... share a word, so it's written once and the slip has big numbers to circle. */
export function sharedWord(labels: string[]): string | undefined {
  const parts = labels.map(splitLabel);
  const word = parts[0]?.word;
  return parts.length && parts.every((part) => part.number && part.word === word) ? word : undefined;
}

/** A slip's rough height, as a percentage of the page's width. The page holds 142. */
function slipHeight(tool: Board, type: number): number {
  const across = sharedWord(tool.who) === undefined ? 3 : 6;
  const who = tool.who.length ? Math.ceil(tool.who.length / across) * 2.1 * type : 3.2 * type;
  // Ticks sit in two columns, and a long name takes a second line.
  const lettersPerLine = Math.floor((46 - 1.8 * type) / (0.55 * type));
  const lines = tool.what.map((item) => Math.max(1, Math.ceil(Array.from(item).length / lettersPerLine)));
  let what = 0;
  for (let index = 0; index < lines.length; index += 2) what += Math.max(lines[index], lines[index + 1] ?? 1) * 1.5 * type;
  return 1.5 * type + who + what + 2.2 * type + 6;
}

/**
 * How many order slips go down one A4 page: up to three, two with big type, and fewer when
 * the lists are long. `type` is the letter size; it steps down only if one slip can't fit a page.
 */
export function slipLayout(tool: Board): { count: number; type: number } {
  const type = tool.big ? 5 : 4;
  const height = slipHeight(tool, type);
  let count = tool.big ? 2 : 3;
  while (count > 1 && height > 142 / count) count -= 1;
  return { count, type: height > 142 ? 4 : type };
}
