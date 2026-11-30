import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { QuestionnaireForm } from "@/components/hackathon/elemental/research/QuestionnaireForm";
import { Notice, Page } from "@/components/hackathon/elemental/research/ui";
import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";
import { ELEMENTAL_NOTICE } from "@/lib/hackathon/elemental/research-notice";
import { sectionsFor } from "@/lib/hackathon/elemental/research-questionnaire";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Questionnaire demo", robots: { index: false, follow: false } };

/** The start questionnaire with nothing saved. Local dev and Vercel previews only. */
export default function QuestionsDemoPage() {
  if (process.env.NODE_ENV !== "development" && process.env.VERCEL_ENV !== "preview") notFound();
  return (
    <Page eyebrow={`${ELEMENTAL.series} · ${ELEMENTAL.edition}`} title="คำถามก่อนเริ่ม">
      <p className="text-[15px] leading-relaxed">ตอบครั้งเดียว ใช้เวลาไม่กี่นาที ต้องตอบให้ครบทุกคนในทีมก่อนส่งผลงาน</p>
      <Notice title={ELEMENTAL_NOTICE.title} rows={ELEMENTAL_NOTICE.rows} folded />
      <QuestionnaireForm token="demo" memberId="demo" phase="start" sections={sectionsFor("start")} backHref="/hackathon/join/demo?state=paid&start=waiting" demo />
    </Page>
  );
}
