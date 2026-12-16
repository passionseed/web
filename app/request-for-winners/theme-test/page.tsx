import type { Metadata } from "next";

import { ShiftHighThemeTest } from "@/components/request-for-winners/theme-test/ShiftHighThemeTest";

/** A test of a new look for the Request for Winners first screen, named SHIFT[high]. Not linked anywhere. */
export const metadata: Metadata = {
  title: "SHIFT[high] theme test | PassionSeed",
  robots: { index: false, follow: false },
};

export default function Page() {
  return <ShiftHighThemeTest />;
}
