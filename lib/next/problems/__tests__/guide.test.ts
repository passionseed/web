import type { Problem } from "../../types";
import { cleanTool } from "../../world/tools";
import { ours } from "../../world/ours";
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
const withFallback: [string, MakerGuide][] = [...cases, [OWN_ANNOYANCE_ID, fallback]];

describe("makerGuide", () => {
  it.each(cases)("%s has its own entry", (_id, guide) => {
    expect(guide).not.toBe(fallback);
  });

  it.each(cases)("%s has the right number of lines", (_id, guide) => {
    expect(guide.ask.length).toBeGreaterThanOrEqual(3);
    expect(guide.ask.length).toBeLessThanOrEqual(4);
    expect(guide.guesses).toHaveLength(3);
    expect(guide.tryThis.length).toBeGreaterThanOrEqual(2);
    expect(guide.tryThis.length).toBeLessThanOrEqual(3);
  });

  it.each(withFallback)("%s answers every question, with one line to spare", (_id, guide) => {
    expect(guide.heard).toHaveLength(guide.ask.length + 1);
    expect(new Set(guide.heard).size).toBe(guide.heard.length);
    for (const line of guide.heard) expect(line.length).toBeLessThanOrEqual(80);
  });

  it.each(withFallback)("%s names a screen idea and a paper idea that fit a tab", (_id, guide) => {
    expect(guide.sketches).toHaveLength(2);
    expect(guide.sketches[0]).not.toBe(guide.sketches[1]);
    // Thai vowels and tone marks above and below a letter take no width.
    for (const name of guide.sketches) expect(name.replace(/\p{Mn}/gu, "").length).toBeLessThanOrEqual(14);
  });

  // The talk, the drawings and the thing are ours: only a person's own words wait to be read.
  it.each(withFallback)("%s never waits for our team", (_id, guide) => {
    for (const line of [...guide.heard, ...guide.guesses, ...guide.sketches]) expect(ours(line)).toBe(true);
  });

  it.each(withFallback)("%s has no dashes and no contacts", (_id, guide) => {
    for (const text of texts(guide)) {
      expect(text).not.toMatch(/[\u2013\u2014]/);
      expect(whyNotText(text)).toBeNull();
    }
  });

  it.each(cases)("%s has a tool that is not cut off", (_id, guide) => {
    expect(cleanTool(guide.tool)).toEqual(guide.tool);
  });
});
