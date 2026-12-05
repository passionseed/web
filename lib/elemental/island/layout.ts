/**
 * The Elemental island's two tile layouts, drawn from the Elemental country
 * (country.ts: a made-up country whose elements live on matching ground all
 * over it), with SHIFT's tile art imported read-only from
 * bot/src/quests/island/scene.ts:
 *
 * - landscape: 100 x 72 tiles (1600 x 1152 px at scale 1), for Discord:
 *   SHIFT's width, with 16 more rows so 200 plots leave room for real
 *   geography and readable names.
 * - portrait: the same tiles with (col, row) transposed, 72 x 100 tiles
 *   (1152 x 1600 px at scale 1); its land box (at most 1080 x 1456) fills
 *   the 1080 x 1920 card at scale 1. Sprites stay upright: a shore tile's sprite is turned to
 *   face the same water (north <-> west, south <-> east), and each tree's
 *   4 x 4 footprint (the tiles SHIFT checks for land) lands on the transposed
 *   footprint, so every tree stays on land.
 *
 * Pure data, no drawing: E10's compositor rasterizes it. Cached per
 * orientation; callers must not change what they get.
 */
import { RenderError, TILE, TILE_BY_CODE, TILE_CODES, openWaterTile, type Spot, type TileKey } from "../../../bot/src/quests/island/scene";

import { COUNTRY_PCX, COUNTRY_PCY, COUNTRY_PLAZA, TERRAIN, country, isWet } from "./country";
import { ELEMENTAL_SLOTS, SECTOR_ORDER, type SectorElement } from "./sectors";

export type Orientation = "landscape" | "portrait";
export const ORIENTATIONS: readonly Orientation[] = ["landscape", "portrait"];

/** A rectangle in tiles. */
export interface TileBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** A rectangle in native pixels (scale 1). */
export interface PixelBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface ElementalLayout {
  orientation: Orientation;
  /** Tile size in native pixels (16). */
  tile: number;
  cols: number;
  rows: number;
  /** cols * tile and rows * tile: the image at scale 1. */
  width: number;
  height: number;
  /** land[row][col]. */
  land: readonly (readonly boolean[])[];
  /**
   * cols * rows SHIFT tile codes (TILE_CODES values), row-major; sprites named
   * by tileAt. Sea, lakes and rivers are SHIFT water with SHIFT shores, and all
   * other land is SHIFT grass or sand, so SHIFT's live drawing code (the GIFs)
   * reads it as is; the Elemental terrain goes over it (terrain, groundAt).
   */
  tiles: string;
  /** cols * rows Elemental terrain codes (TERRAIN_CODES), row-major: "." keeps the SHIFT tile. */
  terrain: string;
  /** The element each tile's ground belongs to (index into SECTOR_ORDER), row-major: healing's tint. */
  regions: Uint8Array;
  /** The plaza in tiles; its centre tile corner is (pcx, pcy). */
  plaza: TileBox;
  pcx: number;
  pcy: number;
  /** The smallest box holding every land tile, in tiles and in pixels: crop to it for a tight picture. */
  landBox: TileBox;
  landBoxPx: PixelBox;
}

function landBoxOf(land: readonly (readonly boolean[])[]): TileBox {
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  land.forEach((row, y) =>
    row.forEach((isLand, x) => {
      if (!isLand) return;
      minX = Math.min(minX, x);
      maxX = Math.max(maxX, x);
      minY = Math.min(minY, y);
      maxY = Math.max(maxY, y);
    })
  );
  return { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 };
}

function finish(base: Omit<ElementalLayout, "landBox" | "landBoxPx" | "width" | "height">): ElementalLayout {
  const landBox = landBoxOf(base.land);
  const t = base.tile;
  return {
    ...base,
    width: base.cols * t,
    height: base.rows * t,
    landBox,
    landBoxPx: { x: landBox.x * t, y: landBox.y * t, w: landBox.w * t, h: landBox.h * t },
  };
}

/** Elemental terrain codes: one character per country terrain drawn over the SHIFT tile. */
export const TERRAIN_CODES = {
  highland: "h",
  marsh: "m",
  forest: "f",
  farm: "r",
  alpine: "a",
  mountain: "M",
  ash: "k",
  lava: "l",
  volcano: "V",
} as const;
export type TerrainName = keyof typeof TERRAIN_CODES;
const TERRAIN_BY_CODE: Readonly<Record<string, TerrainName>> = Object.fromEntries(
  (Object.entries(TERRAIN_CODES) as [TerrainName, string][]).map(([name, code]) => [code, name])
);
const TERRAIN_NAME_BY_KIND: Readonly<Record<number, TerrainName>> = Object.fromEntries(
  (Object.keys(TERRAIN_CODES) as TerrainName[]).map((name) => [TERRAIN[name], name])
);

/** SHIFT's grass noise (scene.ts), so the plain grass under the terrain varies the same way. */
function noise(x: number, y: number): number {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ 0x5f1f7;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

function buildLandscape(): ElementalLayout {
  const c = country();
  const { cols, rows } = c;
  const kindAt = (x: number, y: number) => (x < 0 || y < 0 || x >= cols || y >= rows ? TERRAIN.sea : c.kind[y * cols + x]);
  const wet = (x: number, y: number) => isWet(kindAt(x, y));
  const sea = (x: number, y: number) => kindAt(x, y) === TERRAIN.sea;
  const p = COUNTRY_PLAZA;
  let tiles = "";
  let terrain = "";
  const land: boolean[][] = [];
  for (let y = 0; y < rows; y++) {
    land.push([]);
    for (let x = 0; x < cols; x++) {
      land[y].push(!wet(x, y));
      const kind = kindAt(x, y);
      let tile: TileKey;
      let over = ".";
      // Beaches and sandy shores only on the sea coast (and so at river mouths); inland, lakes and rivers
      // meet the region's own ground with no sand bank.
      // On an islet only the rim is beach, so its wooded middle shows.
      const coast =
        c.islet[y * cols + x] === 1
          ? [-1, 1].some((d) => sea(x + d, y) || sea(x, y + d) || sea(x + d, y + d) || sea(x + d, y - d))
          : [-2, 2].some((d) => sea(x + d, y) || sea(x, y + d)) || [-1, 1].some((d) => sea(x + d, y + d) || sea(x + d, y - d));
      const shore = (dx: number, dy: number) => wet(x + dx, y + dy) && (coast || sea(x + dx, y + dy));
      if (x >= p.x && x < p.x + p.w && y >= p.y && y < p.y + p.h) tile = "plaza";
      else if (wet(x, y)) tile = openWaterTile({ cols, rows }, x, y);
      else if (shore(0, -1)) tile = "shore_n";
      else if (shore(0, 1)) tile = "shore_s";
      else if (shore(-1, 0)) tile = "shore_w";
      else if (shore(1, 0)) tile = "shore_e";
      else {
        const n = noise(x - COUNTRY_PCX + 1000, y - COUNTRY_PCY + 1000);
        tile = coast ? (n < 0.3 ? "sand_b" : "sand") : n < 0.08 ? "grass_c" : n < 0.35 ? "grass_b" : "grass_a";
        if (!coast || kind === TERRAIN.mountain || kind === TERRAIN.lava || kind === TERRAIN.volcano) over = TERRAIN_CODES[TERRAIN_NAME_BY_KIND[kind]] ?? ".";
        // Fire's beaches are black sand.
        else if (c.region[y * cols + x] === SECTOR_ORDER.indexOf("fire")) over = TERRAIN_CODES.ash;
      }
      tiles += TILE_CODES[tile];
      terrain += over;
    }
  }
  return finish({
    orientation: "landscape",
    tile: TILE,
    cols,
    rows,
    land,
    tiles,
    terrain,
    regions: Uint8Array.from(c.region),
    plaza: { ...p },
    pcx: COUNTRY_PCX,
    pcy: COUNTRY_PCY,
  });
}

/** Shore sprites after a transpose: the water that was north of a tile is now west of it. */
const TRANSPOSED_TILE: Readonly<Partial<Record<TileKey, TileKey>>> = {
  shore_n: "shore_w",
  shore_w: "shore_n",
  shore_s: "shore_e",
  shore_e: "shore_s",
};

function buildPortrait(landscape: ElementalLayout): ElementalLayout {
  const { cols, rows } = landscape;
  const land = Array.from({ length: cols }, (_, y) => Array.from({ length: rows }, (_, x) => landscape.land[x][y]));
  let tiles = "";
  let terrain = "";
  const regions = new Uint8Array(cols * rows);
  for (let y = 0; y < cols; y++) {
    for (let x = 0; x < rows; x++) {
      const name = TILE_BY_CODE[landscape.tiles[x * cols + y]];
      tiles += TILE_CODES[TRANSPOSED_TILE[name] ?? name];
      terrain += landscape.terrain[x * cols + y];
      regions[y * rows + x] = landscape.regions[x * cols + y];
    }
  }
  const p = landscape.plaza;
  return finish({
    orientation: "portrait",
    tile: landscape.tile,
    cols: rows,
    rows: cols,
    land,
    tiles,
    terrain,
    regions,
    plaza: { x: p.y, y: p.x, w: p.h, h: p.w },
    pcx: landscape.pcy,
    pcy: landscape.pcx,
  });
}

const cache = new Map<Orientation, ElementalLayout>();

/** The fixed 200-slot country in this orientation. */
export function elementalLayout(orientation: Orientation): ElementalLayout {
  let layout = cache.get(orientation);
  if (!layout) {
    const landscape = cache.get("landscape") ?? buildLandscape();
    cache.set("landscape", landscape);
    layout = orientation === "portrait" ? buildPortrait(landscape) : landscape;
    cache.set(orientation, layout);
  }
  return layout;
}

/** The SHIFT sprite name of the tile at (x, y) in this layout (what the GIFs' live code draws). */
export function tileAt(layout: ElementalLayout, x: number, y: number): TileKey {
  return TILE_BY_CODE[layout.tiles[y * layout.cols + x]];
}

/** The Elemental terrain at (x, y), or null where the SHIFT tile shows (sea, lakes, rivers, shores, beaches, the plaza). */
export function terrainAt(layout: ElementalLayout, x: number, y: number): TerrainName | null {
  return TERRAIN_BY_CODE[layout.terrain[y * layout.cols + x]] ?? null;
}

/** The ground sprite drawn at (x, y): the Elemental terrain tile (one of two variants), else the SHIFT tile. */
export function groundAt(layout: ElementalLayout, x: number, y: number): string {
  const t = terrainAt(layout, x, y);
  if (!t) return tileAt(layout, x, y);
  // Under the volcano and the peaks the ground is their region's: the big sprites draw the landform.
  const name = t === "volcano" ? "ash" : t === "mountain" ? "alpine" : t;
  // Symmetric in x and y, so the portrait transpose keeps each tile's variant.
  const v = (Math.imul(x * y + x + y + 7, 2654435761) >>> 16) & 1;
  return `terrain_${name}_${v}`;
}

function checkSlot(slot: number): void {
  if (!Number.isInteger(slot) || slot < 1 || slot > ELEMENTAL_SLOTS) throw new RenderError("bad_plot", `slot ${String(slot)}`);
}

/**
 * A slot's spot in tiles from the plaza centre, in this orientation: the
 * tree's left column and base row, as SHIFT's Spot. Landscape is the
 * country's spot (on its element's ground); portrait puts the tree's
 * 4 x 4 footprint on the transposed one.
 */
export function spotFor(slot: number, orientation: Orientation): Spot {
  checkSlot(slot);
  const s = country().spots[slot - 1];
  return orientation === "portrait" ? { x: s.y - 1, y: s.x + 1 } : { x: s.x, y: s.y };
}

/**
 * Where a slot's tree stands, in native pixels at scale 1: cx is the tree's
 * centre column, baseY the bottom of its sprite (the soil line, where the
 * number tag's top edge goes). A sprite of width w and height h is drawn at
 * (cx - floor(w / 2), baseY - h), exactly as SHIFT places its trees.
 */
export function treeBase(layout: ElementalLayout, slot: number): { cx: number; baseY: number } {
  const spot = spotFor(slot, layout.orientation);
  return { cx: (layout.pcx + spot.x + 1) * layout.tile, baseY: (layout.pcy + spot.y + 1) * layout.tile };
}

/** The plaza centre in native pixels (where SHIFT centres its well). */
export function plazaCentrePx(layout: ElementalLayout): { x: number; y: number } {
  return { x: layout.pcx * layout.tile, y: layout.pcy * layout.tile };
}

/** The element a tile's ground belongs to (healing's tint), in either orientation; a tile off the grid takes the nearest edge tile's. */
export function sectorOfTile(layout: ElementalLayout, x: number, y: number): SectorElement {
  const cx = Math.min(layout.cols - 1, Math.max(0, Math.floor(x)));
  const cy = Math.min(layout.rows - 1, Math.max(0, Math.floor(y)));
  return SECTOR_ORDER[layout.regions[cy * layout.cols + cx]] ?? SECTOR_ORDER[0];
}
