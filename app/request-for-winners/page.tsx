import type { Metadata } from "next";

import { RFW, priceLine } from "@/components/request-for-winners/facts";
import { ShiftHighThemeTest } from "@/components/request-for-winners/theme-test/ShiftHighThemeTest";
import { SiteChrome } from "@/components/site/SiteChrome";

const TITLE = `${RFW.name} | PassionSeed`;
const DESCRIPTION = `เคยชนะการแข่งขันมาแล้ว เอาผลงานนั้นไปทำให้เป็นธุรกิจจริง ${[priceLine(RFW.winnersPriceBaht) && `${priceLine(RFW.winnersPriceBaht)}สำหรับผู้ชนะการแข่งขัน`, `ตลอด ${RFW.weeks} สัปดาห์ จบด้วย Demo Day`].filter(Boolean).join(" ")}`;

/** Request for Winners: for contest winners only, free (Angpao, 2026-12-16). The paid page is /shift-high. */
export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESCRIPTION,
  alternates: { canonical: "/request-for-winners" },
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
  return (
    <SiteChrome src="request-for-winners" underNav>
      <ShiftHighThemeTest winnersFirst />
    </SiteChrome>
  );
}
