import type { Metadata } from "next";

import { RequestForWinnersPage } from "@/components/request-for-winners/RequestForWinnersPage";
import { RFW, priceLine, thaiDateWithYear } from "@/components/request-for-winners/facts";
import { SiteChrome } from "@/components/site/SiteChrome";

const TITLE = `${RFW.name} | PassionSeed`;
const DESCRIPTION = `เคยชนะการแข่งขันมาแล้ว เอาผลงานนั้นไปทำให้เป็นธุรกิจจริง ${[priceLine(RFW.priceBaht), `ตลอด ${RFW.weeks} สัปดาห์ จบด้วย Demo Day`, RFW.closesOn && `ปิดรับสมัคร ${thaiDateWithYear(RFW.closesOn)}`].filter(Boolean).join(" ")}`;

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  // The earlier look, kept at this address (Angpao, 2026-12-16). The pages people are sent to are
  // /request-for-winners and /shift-high.
  robots: { index: false, follow: false },
  alternates: { canonical: "/shift-high" },
  openGraph: {
    type: "website",
    siteName: "PassionSeed",
    locale: "th_TH",
    title: TITLE,
    description: DESCRIPTION,
    url: "/request-for-winners/classic",
  },
  twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION },
};

export default function Page() {
  return (
    <SiteChrome src="request-for-winners">
      <RequestForWinnersPage />
    </SiteChrome>
  );
}
