import { readFileSync } from "node:fs";
import { join } from "node:path";

import {
  BUILD_PIECES,
  BUILD_SPOTS,
  CLOSEUP_SPOT_FEET,
  CLOSEUP_SPOT_W,
  CLOSEUP_SPOT_X,
  MAP_SPOT_FEET,
  buildStateFrom,
  closeupSpotX,
  maxLevel,
  piecesFrom,
  piecesLeft,
  placement,
  type BuildState,
  type PlotPiece,
} from "../builds";
import { CLOSEUP_SIZE } from "../tree-closeup";

const MIGRATION = readFileSync(join(process.cwd(), "supabase/migrations/20261130110000_shift_quest_plot_builds.sql"), "utf8");

const state = (over: Partial<BuildState> = {}): BuildState => ({
  open: true,
  project: true,
  earned: 3,
  placed: 0,
  pieces: [],
  undo: null,
  island: [],
  ...over,
});

const piece = (key: PlotPiece["piece"], level: number, spot: number): PlotPiece => ({ piece: key, level, spot });

describe("the catalog", () => {
  it("mirrors the database's catalog and highest levels exactly", () => {
    const body = /shift_quest__build_max_level[\s\S]*?CASE p_piece([\s\S]*?)END/.exec(MIGRATION)?.[1] ?? "";
    const sql = [...body.matchAll(/WHEN '([a-z]+)' THEN (\d)/g)].map(([, key, max]) => [key, Number(max)]);
    expect(sql).toEqual(BUILD_PIECES.map((p) => [p.key, p.max]));
  });

  it("mirrors the database's six spots", () => {
    expect(/shift_quest__build_spots\(\)[\s\S]*?SELECT (\d+)::smallint/.exec(MIGRATION)?.[1]).toBe(String(BUILD_SPOTS));
  });

  it("knows each piece's highest level and nothing else", () => {
    expect(maxLevel("flowers")).toBe(3);
    expect(maxLevel("well")).toBe(1);
    expect(maxLevel("castle")).toBe(0);
  });
});

describe("unlock math", () => {
  it("is earned minus placed, never below zero", () => {
    expect(piecesLeft({ earned: 0, placed: 0 })).toBe(0);
    expect(piecesLeft({ earned: 4, placed: 1 })).toBe(3);
    expect(piecesLeft({ earned: 2, placed: 2 })).toBe(0);
    // A teammate's piece never counts against you, and a stale read never goes negative.
    expect(piecesLeft({ earned: 1, placed: 3 })).toBe(0);
  });
});

describe("placement (the database's rule, for the sheet)", () => {
  it("puts a new piece in the lowest free spot", () => {
    expect(placement(state(), "flowers")).toEqual({ ok: true, spot: 1, level: 1, upgrade: false });
    expect(placement(state({ pieces: [piece("hut", 1, 1), piece("bench", 1, 3)] }), "flowers")).toEqual({
      ok: true,
      spot: 2,
      level: 1,
      upgrade: false,
    });
  });

  it("raises a piece the plot already has, in its own spot", () => {
    expect(placement(state({ pieces: [piece("hut", 1, 1), piece("flowers", 2, 4)] }), "flowers")).toEqual({
      ok: true,
      spot: 4,
      level: 3,
      upgrade: true,
    });
  });

  it("stops at the piece's highest level", () => {
    expect(placement(state({ pieces: [piece("flowers", 3, 1)] }), "flowers")).toEqual({ ok: false, reason: "piece_maxed" });
    expect(placement(state({ pieces: [piece("well", 1, 2)] }), "well")).toEqual({ ok: false, reason: "piece_maxed" });
  });

  it("refuses a seventh new piece but still takes upgrades on a full plot", () => {
    const full = state({
      pieces: [piece("well", 1, 1), piece("flowers", 1, 2), piece("garden", 1, 3), piece("hut", 1, 4), piece("workbench", 1, 5), piece("bench", 1, 6)],
    });
    expect(placement(full, "lamp")).toEqual({ ok: false, reason: "plot_full" });
    expect(placement(full, "hut")).toEqual({ ok: true, spot: 4, level: 2, upgrade: true });
  });

  it("needs a piece waiting and an open season first", () => {
    expect(placement(state({ earned: 2, placed: 2 }), "flowers")).toEqual({ ok: false, reason: "no_pieces" });
    expect(placement(state({ open: false }), "flowers")).toEqual({ ok: false, reason: "closed" });
  });
});

describe("reading the database's answer", () => {
  it("keeps catalog pieces in spots 1 to 6, one per spot, levels clamped, sorted by spot", () => {
    expect(
      piecesFrom([
        { piece: "hut", level: 9, spot: 3 },
        { piece: "flowers", level: 1, spot: 1 },
        { piece: "castle", level: 1, spot: 2 },
        { piece: "bench", level: 1, spot: 3 },
        { piece: "lamp", level: 1, spot: 7 },
        { piece: "well", level: "x", spot: 4 },
        null,
      ]),
    ).toEqual([piece("flowers", 1, 1), piece("hut", 3, 3)]);
    expect(piecesFrom("nope")).toEqual([]);
  });

  it("checks the state's shape and drops what it did not ask for", () => {
    const parsed = buildStateFrom({
      open: true,
      project: true,
      spots: 6,
      earned: 4,
      placed: 2,
      pieces: [{ piece: "flowers", level: 2, spot: 1 }],
      undo: { piece: "flowers", level: 2 },
      island: [
        { slot: 9, pieces: [{ piece: "hut", level: 1, spot: 1 }] },
        { slot: 2, pieces: [] },
        { slot: 9, pieces: [{ piece: "bench", level: 1, spot: 1 }] },
        { slot: 3, pieces: [{ piece: "garden", level: 1, spot: 2 }], member_id: "m1" },
      ],
      member_id: "m1",
    });
    expect(parsed).toEqual({
      open: true,
      project: true,
      earned: 4,
      placed: 2,
      pieces: [piece("flowers", 2, 1)],
      undo: { piece: "flowers", level: 2 },
      island: [
        { slot: 3, pieces: [piece("garden", 1, 2)] },
        { slot: 9, pieces: [piece("hut", 1, 1)] },
      ],
    });
    expect(JSON.stringify(parsed)).not.toContain("m1");
  });

  it("gives a player without a project nothing to place, but the island's pieces", () => {
    const parsed = buildStateFrom({
      open: true,
      project: false,
      earned: 2,
      placed: 0,
      pieces: [{ piece: "flowers", level: 1, spot: 1 }],
      undo: { piece: "flowers", level: 1 },
      island: [{ slot: 5, pieces: [{ piece: "well", level: 1, spot: 1 }] }],
    });
    expect(parsed).toMatchObject({ open: false, project: false, pieces: [], undo: null });
    expect(parsed?.island).toEqual([{ slot: 5, pieces: [piece("well", 1, 1)] }]);
  });

  it("is null for anything that is not the documented shape", () => {
    expect(buildStateFrom(null)).toBeNull();
    expect(buildStateFrom([])).toBeNull();
    expect(buildStateFrom({ open: "yes", project: true })).toBeNull();
  });
});

describe("the slot layout", () => {
  it("has one close-up box per spot, inside the picture and clear of the trunk, the back row's boxes apart", () => {
    expect(CLOSEUP_SPOT_X).toHaveLength(BUILD_SPOTS);
    expect(CLOSEUP_SPOT_FEET).toHaveLength(BUILD_SPOTS);
    const boxes = CLOSEUP_SPOT_X.map((x, i) => ({ a: x, b: x + CLOSEUP_SPOT_W - 1, feet: CLOSEUP_SPOT_FEET[i] }));
    for (const { a, b, feet } of boxes) {
      expect(a).toBeGreaterThanOrEqual(0);
      expect(b).toBeLessThan(CLOSEUP_SIZE.w);
      // The trunk of the tallest tree stands at columns 44 to 52.
      expect(b < 44 || a > 52).toBe(true);
      // On the grass strip (its four rows from the ground row down).
      expect(feet).toBeGreaterThanOrEqual(CLOSEUP_SIZE.ground);
      expect(feet).toBeLessThanOrEqual(CLOSEUP_SIZE.ground + 3);
    }
    const back = boxes.filter((x) => x.feet === CLOSEUP_SIZE.ground).sort((p, q) => p.a - q.a);
    expect(back).toHaveLength(4);
    for (let i = 1; i < back.length; i++) expect(back[i].a).toBeGreaterThan(back[i - 1].b);
    // The middle spots stand in front, lower, each between its side's far and near spots.
    expect(CLOSEUP_SPOT_FEET[2]).toBeGreaterThan(CLOSEUP_SIZE.ground);
    expect(CLOSEUP_SPOT_FEET[3]).toBeGreaterThan(CLOSEUP_SIZE.ground);
  });

  it("fills far spots first, alternating sides, so a young plot keeps its tree in view", () => {
    const centre = CLOSEUP_SIZE.w / 2;
    const distance = CLOSEUP_SPOT_X.map((x) => Math.abs(x + CLOSEUP_SPOT_W / 2 - centre));
    expect(distance[0]).toBeGreaterThan(distance[2]);
    expect(distance[2]).toBeGreaterThan(distance[4]);
    expect(distance[1]).toBeGreaterThan(distance[3]);
    expect(distance[3]).toBeGreaterThan(distance[5]);
    CLOSEUP_SPOT_X.forEach((x, i) => expect(x + CLOSEUP_SPOT_W / 2 < centre).toBe(i % 2 === 0));
  });

  it("centres a narrow piece in its box", () => {
    expect(closeupSpotX(1, 16)).toBe(CLOSEUP_SPOT_X[0]);
    expect(closeupSpotX(2, 14)).toBe(CLOSEUP_SPOT_X[1] + 1);
  });

  it("has a distinct map spot for every spot", () => {
    expect(MAP_SPOT_FEET).toHaveLength(BUILD_SPOTS);
    expect(new Set(MAP_SPOT_FEET.map((s) => `${s.dx},${s.dy}`)).size).toBe(BUILD_SPOTS);
  });
});
