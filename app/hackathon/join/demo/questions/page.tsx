import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { QuestionnaireForm } from "@/components/hackathon/elemental/research/QuestionnaireForm";
import { StudentResearchChoice } from "@/components/hackathon/elemental/research/StudentResearchChoice";
import { BackLink, Muted, Notice, Page } from "@/components/hackathon/elemental/research/ui";
import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";
import { ELEMENTAL_NOTICE } from "@/lib/hackathon/elemental/research-notice";
import { sectionsFor } from "@/lib/hackathon/elemental/research-questionnaire";
import { demoPagesAllowed } from "@/lib/hackathon/elemental/demo-gate";
import type { ResearchVoice } from "@/lib/hackathon/elemental/research";

const VOICES: readonly ResearchVoice[] = ["student", "no_discord", "other_session"];

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Questionnaire demo", robots: { index: false, follow: false } };

/**
 * The start questionnaire with nothing saved. Local dev and Vercel previews only.
 * ?done=1 shows it after answering, where the student can change the research choice.
 * ?voice=no_discord or ?voice=other_session shows what a session that can't make
 * the research choice sees (research.ts, researchVoice).
 */
export default async function QuestionsDemoPage({ searchParams }: { searchParams: Promise<{ done?: string; voice?: string }> }) {
  if (!demoPagesAllowed()) notFound();
  const { done, voice: rawVoice } = await searchParams;
  const voice = VOICES.find((v) => v === rawVoice) ?? "student";
  if (done === "1") {
    return (
      <Page eyebrow={`${ELEMENTAL.series} · ${ELEMENTAL.edition}`} title="ตอบแล้ว ขอบคุณ">
        <Muted>ตอบคำถามชุดนี้แล้ว</Muted>
        <StudentResearchChoice token="demo" memberId="demo" optIn={voice === "student"} voice={voice} demo />
        <BackLink href="/hackathon/join/demo?state=paid&start=done">กลับไปหน้าของเรา</BackLink>
      </Page>
    );
  }
  return (
    <Page eyebrow={`${ELEMENTAL.series} · ${ELEMENTAL.edition}`} title="คำถามก่อนเริ่ม">
      <p className="text-[15px] leading-relaxed">ตอบครั้งเดียว ใช้เวลาไม่กี่นาที ต้องตอบให้ครบทุกคนในทีมก่อนส่งผลงาน</p>
      <Notice title={ELEMENTAL_NOTICE.title} rows={ELEMENTAL_NOTICE.rows} folded />
      <QuestionnaireForm token="demo" memberId="demo" phase="start" sections={sectionsFor("start")} backHref="/hackathon/join/demo?state=paid&start=waiting" researchVoice={voice} demo />
    </Page>
  );
}
