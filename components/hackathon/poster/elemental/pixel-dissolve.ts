/**
 * Seeded pixel dissolve, shared by the posters' glyph letters and the pages'
 * scroll chapters and headings. Pure functions with no DOM, so they run on the
 * server, in the browser and in tests, and give the same pattern everywhere.
 */

/** Stable number from a string, so each chapter or letter keeps its own pattern. */
export function seedFromKey(key: string): number {
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) {
    h ^= key.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/**
 * One threshold in [0, 1) per block (mulberry32). A block shows the next
 * keyframe once the mix passes its threshold, so scrolling back reverses the
 * same pattern.
 */
export function blockThresholds(count: number, seed: number): Float32Array {
  const out = new Float32Array(count);
  let state = seed >>> 0;
  for (let i = 0; i < count; i++) {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    out[i] = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  return out;
}

/**
 * Splits count cells into a few stepped frames: each cell's bucket in
 * [0, buckets) is floor(threshold * buckets), from the same seeded thresholds,
 * so a glyph pixels in over `buckets` frames in a stable, scattered order.
 */
export function bucketCells(count: number, seedKey: string, buckets: number): number[] {
  const n = Math.max(1, Math.floor(buckets));
  return Array.from(blockThresholds(count, seedFromKey(seedKey)), (t) => Math.min(n - 1, Math.floor(t * n)));
}

/**
 * A one-time pixel pass over a heading: which cells show in each stepped
 * frame. Cells are ranked by their seeded threshold, and frame f shows the
 * ranks in a window that starts at f * step and is `cover` wide, so every
 * frame covers at most `cover` of the cells (never more, whatever the seed)
 * and the window slides through the pattern like the chapters' dissolve.
 * Returns the cell indices per frame.
 */
export function passFrames(
  count: number,
  seedKey: string,
  { frames = 4, cover = 0.3, step = 0.075 }: { frames?: number; cover?: number; step?: number } = {},
): number[][] {
  const thresholds = blockThresholds(count, seedFromKey(seedKey));
  const byRank = Array.from({ length: count }, (_, i) => i).sort((a, b) => thresholds[a] - thresholds[b]);
  const size = Math.floor(cover * count);
  return Array.from({ length: frames }, (_, f) => {
    const start = Math.round(f * step * count);
    return byRank.slice(start, start + size);
  });
}
