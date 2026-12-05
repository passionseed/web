/**
 * @jest-environment node
 *
 * Team names on the island's plots (names.ts), in place of the plot numbers
 * (Big, 2026-12-05). Drawn with @napi-rs/canvas and Bai Jamjuree Bold, as
 * the bot and the web route draw them.
 */
import { createHash } from "node:crypto";
import path from "node:path";

import { createCanvas, GlobalFonts } from "@napi-rs/canvas";

import { elementalLayout, ORIENTATIONS, treeBase } from "../island/layout";
import { breakName, cleanName, maxLabelWidth, MAX_NAME_LINES, nameFitter, nameRect, type NameFont } from "../island/names";
import { renderIsland, renderIslandPixels } from "../island/render";
import { buildElementalScene, type ElementalPlotInput } from "../island/scene";
import { ELEMENTAL_SLOTS } from "../island/sectors";

const FAMILY = "Elemental Names Test";
beforeAll(() => {
  expect(GlobalFonts.registerFromPath(path.join(process.cwd(), "lib/shift-round/certificate/fonts/BaiJamjuree-Bold.ttf"), FAMILY)).toBeTruthy();
});
const font: NameFont = { createCanvas: (w, h) => createCanvas(w, h), family: FAMILY };
const sha = (b: Buffer) => createHash("sha256").update(b).digest("hex");

const plots = (name?: string): ElementalPlotInput[] => [
  { slot: 1, element: "water", counted: 3, lit: true, badges: 2, name },
  { slot: 2, element: "water", counted: 0, lit: false, badges: 0 },
];

describe("cleanName", () => {
  it("keeps a name, collapses spaces and control characters, and drops empty or non-string values", () => {
    expect(cleanName("  ทีม   น้ำใส\n ใจจริง ")).toBe("ทีม น้ำใส ใจจริง");
    expect(cleanName("")).toBeNull();
    expect(cleanName("   ")).toBeNull();
    expect(cleanName(42)).toBeNull();
    expect(cleanName(null)).toBeNull();
    expect([...cleanName("ก".repeat(80))!]).toHaveLength(60);
  });
});

describe("breakName", () => {
  // A fixed-width stand-in: 6 px per character.
  const width = (t: string) => [...t].length * 6;

  it("keeps a short name on one line", () => {
    expect(breakName("EcoLoop", 54, width)).toEqual(["EcoLoop"]);
  });

  it("breaks at a word onto a second line, and ends a long name in an ellipsis", () => {
    expect(breakName("Smart Bin Lab", 48, width)).toEqual(["Smart", "Bin Lab"]);
    const lines = breakName("Air Quality Heroes Bangkok Province", 54, width);
    expect(lines).toHaveLength(MAX_NAME_LINES);
    expect(lines[1].endsWith("…")).toBe(true);
  });

  it("never splits a Thai tone mark or vowel from its consonant", () => {
    const name = "ปุ๋ยหมักชุมชนบ้านเราที่น่ารักมากๆ";
    const lines = breakName(name, 40, width);
    expect(lines.length).toBeLessThanOrEqual(MAX_NAME_LINES);
    const marks = /^[ัิ-ฺ็-๎]/;
    for (const line of lines) expect(line).not.toMatch(marks);
  });
});

describe("names on the island", () => {
  it("draws the team's name in place of its number, and a plot with no name keeps its number", () => {
    const numbers = sha(renderIsland(buildElementalScene(plots()), { layout: "landscape", names: font }).png);
    expect(sha(renderIsland(buildElementalScene(plots()), { layout: "landscape" }).png)).toBe(numbers);
    expect(sha(renderIsland(buildElementalScene(plots("")), { layout: "landscape", names: font }).png)).toBe(numbers);
    const named = renderIslandPixels(buildElementalScene(plots("ทีมน้ำใสใจจริง")), { layout: "landscape", names: font });
    expect(named.plots[0].name?.lines.join("")).toBe("ทีมน้ำใสใจจริง");
    expect(named.plots[1].name).toBeNull();
    expect(sha(renderIsland(buildElementalScene(plots("ทีมน้ำใสใจจริง")), { layout: "landscape", names: font }).png)).not.toBe(numbers);
  });

  it("falls back to numbers when the canvas fails", () => {
    const broken: NameFont = {
      createCanvas: () => {
        throw new Error("no canvas");
      },
      family: FAMILY,
    };
    const numbers = sha(renderIsland(buildElementalScene(plots()), { layout: "landscape" }).png);
    expect(sha(renderIsland(buildElementalScene(plots("Team Nova")), { layout: "landscape", names: broken }).png)).toBe(numbers);
  });

  it.each(ORIENTATIONS)("keeps every label inside its width and clear of every other label (%s, all 200 plots, longest names)", (orientation) => {
    const layout = elementalLayout(orientation);
    const fit = nameFitter(font, orientation);
    const long = ["Water Guardians of Chiang Mai Province", "ปุ๋ยหมักชุมชนบ้านเราเพื่อโลกที่ยั่งยืน", "MMMMMMMMMMMMMMMMMMMM", "ห"];
    const rects = Array.from({ length: ELEMENTAL_SLOTS }, (_, k) => {
      const name = fit(long[k % long.length])!;
      expect(name.w).toBeLessThanOrEqual(maxLabelWidth(orientation));
      expect(name.lines.length).toBeLessThanOrEqual(MAX_NAME_LINES);
      const { cx, baseY } = treeBase(layout, k + 1);
      return nameRect(name, cx, baseY);
    });
    const clash: string[] = [];
    for (let i = 0; i < rects.length; i++) {
      for (let j = i + 1; j < rects.length; j++) {
        const a = rects[i];
        const b = rects[j];
        if (a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h) clash.push(`${i + 1}/${j + 1}`);
      }
    }
    expect(clash).toEqual([]);
  });
});
