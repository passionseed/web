import type { Problem } from "../../types";
import { cleanTool } from "../../world/tools";
import { whyNotText } from "../../world/text";
import { ANNOYANCES, OWN_ANNOYANCE_ID } from "../content";
import { makerGuide, type MakerGuide } from "../guide";

const guideFor = (kindId: string) => makerGuide({ kindId } as Problem);
const fallback = guideFor(OWN_ANNOYANCE_ID);

function texts(value: unknown): string[] {
  if (typeof value === "string") return [value];
  if (value && typeof value === "object") return Object.values(value).flatMap(texts);
  return [];
}

const cases: [string, MakerGuide][] = ANNOYANCES.map((a) => [a.id, guideFor(a.id)]);

describe("makerGuide", () => {
  it.each(cases)("%s has its own entry", (_id, guide) => {
    expect(guide).not.toBe(fallback);
  });

  it.each(cases)("%s has the right number of lines", (_id, guide) => {
    expect(guide.ask.length).toBeGreaterThanOrEqual(3);
    expect(guide.ask.length).toBeLessThanOrEqual(4);
    expect(guide.heard.length).toBeGreaterThanOrEqual(4);
    expect(guide.heard.length).toBeLessThanOrEqual(6);
    expect(new Set(guide.heard).size).toBe(guide.heard.length);
    expect(guide.tryThis.length).toBeGreaterThanOrEqual(2);
    expect(guide.tryThis.length).toBeLessThanOrEqual(3);
  });

  it.each(cases)("%s has no dashes and no contacts", (_id, guide) => {
    for (const text of texts(guide)) {
      expect(text).not.toMatch(/[\u2013\u2014]/);
      expect(whyNotText(text)).toBeNull();
    }
  });

  it.each(cases)("%s has a tool that is not cut off", (_id, guide) => {
    expect(cleanTool(guide.tool)).toEqual(guide.tool);
  });
});
