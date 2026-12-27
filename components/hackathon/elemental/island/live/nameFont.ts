import { Bai_Jamjuree } from "next/font/google";

/**
 * Bai Jamjuree Bold for the team names the live island draws on its plots:
 * the font the PNG route and the bot draw them in (lib/elemental/island
 * names.ts, from lib/shift-round/certificate/fonts), so the canvas's labels
 * fit and read like the picture's. Loaded only with the canvas's chunk.
 */
export const islandNames = Bai_Jamjuree({ weight: "700", subsets: ["thai", "latin"], display: "swap", preload: false });

/** The face's own family name (next/font's hashed one, unquoted), for a canvas font string. */
export function islandNamesFamily(): string {
  const first = islandNames.style.fontFamily.split(",")[0] ?? "";
  return first.trim().replace(/^['"]|['"]$/g, "");
}
