import type { Metadata } from "next";

import { ShiftHighThemeTest } from "@/components/request-for-winners/theme-test/ShiftHighThemeTest";

/** A test of the new look as Request for Winners: for contest winners only, free. Not linked anywhere. */
export const metadata: Metadata = {
  title: "Request for Winners theme test | PassionSeed",
  robots: { index: false, follow: false },
};

export default function Page() {
  return <ShiftHighThemeTest variant="winners" />;
}
