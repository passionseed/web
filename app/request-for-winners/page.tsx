import type { Metadata } from "next";

import { RFW, priceLine } from "@/components/request-for-winners/facts";
import { ShiftHighPage } from "@/components/request-for-winners/one-page/ShiftHighPage";

const TITLE = `${RFW.name} | PassionSeed`;
const DESCRIPTION = `เคยชนะการแข่งขันมาแล้ว เอาผลงานนั้นไปทำให้เป็นธุรกิจจริง ${[priceLine(RFW.winnersPriceBaht) && `${priceLine(RFW.winnersPriceBaht)}สำหรับผู้ชนะการแข่งขัน`, `ตลอด ${RFW.weeks} สัปดาห์ จบด้วย Demo Day`].filter(Boolean).join(" ")}`;

/**
 * The same page as /shift-high with the winners' section first (Big, 2026-12-17). This address keeps
 * its own title and share picture, because home, Elemental and shared links use it; search engines
 * are pointed at /shift-high.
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
    url: "/request-for-winners",
  },
  twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION },
};

export default function Page() {
  return <ShiftHighPage winnersFirst />;
}
