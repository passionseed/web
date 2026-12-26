import { IBM_Plex_Sans_Thai } from "next/font/google";

/** The orientation deck's type: IBM Plex Sans Thai, loopless. Regular for lines, SemiBold for headlines. */
export const deckThai = IBM_Plex_Sans_Thai({
  weight: ["400", "500", "600"],
  subsets: ["thai", "latin"],
  variable: "--font-deck-thai",
  display: "swap",
});
