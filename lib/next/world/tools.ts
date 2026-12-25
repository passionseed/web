import type { Project, Sketch, Tool, ToolState } from "../types";
import { cleanText, whyNotText } from "./text";

export const emptyToolState = (): ToolState => ({ tickets: [], counts: {}, done: {}, opened: {}, uses: {} });

const words = (list: unknown, max: number, length: number): string[] =>
  (Array.isArray(list) ? list : [])
    .map((item) => cleanText(item, length))
    .filter((item) => item && !whyNotText(item))
    .slice(0, max);

/** A tool as it may be shown to someone else: known kinds only, short labels, no links or contacts. */
export function cleanTool(tool: Tool): Tool {
  const base = { title: words([tool.title], 1, 40)[0] ?? "ของที่ทำเอง", big: Boolean(tool.big), ...(tool.paper ? { paper: true } : {}) };
  switch (tool.kind) {
    case "board":
      return { kind: "board", ...base, who: words(tool.who, 12, 16), what: words(tool.what, 12, 24) };
    case "answers":
      return {
        kind: "answers", ...base,
        pairs: (Array.isArray(tool.pairs) ? tool.pairs : [])
          .map((pair) => ({ q: words([pair?.q], 1, 60)[0] ?? "", a: words([pair?.a], 1, 200)[0] ?? "" }))
          .filter((pair) => pair.q && pair.a)
          .slice(0, 8),
      };
    case "counter":
      return { kind: "counter", ...base, items: words(tool.items, 10, 24) };
    default:
      return { kind: "rounds", ...base, items: words(tool.items, 10, 30) };
  }
}

/** The sketch the owner didn't cross out. */
export function keptSketch(project: Project): Sketch | undefined {
  return project.sketchAnswer && project.sketches.find((sketch) => sketch.id !== project.sketchAnswer!.cannotUseId);
}

/** What building starts from: the team's own draft, or the guide's thing in the form the owner chose. */
export function startingTool(project: Project, tool: Tool): Tool {
  // Starts at the ordinary size, so "too small" is something a team can really fix.
  return project.draft ?? { ...tool, big: false, ...(keptSketch(project)?.form === "paper" ? { paper: true } : {}) };
}
