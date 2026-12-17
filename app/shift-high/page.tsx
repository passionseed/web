import type { Metadata } from "next";

import { RFW, priceLine } from "@/components/request-for-winners/facts";
import { ShiftHighPage } from "@/components/request-for-winners/one-page/ShiftHighPage";

const TITLE = "Shift[High] | PassionSeed";
const DESCRIPTION = `ส่งต่อ project สู่การใช้งานจริง ${[priceLine(RFW.priceBaht), `ตลอด ${RFW.weeks} สัปดาห์ จบด้วย Demo Day`].filter(Boolean).join(" ")}`;

/**
 * Shift[High] and Request for Winners are one program and one page (Big, 2026-12-17).
 * /request-for-winners shows the same page with the winners' section first. It is at /shift-high, not under /shift, because the /shift layout wraps every page in the globe scene.
 */
export const metadata: Metadata = {
  // TITLE already names PassionSeed, so the layout's template would say it twice.
  title: { absolute: TITLE },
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
  return <ShiftHighPage />;
}
