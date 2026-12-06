import { EVIDENCE_ZONES } from "@/lib/elemental/board/contract";
import { BOARD_COPY } from "@/lib/elemental/board/copy";
import { ALL_BOXES, zoneBit } from "@/lib/elemental/board/evidence";
import { fullHealth } from "@/lib/elemental/island/healing";
import { elementalLayout, treeBase } from "@/lib/elemental/island/layout";
import { ELEMENTAL_SLOTS, sectorOf } from "@/lib/elemental/island/sectors";
import type { ElementalPublicPlot } from "@/lib/supabase/elemental";

import { liveVersion, plotHotspots, plotSheet, sheetColumns, viewerPlot } from "../model";

const plot = (slot: number, extra: Partial<ElementalPublicPlot> = {}): ElementalPublicPlot => ({
  slot,
  element: sectorOf(slot) ?? "water",
  projectName: "Rain Barrel Tracker",
  counted: 0,
  boxes: 0,
  lit: false,
  badges: 0,
  ...extra,
});

describe("sheetColumns: the boxes bitmask to the board's 7 columns", () => {
  it("keeps board order and the board's own Thai titles", () => {
    const columns = sheetColumns(0);
    expect(columns.map((c) => c.zone)).toEqual([...EVIDENCE_ZONES]);
    expect(columns.map((c) => c.title)).toEqual(EVIDENCE_ZONES.map((z) => BOARD_COPY.columns[z].title));
    expect(columns.every((c) => !c.filled)).toBe(true);
  });

  it("reads bit i as EVIDENCE_ZONES[i]", () => {
    for (const zone of EVIDENCE_ZONES) {
      const filled = sheetColumns(zoneBit(zone)).filter((c) => c.filled).map((c) => c.zone);
      expect(filled).toEqual([zone]);
    }
    // map + interview + pitch.
    expect(sheetColumns(0b1000101).filter((c) => c.filled).map((c) => c.zone)).toEqual(["map", "interview", "pitch"]);
    expect(sheetColumns(ALL_BOXES).every((c) => c.filled)).toBe(true);
  });

  it("treats anything that is not a stored bitmask as empty", () => {
    for (const bad of [-1, 128, 3.5, "x", null, undefined, NaN]) expect(sheetColumns(bad).some((c) => c.filled)).toBe(false);
  });
});

describe("plotSheet", () => {
  it("names the team as the map does, with stage and filled count", () => {
    const sheet = plotSheet(plot(12, { element: "fire", projectName: "  Smoke   Alert Map ", counted: 3, boxes: 0b0000111 }));
    expect(sheet).toMatchObject({ slot: 12, name: "Smoke Alert Map", numbered: false, element: "fire", stage: 3, filled: 3 });
  });

  it("falls back to the plot number with no project name, and caps the stage at 7", () => {
    const sheet = plotSheet(plot(7, { projectName: "", counted: 12, boxes: ALL_BOXES }));
    expect(sheet).toMatchObject({ name: "07", numbered: true, stage: 7, filled: 7, columnsKnown: true });
  });

  it("does not claim columns when the stage disagrees with them (the older read: testers, no bitmask)", () => {
    expect(plotSheet(plot(5, { counted: 3, boxes: 0 })).columnsKnown).toBe(false);
    expect(plotSheet(plot(5, { counted: 0, boxes: 0 })).columnsKnown).toBe(true);
  });
});

describe("plotHotspots", () => {
  const every = Array.from({ length: ELEMENTAL_SLOTS }, (_, i) => plot(i + 1));

  it.each(["portrait", "landscape"] as const)("places one target per plot on the picture, in slot order (%s)", (orientation) => {
    const layout = elementalLayout(orientation);
    const spots = plotHotspots([plot(40), plot(3), plot(120)], orientation);
    expect(spots.map((s) => s.slot)).toEqual([3, 40, 120]);
    for (const s of plotHotspots(every, orientation)) {
      expect(s.x).toBeGreaterThanOrEqual(0);
      expect(s.y).toBeGreaterThanOrEqual(0);
      expect(s.x + s.w).toBeLessThanOrEqual(100);
      expect(s.y + s.h).toBeLessThanOrEqual(100);
      // Centred on the tree's foot horizontally, and the foot is inside the box.
      const { cx, baseY } = treeBase(layout, s.slot);
      expect(Math.abs(((s.x + s.w / 2) / 100) * layout.width - cx)).toBeLessThan(2);
      expect((s.y / 100) * layout.height).toBeLessThan(baseY);
      expect(((s.y + s.h) / 100) * layout.height).toBeGreaterThanOrEqual(baseY - 1);
    }
  });

  it("never moves or shrinks as a tree grows, and differs by layout", () => {
    expect(plotHotspots([plot(5, { counted: 0 })], "portrait")).toEqual(plotHotspots([plot(5, { counted: 7, boxes: ALL_BOXES, lit: true, badges: 3 })], "portrait"));
    expect(plotHotspots([plot(5)], "portrait")).not.toEqual(plotHotspots([plot(5)], "landscape"));
  });

  it("keeps targets of neighbouring plots apart at the close-up zoom (1000px portrait): no overlap at 40 x 44 px", () => {
    const layout = elementalLayout("portrait");
    const scale = 1000 / layout.width;
    const boxes = plotHotspots(every, "portrait").map((s) => {
      const w = Math.max(40, (s.w / 100) * 1000);
      const h = Math.max(44, (s.h / 100) * layout.height * scale);
      const cx = ((s.x + s.w / 2) / 100) * 1000;
      const cy = ((s.y + s.h / 2) / 100) * layout.height * scale;
      return { l: cx - w / 2, r: cx + w / 2, t: cy - h / 2, b: cy + h / 2 };
    });
    for (let i = 0; i < boxes.length; i++)
      for (let j = i + 1; j < boxes.length; j++) {
        const a = boxes[i];
        const b = boxes[j];
        const overlapX = Math.min(a.r, b.r) - Math.max(a.l, b.l);
        const overlapY = Math.min(a.b, b.b) - Math.max(a.t, b.t);
        expect(overlapX > 0.5 && overlapY > 0.5).toBe(false);
      }
  });
});

describe("viewerPlot: the signed-in student's highlight", () => {
  const plots = [plot(3), plot(12), plot(41)];

  it("is the viewer's own plot when it is on this island", () => {
    expect(viewerPlot(plots, { slot: 12, boardHref: "/whiteboard/b?focus=f" })?.slot).toBe(12);
  });

  it("is nobody's for a signed-out visitor, or a slot not on the island", () => {
    expect(viewerPlot(plots, null)).toBeNull();
    expect(viewerPlot(plots, undefined)).toBeNull();
    expect(viewerPlot(plots, { slot: 99, boardHref: null })).toBeNull();
  });
});

describe("liveVersion", () => {
  it("changes with anything the live art draws, and only then", () => {
    const base = [plot(3, { counted: 2, boxes: 3 })];
    const v = liveVersion(base, fullHealth());
    expect(liveVersion([plot(3, { counted: 2, boxes: 3 })], fullHealth())).toBe(v);
    expect(liveVersion([plot(3, { counted: 3, boxes: 7 })], fullHealth())).not.toBe(v);
    expect(liveVersion([plot(3, { counted: 2, boxes: 3, projectName: "Other" })], fullHealth())).not.toBe(v);
    expect(liveVersion([plot(3, { counted: 2, boxes: 3, lit: true })], fullHealth())).not.toBe(v);
  });
});
