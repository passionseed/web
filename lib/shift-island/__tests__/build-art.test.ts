import { PALETTE } from "@/bot/assets/island/sprites";
import { buildScene, type IslandPlot } from "@/bot/src/quests/island/scene";

import { CLOSEUP_ART, CLOSEUP_INK, MAP_ART, buildSprites, closeupArt, mapPieces, mapSprite, paintPieces, sceneBuilds, withPieces } from "../build-art";
import { BUILD_PIECES, CLOSEUP_SPOT_FEET, CLOSEUP_SPOT_W, CLOSEUP_SPOT_X, type PlotPiece } from "../builds";
import { webSprites } from "../live/atmosphere";
import { PixelContext, PixelImage } from "../live/pixelCanvas";
import { CLOSEUP_SIZE, closeupGrid } from "../tree-closeup";
import { DEFAULT_STYLE } from "../tree-style";

const KEYS = new Set([...Object.keys(PALETTE), "."]);
const INKS = new Set([...Object.keys(CLOSEUP_INK), "."]);

function checkArt(name: string, rows: readonly string[], maxW: number, maxH: number, keys: ReadonlySet<string> = KEYS) {
  expect(rows.length).toBeGreaterThan(0);
  expect(rows.length).toBeLessThanOrEqual(maxH);
  const w = rows[0].length;
  expect(w).toBeLessThanOrEqual(maxW);
  for (const row of rows) {
    expect(`${name}:${row.length}`).toBe(`${name}:${w}`);
    for (const ch of row) expect(keys.has(ch) ? ch : `${name} has ${ch}`).toBe(ch);
  }
}

describe("the art", () => {
  it("has a close-up sprite for every piece at every level, in the close-up's inks, at most 16 x 21", () => {
    for (const { key, max } of BUILD_PIECES) {
      for (let level = 1; level <= max; level++) checkArt(`${key}_${level}`, CLOSEUP_ART[`${key}_${level}`] ?? [], CLOSEUP_SPOT_W, 21, INKS);
    }
    const expected = BUILD_PIECES.flatMap(({ key, max }) => Array.from({ length: max }, (_, i) => `${key}_${i + 1}`)).sort();
    expect(Object.keys(CLOSEUP_ART).sort()).toEqual(expected);
  });

  it("paints like the tree: no dark outline ink, every ink a real colour", () => {
    // The map's outline colour (sprites.ts "o") never appears in a close-up piece.
    expect(Object.values(CLOSEUP_INK)).not.toContain(PALETTE.o);
    for (const hex of Object.values(CLOSEUP_INK)) expect(hex).toMatch(/^#[0-9A-F]{6}$/);
  });

  it("clamps a level to the piece's own", () => {
    expect(closeupArt("well", 3)).toBe(CLOSEUP_ART.well_1);
    expect(closeupArt("flowers", 0)).toBe(CLOSEUP_ART.flowers_1);
  });

  it("has a small map sprite for every piece, in the island palette", () => {
    for (const { key } of BUILD_PIECES) checkArt(mapSprite(key), MAP_ART[mapSprite(key)] ?? [], 11, 12);
    expect(Object.keys(buildSprites()).sort()).toEqual(BUILD_PIECES.map((p) => mapSprite(p.key)).sort());
  });

  it("joins the web's atlas without shadowing any sprite", () => {
    const web = webSprites();
    for (const name of Object.keys(buildSprites())) expect(web[name]).toEqual(buildSprites()[name]);
  });
});

describe("the close-up", () => {
  const grid = closeupGrid({ style: DEFAULT_STYLE, stage: 5, seeded: true, roots: { count: 3, recent: 0 } });

  it("is the same grid with no pieces", () => {
    expect(withPieces(grid, [])).toBe(grid);
  });

  it("stands each piece on the trunk's base row, in its own box, and leaves the input alone", () => {
    const before = JSON.stringify(grid);
    const pieces: PlotPiece[] = [
      { piece: "hut", level: 3, spot: 1 },
      { piece: "lamp", level: 2, spot: 6 },
    ];
    const out = withPieces(grid, pieces);
    expect(JSON.stringify(grid)).toBe(before);
    const ink = new Set(Object.values(CLOSEUP_INK));
    const inked: [number, number][] = [];
    out.forEach((row, y) => row.forEach((c, x) => c !== grid[y][x] && c && ink.has(c) && inked.push([x, y])));
    const inBox = (x: number, spot: number) => x >= CLOSEUP_SPOT_X[spot - 1] && x < CLOSEUP_SPOT_X[spot - 1] + CLOSEUP_SPOT_W;
    for (const [x, y] of inked) {
      expect(inBox(x, 1) || inBox(x, 6)).toBe(true);
      expect(y).toBeLessThanOrEqual(CLOSEUP_SPOT_FEET[0]);
    }
    // The level-3 hut is 21 rows tall, about two thirds of a grown trunk: its flag starts 20 rows above its base.
    expect(Math.min(...inked.filter(([x]) => inBox(x, 1)).map(([, y]) => y))).toBe(CLOSEUP_SPOT_FEET[0] - 20);
  });

  it("grounds each piece: a shadow in the grass under its base and blades of grass in front of it", () => {
    const out = withPieces(grid, [{ piece: "bench", level: 1, spot: 2 }]);
    const feet = CLOSEUP_SPOT_FEET[1];
    expect(feet + 1).toBe(CLOSEUP_SIZE.ground);
    const x0 = CLOSEUP_SPOT_X[1];
    const row = (y: number) => out[y].slice(x0, x0 + CLOSEUP_SPOT_W);
    // The trunk's own shade ring colour, under the whole base.
    expect(row(feet + 1).every((c) => c === "#6A8744")).toBe(true);
    // Grass blades over the base's bottom edge, not only the piece's own wood.
    expect(row(feet).filter((c) => c === "#B3C46B" || c === "#8FA957").length).toBeGreaterThan(2);
  });

  it("draws the middle spots over their neighbours, on the same ground line", () => {
    const both = withPieces(grid, [
      { piece: "garden", level: 1, spot: 3 },
      { piece: "flowers", level: 1, spot: 1 },
    ]);
    const garden = withPieces(grid, [{ piece: "garden", level: 1, spot: 3 }]);
    // Where the two boxes meet, the middle spot's garden wins, whatever order the pieces came in.
    const x = CLOSEUP_SPOT_X[2] + 1;
    for (const y of [CLOSEUP_SPOT_FEET[2] - 1, CLOSEUP_SPOT_FEET[2] - 2]) expect(both[y][x]).toBe(garden[y][x]);
  });
});

describe("the island map", () => {
  const plot = (slot: number, extra: Partial<IslandPlot> = {}): IslandPlot => ({
    slot,
    stage: 4,
    visitor: false,
    key: false,
    helper: false,
    lantern: false,
    name: null,
    mine: false,
    ...extra,
  });
  const scene = buildScene([plot(1), plot(2), plot(3)]);

  it("stands each piece by its own tree, back to front, and skips plots the scene does not draw", () => {
    const placed = mapPieces(scene.trees, [
      { slot: 2, pieces: [{ piece: "flowers", level: 1, spot: 1 }, { piece: "hut", level: 2, spot: 3 }] },
      { slot: 9, pieces: [{ piece: "well", level: 1, spot: 1 }] },
    ]);
    expect(placed.map((p) => p.sprite)).toEqual(["build_hut", "build_flowers"]);
    const tree = scene.trees.find((t) => t.slot === 2)!;
    for (const p of placed) {
      expect(Math.abs(p.x - tree.left)).toBeLessThan(48);
      expect(p.y).toBeGreaterThan(tree.top);
    }
  });

  it("paints a soft contact shadow under each piece, wider than its base, then the piece", () => {
    const placed = mapPieces(scene.trees, [{ slot: 1, pieces: [{ piece: "bench", level: 1, spot: 1 }] }]);
    const sprites = buildSprites();
    const atlas = new PixelImage(16, 16);
    const rects = new Map([["build_bench", { x: 0, y: 0, w: sprites.build_bench[0].length, h: sprites.build_bench.length }]]);
    const img = new PixelImage(scene.width, scene.height);
    paintPieces(new PixelContext(img), placed, atlas, rects);
    const p = placed[0];
    const alpha = (x: number, y: number) => img.data[(y * scene.width + x) * 4 + 3];
    expect(alpha(p.x - 1, p.feet)).toBeGreaterThan(0);
    expect(alpha(p.x + p.w, p.feet + 1)).toBeGreaterThan(0);
    expect(alpha(p.x + p.w + 3, p.feet)).toBe(0);
  });

  it("reads pieces only from a scene that carries them", () => {
    expect(sceneBuilds(scene)).toEqual([]);
    const pieces = [{ slot: 1, pieces: [{ piece: "bench", level: 1, spot: 2 } as PlotPiece] }];
    expect(sceneBuilds({ ...scene, builds: pieces } as typeof scene)).toBe(pieces);
  });
});
