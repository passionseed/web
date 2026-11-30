/**
 * SHIFT Island builds: what a team can build around its tree, one piece at a
 * time (migration 20261130110000_shift_quest_plot_builds). The database holds
 * every rule; this module only mirrors the catalog and the spot order so the
 * build sheet can say what a tap will do, checks the shapes the database
 * answers, and lays the pieces out on the close-up and on the island map.
 * Pure and client-safe: no DOM, Node or database imports.
 *
 * One piece is earned per Bangkok day of the season with a daily line. A new
 * piece takes the lowest free spot; placing a piece the plot already has
 * raises its level in its own spot. Nothing is ever lost.
 */

/** The catalog, in the order the sheet lists it. `max` mirrors shift_quest__build_max_level. */
export const BUILD_PIECES = [
  { key: "flowers", max: 3 },
  { key: "garden", max: 3 },
  { key: "hut", max: 3 },
  { key: "workbench", max: 2 },
  { key: "bench", max: 2 },
  { key: "lamp", max: 2 },
  { key: "well", max: 1 },
] as const;

export type BuildPieceKey = (typeof BUILD_PIECES)[number]["key"];

/** Spots around a tree (shift_quest__build_spots). */
export const BUILD_SPOTS = 6;

const MAX_LEVEL: ReadonlyMap<string, number> = new Map(BUILD_PIECES.map((p) => [p.key, p.max]));

export function isBuildPiece(value: unknown): value is BuildPieceKey {
  return typeof value === "string" && MAX_LEVEL.has(value);
}

/** A piece's highest level, or 0 for anything not in the catalog. */
export function maxLevel(piece: string): number {
  return MAX_LEVEL.get(piece) ?? 0;
}

/** One piece on a plot: what it is, how far it has grown (1..max) and where it stands (1..BUILD_SPOTS). */
export interface PlotPiece {
  piece: BuildPieceKey;
  level: number;
  spot: number;
}

/** The pieces of another plot the caller may see (their own, or a fully consented one). */
export interface IslandBuilds {
  slot: number;
  pieces: PlotPiece[];
}

/** shift_quest_builds, checked. */
export interface BuildState {
  /** A season covers today and the caller has a project: the sheet can place. */
  open: boolean;
  /** The caller has a plot. A hackathon player without one gets false and never sees the sheet. */
  project: boolean;
  /** Pieces earned this season (one per day with a daily line). */
  earned: number;
  /** Pieces placed this season. */
  placed: number;
  /** The caller's own plot, by spot. */
  pieces: PlotPiece[];
  /** What undo would take back (the caller's own last placement today), or null. */
  undo: { piece: BuildPieceKey; level: number } | null;
  /** Shown plots with pieces, by slot (the caller's own included). */
  island: IslandBuilds[];
}

function isObject(value: unknown): value is Record<string, unknown> {
  return value != null && typeof value === "object" && !Array.isArray(value);
}

function count(value: unknown): number {
  const n = Number(value);
  return Number.isSafeInteger(n) && n >= 0 ? n : 0;
}

/**
 * A plot's pieces as drawn: catalog pieces only, levels clamped to 1..max,
 * spots 1..BUILD_SPOTS, one piece per spot (the first wins), sorted by spot.
 * Anything malformed is dropped, never thrown.
 */
export function piecesFrom(raw: unknown): PlotPiece[] {
  if (!Array.isArray(raw)) return [];
  const bySpot = new Map<number, PlotPiece>();
  for (const item of raw) {
    if (!isObject(item) || !isBuildPiece(item.piece)) continue;
    const spot = Number(item.spot);
    const level = Number(item.level);
    if (!Number.isInteger(spot) || spot < 1 || spot > BUILD_SPOTS || bySpot.has(spot)) continue;
    if (!Number.isFinite(level)) continue;
    bySpot.set(spot, { piece: item.piece, level: Math.min(Math.max(Math.round(level), 1), maxLevel(item.piece)), spot });
  }
  return [...bySpot.values()].sort((a, b) => a.spot - b.spot);
}

/** shift_quest_builds' answer, checked: null when it is not the documented shape. */
export function buildStateFrom(raw: unknown): BuildState | null {
  if (!isObject(raw) || typeof raw.open !== "boolean" || typeof raw.project !== "boolean") return null;
  const undo = isObject(raw.undo) && isBuildPiece(raw.undo.piece) ? { piece: raw.undo.piece, level: Math.max(1, count(raw.undo.level)) } : null;
  const island: IslandBuilds[] = [];
  const seen = new Set<number>();
  if (Array.isArray(raw.island)) {
    for (const item of raw.island) {
      if (!isObject(item)) continue;
      const slot = Number(item.slot);
      if (!Number.isInteger(slot) || slot < 1 || seen.has(slot)) continue;
      const pieces = piecesFrom(item.pieces);
      if (!pieces.length) continue;
      seen.add(slot);
      island.push({ slot, pieces });
    }
  }
  return {
    open: raw.open && raw.project,
    project: raw.project,
    earned: count(raw.earned),
    placed: count(raw.placed),
    pieces: raw.project ? piecesFrom(raw.pieces) : [],
    undo: raw.project ? undo : null,
    island: island.sort((a, b) => a.slot - b.slot),
  };
}

/** Pieces waiting to be placed. Never below 0. */
export function piecesLeft(state: Pick<BuildState, "earned" | "placed">): number {
  return Math.max(0, state.earned - state.placed);
}

/** What a tap on a catalog piece would do, as the database decides it. */
export type Placement =
  | { ok: true; spot: number; level: number; upgrade: boolean }
  | { ok: false; reason: "closed" | "no_pieces" | "piece_maxed" | "plot_full" };

/**
 * The database's placement rule (shift_quest_build_place), for the sheet:
 * closed or nothing left first, then the piece's own spot and next level, or
 * the lowest free spot for a new piece.
 */
export function placement(state: Pick<BuildState, "open" | "earned" | "placed" | "pieces">, piece: BuildPieceKey): Placement {
  if (!state.open) return { ok: false, reason: "closed" };
  if (piecesLeft(state) < 1) return { ok: false, reason: "no_pieces" };
  const own = state.pieces.find((p) => p.piece === piece);
  if (own) {
    return own.level >= maxLevel(piece) ? { ok: false, reason: "piece_maxed" } : { ok: true, spot: own.spot, level: own.level + 1, upgrade: true };
  }
  const taken = new Set(state.pieces.map((p) => p.spot));
  for (let spot = 1; spot <= BUILD_SPOTS; spot++) if (!taken.has(spot)) return { ok: true, spot, level: 1, upgrade: false };
  return { ok: false, reason: "plot_full" };
}

/** A stable string for a piece list: React effect keys and scene comparisons. */
export function piecesKey(pieces: readonly PlotPiece[]): string {
  return pieces.map((p) => `${p.spot}${p.piece}${p.level}`).join(",");
}

// ------------------------------------------------------------------ layout

/**
 * Close-up spots: the left column of each spot's 16-pixel box on the 96-wide
 * close-up, in spot order (1 left far, 2 right far, 3 left middle, 4 right
 * middle, 5 left near, 6 right near). Every piece stands where the trunk
 * does, on the grass's top edge; six boxes of 16 do not fit one row beside
 * the trunk (columns 44 to 52), so the middle ones overlap their neighbours'
 * sides and are drawn in front of them. Far spots fill first, so a young plot
 * never hides its tree.
 */
export const CLOSEUP_SPOT_X: readonly number[] = [0, 80, 14, 66, 28, 53];
/** The row each spot's piece stands on (its bottom row): the trunk's base row, just above the grass's top edge. */
export const CLOSEUP_SPOT_FEET: readonly number[] = [95, 95, 95, 95, 95, 95];
/** Each close-up spot's width: a piece narrower than this stands centred in it. */
export const CLOSEUP_SPOT_W = 16;

/**
 * Island map spots, in native pixels from the tree sprite's top-left corner:
 * where a piece's bottom-centre stands. The tree sprite is 32 x 40 with its
 * soil mound on rows 30 to 38; the plot's signpost hangs below the sprite at
 * columns 10 to 22. Spots 3 and 4 stand on the mound beside the trunk, 1 and 2
 * in front of it either side of the signpost, 5 and 6 just outside the mound
 * (under the key flag on the left and the visitor on the right). A piece is at
 * most 11 pixels wide, so none reaches a neighbouring plot's spots.
 */
export const MAP_SPOT_FEET: readonly { dx: number; dy: number }[] = [
  { dx: 4, dy: 47 },
  { dx: 28, dy: 47 },
  { dx: 8, dy: 39 },
  { dx: 24, dy: 39 },
  { dx: -6, dy: 45 },
  { dx: 38, dy: 45 },
];

/** Where each spot's piece stands on the close-up: its box's left column (bottom row is the ground's). */
export function closeupSpotX(spot: number, width: number): number {
  const left = CLOSEUP_SPOT_X[spot - 1] ?? 0;
  return left + Math.floor((CLOSEUP_SPOT_W - Math.min(width, CLOSEUP_SPOT_W)) / 2);
}
