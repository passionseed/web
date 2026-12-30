import type { Tone, Tool } from "./content";

/** How the owner ends a sentence. Never guessed from anything: they choose. */
export type Ending = "ค่ะ" | "ครับ";

const ENDINGS: Record<Ending, { statement: string; question: string }> = {
  ค่ะ: { statement: "ค่ะ", question: "คะ" },
  ครับ: { statement: "ครับ", question: "ครับ" },
};

/** An empty blank on paper. Long enough to write on with a pen. */
export const BLANK = "________";

/** The finished lines of a sign, message or list. */
export function fillTool(tool: Tool, tone: Tone, ending: Ending, slots: Record<string, string>): string[] {
  const { statement, question } = ENDINGS[ending];
  return tool[tone].map((line) =>
    line
      .replace(/\{ค่ะ\}/g, statement)
      .replace(/\{คะ\}/g, question)
      .replace(/\{([a-z]+)\}/g, (_, id: string) => slots[id]?.trim() || BLANK),
  );
}
