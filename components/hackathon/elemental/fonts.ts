import { Trirong } from "next/font/google";

/**
 * Trirong for every Elemental page (rules: ../poster/elemental/brand.ts).
 * preload is off: the site chrome pulls this module into every page's font
 * manifest, and 16 preloaded files (4 weights, 2 styles, Thai and Latin)
 * fought the hero image for bandwidth on phones. The browser still fetches
 * the faces a page actually uses, as soon as the CSS asks for them.
 */
export const trirong = Trirong({
  weight: ["200", "300", "400", "600"],
  style: ["normal", "italic"],
  subsets: ["thai", "latin"],
  variable: "--font-trirong",
  preload: false,
});
