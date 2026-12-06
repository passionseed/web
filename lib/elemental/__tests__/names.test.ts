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
import { breakName, cleanName, ellipsize, labelHeight, maxLabelWidth, MAX_NAME_LINES, NAME_FONT, nameFitter, nameRect, subwords, type NameFont } from "../island/names";
import { renderIsland, renderIslandPixels } from "../island/render";
import { bitmap } from "../island/surface";
import { buildElementalScene, type ElementalPlotInput } from "../island/scene";
import { ELEMENTAL_SLOTS, SECTOR_ORDER, sectorOf } from "../island/sectors";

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

  it("drops what Bai Jamjuree cannot draw (emoji, the micro sign) instead of drawing a box", () => {
    expect(cleanName("แฮกตอนนี้ๆ 😀")).toBe("แฮกตอนนี้ๆ");
    expect(cleanName("Team 🔥🔥 Fire")).toBe("Team Fire");
    expect(cleanName("5 µm")).toBe("5 m");
    expect(cleanName("Café – Ñandú “quotes” …")).toBe("Café – Ñandú “quotes” …");
    expect(cleanName("👨‍👩‍👧")).toBeNull();
  });
});

describe("breakName", () => {
  // A fixed-width stand-in: 6 px per character.
  const width = (t: string) => [...t].length * 6;

  it("keeps a short name on one line", () => {
    expect(breakName("EcoLoop", 54, width)).toEqual(["EcoLoop"]);
  });

  it("keeps one line, and cuts a long name after its last whole word, then an ellipsis", () => {
    expect(MAX_NAME_LINES).toBe(1);
    expect(breakName("Smart Bin Lab", 48, width)).toEqual(["Smart…"]);
    expect(breakName("Air Quality Heroes Bangkok Province", 54, width)).toEqual(["Air…"]);
  });

  it("cuts Thai at a word boundary, never mid-word (no \"บ้า…\")", () => {
    const name = "ปุ๋ยหมักชุมชนบ้านเราที่น่ารักมากๆ";
    const segmenter = new Intl.Segmenter("th", { granularity: "word" });
    const wordsOf = [...segmenter.segment(name)].map((s) => s.segment);
    const prefixes = new Set(wordsOf.map((_, n) => wordsOf.slice(0, n + 1).join("")));
    for (let max = 30; max <= 160; max += 2) {
      const [line] = breakName(name, max, width);
      if (line === name) continue;
      expect(line.endsWith("…")).toBe(true);
      expect([max, prefixes.has(line.slice(0, -1))]).toEqual([max, true]);
      expect(line).not.toMatch(/บ้า…$/);
    }
    // Where "ปุ๋ยหมักชุมชนบ้า…" would fit, the cut falls before "บ้าน".
    expect(ellipsize("ปุ๋ยหมักชุมชนบ้านเรา", 82, width)).toBe("ปุ๋ยหมัก…");
    // A first word too long on its own is cut after a syllable-like piece, before cutting letters.
    expect(ellipsize("Supercalifragilistic", 30, width)).toBe("Su…");
    expect(ellipsize("กระบวนการเรียนรู้", 60, width)).toBe("กระบวนการ…");
    // Only a word with no piece that fits is cut between graphemes.
    expect(ellipsize("MMMMMMMMMMMM", 30, width)).toBe("MMMM…");
  });

  it("splits a long word into syllable-like pieces, never inside a grapheme", () => {
    expect(subwords("Hydroponics")).toEqual(["Hydro", "po", "nics"]);
    expect(subwords("GreenPulse")).toEqual(["Green", "Pulse"]);
    expect(subwords("Bike2School")).toEqual(["Bi", "ke2", "School"]);
    expect(subwords("eco-loop")).toEqual(["eco-", "loop"]);
    expect(subwords("แอปเตือนน้ำท่วม")).toEqual(["แอป", "เตือนน้ำ", "ท่วม"]);
    for (const word of ["ปุ๋ยหมักชุมชน", "ห้องสมุดเคลื่อนที่", "ไฟป่าไม่มา", "Supercalifragilistic"]) {
      const pieces = subwords(word);
      expect(pieces.join("")).toBe(word);
      for (const piece of pieces) expect(piece).not.toMatch(/^[\u0e31\u0e34-\u0e3a\u0e47-\u0e4e]/);
    }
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
    const named = renderIslandPixels(buildElementalScene(plots("น้ำใส")), { layout: "landscape", names: font });
    expect(named.plots[0].name?.lines.join("")).toBe("น้ำใส");
    expect(named.plots[1].name).toBeNull();
    expect(sha(renderIsland(buildElementalScene(plots("น้ำใส")), { layout: "landscape", names: font }).png)).not.toBe(numbers);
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

describe("label sizes", () => {
  it("draws 11 px names on the landscape picture and 12 px on the portrait, one line each", () => {
    expect(NAME_FONT.landscape.px).toBe(11);
    expect(NAME_FONT.portrait.px).toBe(12);
    expect([labelHeight("landscape"), labelHeight("portrait")]).toEqual([18, 19]);
  });

  it.each(ORIENTATIONS)("grows labels into the free space, but never touches another label or covers any plot's tree, flag or lantern (%s)", (orientation) => {
    // Every other slot taken, full-grown trees, lanterns lit: labels grow where neighbours are free.
    const names = ["Water Guardians of Chiang Mai Province", "ปุ๋ยหมักชุมชนบ้านเราเพื่อโลกที่ยั่งยืน", "Team Nova", "ห", "Night Market Recyclers"];
    const rows: ElementalPlotInput[] = Array.from({ length: ELEMENTAL_SLOTS }, (_, k) => k + 1)
      .filter((slot) => slot % 2 === 1 || slot % 7 === 0)
      .map((slot, k) => ({ slot, element: sectorOf(slot) ?? SECTOR_ORDER[0], counted: 7, lit: slot % 3 === 0, badges: 0, name: names[k % names.length] }));
    const drawn = renderIslandPixels(buildElementalScene(rows), { layout: orientation, names: font }).plots;
    expect(drawn.some((p) => p.tag.w > maxLabelWidth(orientation))).toBe(true);
    const clash: string[] = [];
    const overlaps = (a: { x: number; y: number; w: number; h: number }, b: { x: number; y: number; w: number; h: number }) =>
      a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
    // Opaque pixels of a sprite inside a rect.
    const covers = (rect: { x: number; y: number; w: number; h: number }, sprite: string, sx: number, sy: number) => {
      const b = bitmap(sprite);
      for (let j = Math.max(0, rect.y - sy); j < Math.min(b.h, rect.y + rect.h - sy); j++) {
        for (let i = Math.max(0, rect.x - sx); i < Math.min(b.w, rect.x + rect.w - sx); i++) if (b.px[j * b.w + i]) return true;
      }
      return false;
    };
    expect(drawn.filter((p) => p.name).length).toBeGreaterThan(drawn.length * 0.8);
    for (const a of drawn) {
      if (!a.name) continue;
      for (const b of drawn) {
        if (a === b) continue;
        if (a.slot < b.slot && overlaps(a.tag, b.tag)) clash.push(`labels ${a.slot}/${b.slot}`);
        if (covers(a.tag, b.tree.sprite, b.tree.x, b.tree.y)) clash.push(`label ${a.slot} on tree ${b.slot}`);
        if (covers(a.tag, b.flag.sprite, b.flag.x, b.flag.y)) clash.push(`label ${a.slot} on flag ${b.slot}`);
        if (b.lantern && covers(a.tag, b.lantern.sprite, b.lantern.x, b.lantern.y)) clash.push(`label ${a.slot} on lantern ${b.slot}`);
      }
    }
    expect(clash).toEqual([]);
  });
});
