import type { Metadata } from "next";

import { AiToolsGuide } from "@/components/hackathon/elemental/AiToolsGuide";
import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";

const TITLE = `เครื่องมือ AI เขียนโค้ดฟรี | ${ELEMENTAL.edition} Hackathon`;
/** The landing's card (../opengraph-image.ts), so a link pasted in LINE shows the Elemental key art. */
const IMAGE = "/hackathon/elemental/opengraph-image";
const DESCRIPTION = `เครื่องมือ AI เขียนโค้ดฟรีสำหรับนักเรียน ${ELEMENTAL.edition} Hackathon แยกตามอายุ: ใช้ได้ทุกคน และเฉพาะอายุ 18 ปีขึ้นไป ข้อมูล ณ 30 พ.ย. 2569`;

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/hackathon/elemental/ai-tools" },
  openGraph: {
    type: "website",
    siteName: "PassionSeed",
    locale: "th_TH",
    title: TITLE,
    description: DESCRIPTION,
    url: "/hackathon/elemental/ai-tools",
    images: [IMAGE],
  },
  twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION, images: [IMAGE] },
};

/** Free AI coding tools for Elemental students, split by age. Static: copy and facts in ai-tools.ts. */
export default function ElementalAiToolsPage() {
  return <AiToolsGuide />;
}
