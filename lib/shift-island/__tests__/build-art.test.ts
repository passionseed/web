import { PALETTE } from "@/bot/assets/island/sprites";
import { buildScene, type IslandPlot } from "@/bot/src/quests/island/scene";

import { CLOSEUP_ART, MAP_ART, buildSprites, closeupArt, mapPieces, mapSprite, sceneBuilds, withPieces } from "../build-art";
import { BUILD_PIECES, CLOSEUP_SPOT_W, CLOSEUP_SPOT_X, type PlotPiece } from "../builds";
import { webSprites } from "../live/atmosphere";
import { CLOSEUP_SIZE, closeupGrid } from "../tree-closeup";
import { DEFAULT_STYLE } from "../tree-style";

const KEYS = new Set([...Object.keys(PALETTE), "."]);

function checkArt(name: string, rows: readonly string[], maxW: number, maxH: number) {
  expect(rows.length).toBeGreaterThan(0);
  expect(rows.length).toBeLessThanOrEqual(maxH);
  const w = rows[0].length;
  expect(w).toBeLessThanOrEqual(maxW);
  for (const row of rows) {
    expect(`${name}:${row.length}`).toBe(`${name}:${w}`);
    for (const ch of row) expect(KEYS.has(ch) ? ch : `${name} has ${ch}`).toBe(ch);
  }
}

describe("the art", () => {
  it("has a close-up sprite for every piece at every level, in the island palette, at most 12 x 14", () => {
    for (const { key, max } of BUILD_PIECES) {
      for (let level = 1; level <= max; level++) checkArt(`${key}_${level}`, CLOSEUP_ART[`${key}_${level}`] ?? [], CLOSEUP_SPOT_W, 14);
    }
    const expected = BUILD_PIECES.flatMap(({ key, max }) => Array.from({ length: max }, (_, i) => `${key}_${i + 1}`)).sort();
    expect(Object.keys(CLOSEUP_ART).sort()).toEqual(expected);
  });

  it("clamps a level to the piece's own", () => {
    expect(closeupArt("well", 3)).toBe(CLOSEUP_ART.well_1);
    expect(closeupArt("flowers", 0)).toBe(CLOSEUP_ART.flowers_1);
  });

  it("has a small map sprite for every piece, in the island palette", () => {
    for (const { key } of BUILD_PIECES) checkArt(mapSprite(key), MAP_ART[mapSprite(key)] ?? [], 8, 10);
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

  it("draws each piece inside its spot's box, standing on the grass, and leaves the input alone", () => {
    const before = JSON.stringify(grid);
    const pieces: PlotPiece[] = [
      { piece: "hut", level: 3, spot: 1 },
      { piece: "lamp", level: 2, spot: 6 },
    ];
    const out = withPieces(grid, pieces);
    expect(JSON.stringify(grid)).toBe(before);
    const changed: [number, number][] = [];
    out.forEach((row, y) => row.forEach((c, x) => c !== grid[y][x] && changed.push([x, y])));
    expect(changed.length).toBeGreaterThan(40);
    const inBox = (x: number, spot: number) => x >= CLOSEUP_SPOT_X[spot - 1] && x < CLOSEUP_SPOT_X[spot - 1] + CLOSEUP_SPOT_W;
    for (const [x, y] of changed) {
      expect(inBox(x, 1) || inBox(x, 6)).toBe(true);
      expect(y).toBeLessThanOrEqual(CLOSEUP_SIZE.ground + 1);
    }
    // The hut is 14 rows tall: its roof starts 13 rows above its feet.
    expect(Math.min(...changed.filter(([x]) => inBox(x, 1)).map(([, y]) => y))).toBe(CLOSEUP_SIZE.ground + 1 - 13);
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

  it("reads pieces only from a scene that carries them", () => {
    expect(sceneBuilds(scene)).toEqual([]);
    const pieces = [{ slot: 1, pieces: [{ piece: "bench", level: 1, spot: 2 } as PlotPiece] }];
    expect(sceneBuilds({ ...scene, builds: pieces } as typeof scene)).toBe(pieces);
  });
});
