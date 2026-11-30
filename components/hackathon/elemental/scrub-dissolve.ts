/**
 * Block dissolve for the scroll chapters: instead of 36 frames, the page
 * loads a few keyframes and swaps the next one in block by block as you
 * scroll. Same glitch look, about a sixth of the download.
 */

/** Size of one dissolve block on the 600x750 canvas. */
export const DISSOLVE_BLOCK_PX = 15;

// The seeded dissolve lives with the poster glyphs now; re-exported so the chapter imports stay put.
export { blockThresholds, seedFromKey } from "@/components/hackathon/poster/elemental/pixel-dissolve";

/** Scroll progress (0 to 1) to the pair of keyframes on screen and how far the second has come in. */
export function keyframeBlend(
  progress: number,
  keyframeCount: number,
): { from: number; to: number; mix: number } {
  if (keyframeCount < 2) return { from: 0, to: 0, mix: 0 };
  const span = keyframeCount - 1;
  const position = Math.min(span, Math.max(0, progress * span));
  const from = Math.min(span - 1, Math.floor(position));
  return { from, to: from + 1, mix: position - from };
}
