import type { Metadata } from "next";

import { GROUP_NOTE } from "@/components/hackathon/elemental/research/BeforeStart";
import { NotOwner } from "@/components/hackathon/elemental/research/NotOwner";
import { QuestionnaireForm } from "@/components/hackathon/elemental/research/QuestionnaireForm";
import { StudentResearchChoice } from "@/components/hackathon/elemental/research/StudentResearchChoice";
import { BackLink, Muted, Notice, Page } from "@/components/hackathon/elemental/research/ui";
import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";
import { soloSignUp, teamKey } from "@/lib/hackathon/elemental/research";
import { ELEMENTAL_NOTICE } from "@/lib/hackathon/elemental/research-notice";
import { ownerView, researchVoiceOf } from "@/lib/hackathon/elemental/research-owner";
import { itemsFor, sectionsFor, type Phase } from "@/lib/hackathon/elemental/research-questionnaire";
import { getHandIn } from "@/lib/supabase/hackathon-research";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: `คำถามก่อนเริ่ม | ${ELEMENTAL.edition} Hackathon`,
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

const EYEBROW = `${ELEMENTAL.series} · ${ELEMENTAL.edition}`;

function first(v: string | string[] | undefined): string | undefined {
  return Array.isArray(v) ? v[0] : v;
}

/**
 * The student's own start (or end) questionnaire:
 * /hackathon/join/<token>/questions?phase=start. Only on a one-person
 * sign-up, where the signed-in account is the member's own. On a group
 * sign-up the account can't answer, or read a choice, for anyone
 * (research.ts, soloSignUp), so this page says so and shows nothing else.
 * The research choice is the student's alone: only their own Discord session
 * makes it (research.ts, researchVoice).
 */
export default async function QuestionsPage({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ phase?: string | string[] }>;
}) {
  const { token } = await params;
  const sp = await searchParams;
  const backHref = `/hackathon/join/${token}`;
  const view = await ownerView(token);
  if (view.kind !== "owner") return <NotOwner view={view} backHref={backHref} eyebrow={EYEBROW} />;

  if (!soloSignUp(view.reg)) {
    return (
      <Page eyebrow={EYEBROW} title="ไม่ต้องตอบคำถามชุดนี้">
        <p className="text-[15px] leading-relaxed">{GROUP_NOTE}</p>
        <BackLink href={backHref}>กลับไปหน้าของเรา</BackLink>
      </Page>
    );
  }

  const phase: Phase = first(sp.phase) === "end" ? "end" : "start";
  const member = view.reg.members[0];

  if (phase === "end") {
    const handIn = await getHandIn(view.reg.eventSlug, teamKey(view.reg.teamId, view.reg.id));
    if (itemsFor("end").length === 0 || !handIn || !member.start_answered_at) {
      return (
        <Page eyebrow={EYEBROW} title="ยังไม่เปิด">
          <p>แบบสอบถามหลังจบเปิดหลังทีมส่งผลงาน</p>
          <BackLink href={backHref}>กลับไปหน้าของเรา</BackLink>
        </Page>
      );
    }
  }

  const done = phase === "start" ? member.start_answered_at : member.end_answered_at;
  const voice = phase === "start" ? await researchVoiceOf(view.reg, view.user) : "student";
  if (done) {
    return (
      <Page eyebrow={EYEBROW} title="ตอบแล้ว ขอบคุณ">
        <Muted>ตอบคำถามชุดนี้แล้ว</Muted>
        {phase === "start" && (
          <StudentResearchChoice token={token} memberId={member.id} optIn={member.student_research_opt_in} voice={voice} />
        )}
        <BackLink href={backHref}>กลับไปหน้าของเรา</BackLink>
      </Page>
    );
  }

  return (
    <Page eyebrow={EYEBROW} title={phase === "start" ? "คำถามก่อนเริ่ม" : "คำถามหลังจบ"}>
      <p className="text-[15px] leading-relaxed">
        {phase === "start"
          ? "ตอบครั้งเดียว ใช้เวลาไม่กี่นาที ต้องตอบให้ครบทุกคนในทีมก่อนส่งผลงาน"
          : "คำถามชุดเดิมอีกรอบ เพื่อดูว่าหลังแข่งเปลี่ยนไปแค่ไหน"}
      </p>
      <Notice title={ELEMENTAL_NOTICE.title} rows={ELEMENTAL_NOTICE.rows} folded />
      <QuestionnaireForm
        token={token}
        memberId={member.id}
        phase={phase}
        sections={sectionsFor(phase)}
        backHref={backHref}
        researchVoice={voice}
      />
      <BackLink href={backHref}>กลับไปหน้าของเรา</BackLink>
    </Page>
  );
}
