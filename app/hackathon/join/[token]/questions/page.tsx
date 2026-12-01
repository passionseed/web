import type { Metadata } from "next";

import { NotOwner } from "@/components/hackathon/elemental/research/NotOwner";
import { QuestionnaireForm } from "@/components/hackathon/elemental/research/QuestionnaireForm";
import { StudentResearchChoice } from "@/components/hackathon/elemental/research/StudentResearchChoice";
import { BackLink, Muted, Notice, Page } from "@/components/hackathon/elemental/research/ui";
import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";
import { teamKey } from "@/lib/hackathon/elemental/research";
import { ELEMENTAL_NOTICE } from "@/lib/hackathon/elemental/research-notice";
import { ownerView } from "@/lib/hackathon/elemental/research-owner";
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

/** One member's start (or end) questionnaire: /hackathon/join/<token>/questions?m=<position>&phase=start */
export default async function QuestionsPage({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ m?: string | string[]; phase?: string | string[] }>;
}) {
  const { token } = await params;
  const sp = await searchParams;
  const backHref = `/hackathon/join/${token}`;
  const view = await ownerView(token);
  if (view.kind !== "owner") return <NotOwner view={view} backHref={backHref} eyebrow={EYEBROW} />;

  const phase: Phase = first(sp.phase) === "end" ? "end" : "start";
  const position = Number(first(sp.m) ?? "1");
  const member = view.reg.members.find((m) => m.position === position) ?? view.reg.members[0];
  const who = member.nickname || member.full_name;
  const many = view.reg.members.length > 1;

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
  if (done) {
    return (
      <Page eyebrow={EYEBROW} title="ตอบแล้ว ขอบคุณ">
        <Muted>{many ? `${who} ตอบคำถามชุดนี้แล้ว` : "ตอบคำถามชุดนี้แล้ว"}</Muted>
        {phase === "start" && (
          <StudentResearchChoice token={token} memberId={member.id} optIn={member.student_research_opt_in} />
        )}
        <BackLink href={backHref}>กลับไปหน้าของเรา</BackLink>
      </Page>
    );
  }

  return (
    <Page eyebrow={EYEBROW} title={phase === "start" ? "คำถามก่อนเริ่ม" : "คำถามหลังจบ"}>
      <p className="text-[15px] leading-relaxed">
        {many ? `ให้ ${who} ตอบเองนะ ` : ""}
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
      />
      <BackLink href={backHref}>กลับไปหน้าของเรา</BackLink>
    </Page>
  );
}
