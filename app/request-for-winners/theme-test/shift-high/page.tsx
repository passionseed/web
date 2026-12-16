import type { Metadata } from "next";

import { ShiftHighThemeTest } from "@/components/request-for-winners/theme-test/ShiftHighThemeTest";

/**
 * A test of the new look as Shift[High]: open to anyone, paid, with no lines about winning. Not linked
 * anywhere. It sits under /request-for-winners because that path is already public, and because the
 * /shift layout wraps every page in the globe scene.
 */
export const metadata: Metadata = {
  title: "Shift[High] theme test | PassionSeed",
  robots: { index: false, follow: false },
};

export default function Page() {
  return <ShiftHighThemeTest variant="high" />;
}
