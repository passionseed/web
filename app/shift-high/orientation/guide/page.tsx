import type { Metadata } from "next";

import { OrientationGuide } from "@/components/shift/high/orientation/OrientationGuide";

/**
 * The orientation as a page a student follows alone on a phone (Big, 22 Dec 2026: "maybe they can
 * have the slides with more detail and more guide"). Also for anyone who missed it. Not linked from
 * anywhere yet.
 */
export const metadata: Metadata = {
  title: "คู่มือเริ่มต้น SHIFT High | PassionSeed",
  robots: { index: false, follow: false },
};

export default function Page() {
  return <OrientationGuide />;
}
