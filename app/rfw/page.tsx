import type { Metadata } from "next";

import { RequestForWinnersPage } from "@/components/request-for-winners/RequestForWinnersPage";
import { RFW } from "@/components/request-for-winners/facts";

const TITLE = `${RFW.name} | PassionSeed`;
// [TH-REVIEW] "เปิดรับสมัครแล้ว" replaces the old "opens after Demo Day".
const DESCRIPTION = `เคยชนะการแข่งขันมาแล้ว เอาผลงานนั้นไปทำให้เป็นธุรกิจจริง บ่มเพาะ ${RFW.weeks} สัปดาห์ จบด้วย Demo Day เปิดรับสมัครแล้ว`;

// The form closes on RFW.closesOn (Bangkok): re-render hourly so it closes on time.
export const revalidate = 3600;

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: RFW.path },
  openGraph: {
    type: "website",
    siteName: "PassionSeed",
    locale: "th_TH",
    title: TITLE,
    description: DESCRIPTION,
    url: RFW.path,
  },
  twitter: { card: "summary", title: TITLE, description: DESCRIPTION },
};

export default function Page() {
  return <RequestForWinnersPage />;
}
