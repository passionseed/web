import type { Metadata } from "next";

import { RFW, priceLine } from "@/components/request-for-winners/facts";
import { ShiftHighThemeTest } from "@/components/request-for-winners/theme-test/ShiftHighThemeTest";
import { SiteChrome } from "@/components/site/SiteChrome";

const TITLE = "Shift[High] | PassionSeed";
const DESCRIPTION = `ส่งต่อ project สู่การใช้งานจริง ${[priceLine(RFW.priceBaht), `ตลอด ${RFW.weeks} สัปดาห์ จบด้วย Demo Day`].filter(Boolean).join(" ")}`;

/**
 * Shift[High]: the paid page, open to anyone, with no lines about winning (Angpao, 2026-12-16).
 * It is at /shift-high, not under /shift, because the /shift layout wraps every page in the globe scene.
 */
export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/shift-high" },
  openGraph: {
    type: "website",
    siteName: "PassionSeed",
    locale: "th_TH",
    title: TITLE,
    description: DESCRIPTION,
    url: "/shift-high",
  },
  twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION },
};

export default function Page() {
  return (
    <SiteChrome src="shift-high" underNav>
      <ShiftHighThemeTest variant="high" />
    </SiteChrome>
  );
}
