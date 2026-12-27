import { Anuphan, Trirong } from "next/font/google";

/**
 * /shift/high wears the SHIFT High slides' type: Trirong for the English
 * serif lines (200 the price, 300 italic the small line, 500 the name) and
 * Anuphan for every Thai line. Anuphan has no italic, so Thai is never italic.
 *
 * preload is off for both: SiteChrome imports this module, so every site page
 * preloaded all 12 files whether it used them or not, ahead of its hero image.
 * The faces a page uses still load as soon as its CSS asks for them.
 */
export const highTrirong = Trirong({
  weight: ["200", "300", "500"],
  style: ["normal", "italic"],
  subsets: ["latin"],
  variable: "--font-high-trirong",
  preload: false,
});

export const highAnuphan = Anuphan({
  weight: ["400", "500", "600"],
  subsets: ["thai", "latin"],
  variable: "--font-high-anuphan",
  preload: false,
});
