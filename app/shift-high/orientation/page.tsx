import type { Metadata } from "next";

import { OrientationDeck } from "@/components/shift/high/orientation/OrientationDeck";

/**
 * SHIFT High round 1 orientation deck (Mon 21 Dec 2026, 19:00 on Discord). Big presents it by screen
 * share. Arrow keys, space or a tap move between slides; F goes full screen. Not linked from anywhere.
 */
export const metadata: Metadata = {
  title: "SHIFT High ปฐมนิเทศ | PassionSeed",
  robots: { index: false, follow: false },
};

export default function Page() {
  return <OrientationDeck />;
}
