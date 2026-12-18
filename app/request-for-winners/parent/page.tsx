import type { Metadata } from "next";

import { RFW } from "@/components/request-for-winners/facts";
import { RfwParentPage } from "@/components/request-for-winners/RfwParentPage";
import { SiteChrome } from "@/components/site/SiteChrome";

const TITLE = `${RFW.name} สำหรับผู้ปกครอง | PassionSeed`;
const DESCRIPTION = `บ่มเพาะ ${RFW.weeks} สัปดาห์ สำหรับนักเรียนที่เคยชนะการแข่งขัน วันเวลา ค่าเข้าร่วม และวิธีจ่าย`;

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/request-for-winners/parent" },
  openGraph: {
    type: "website",
    siteName: "PassionSeed",
    locale: "th_TH",
    title: TITLE,
    description: DESCRIPTION,
    url: "/request-for-winners/parent",
  },
};

export default function Page() {
  return (
    <SiteChrome src="request-for-winners">
      <RfwParentPage />
    </SiteChrome>
  );
}
