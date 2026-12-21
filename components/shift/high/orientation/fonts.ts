import localFont from "next/font/local";

/**
 * The orientation deck's type: LINE Seed Sans TH (SIL OFL 1.1, see fonts/OFL.txt), the Thai face of
 * the ASEAN Digital Awards deck. Regular for lines, Bold for headlines, ExtraBold for the title.
 */
export const deckLineSeed = localFont({
  src: [
    { path: "./fonts/LINESeedSansTH_Rg.woff2", weight: "400", style: "normal" },
    { path: "./fonts/LINESeedSansTH_Bd.woff2", weight: "700", style: "normal" },
    { path: "./fonts/LINESeedSansTH_XBd.woff2", weight: "800", style: "normal" },
  ],
  variable: "--font-deck-line-seed",
  display: "swap",
});
