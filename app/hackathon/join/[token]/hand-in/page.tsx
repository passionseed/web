import type { Metadata } from "next";
import Link from "next/link";

import { HandInForm } from "@/components/hackathon/elemental/research/HandInForm";
import { NotOwner } from "@/components/hackathon/elemental/research/NotOwner";
import { BackLink, Muted, Page, outline, primaryClass } from "@/components/hackathon/elemental/research/ui";
import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";
import { HAND_IN_TH, handInOpen, teamKey } from "@/lib/hackathon/elemental/research";
import { ownerView } from "@/lib/hackathon/elemental/research-owner";
import { itemsFor } from "@/lib/hackathon/elemental/research-questionnaire";
import { getHandIn, teamReadiness, type TeammateReadiness } from "@/lib/supabase/hackathon-research";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: `ส่งผลงาน | ${ELEMENTAL.edition} Hackathon`,
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

const EYEBROW = `${ELEMENTAL.series} · ${ELEMENTAL.edition}`;

function waitingFor(m: TeammateReadiness): string {
  const steps = [
    !m.answered && "ตอบคำถามก่อนเริ่ม",
    m.parent === "not_sent" && "ส่งอีเมลให้ผู้ปกครอง",
    m.parent === "waiting" && "รอผู้ปกครองตอบในอีเมล",
    m.parent === "declined" && "ผู้ปกครองไม่ยินยอมให้เข้าร่วมงาน",
    m.parent === "withdrawn" && "ผู้ปกครองถอนความยินยอมให้เข้าร่วมงาน",
  ].filter(Boolean);
  return steps.join(" · ");
}

/** The team's hand-in, locked until every paid teammate has done the steps before starting. */
export default async function HandInPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const backHref = `/hackathon/join/${token}`;
  const view = await ownerView(token);
  if (view.kind !== "owner") return <NotOwner view={view} backHref={backHref} eyebrow={EYEBROW} />;

  const [team, existing] = await Promise.all([
    teamReadiness(view.reg.teamId, view.reg.id),
    getHandIn(view.reg.eventSlug, teamKey(view.reg.teamId, view.reg.id)),
  ]);
  const waiting = team.filter((m) => !m.ready);
  const open = handInOpen();
  const endOpen = Boolean(existing) && itemsFor("end").length > 0;

  return (
    <Page eyebrow={EYEBROW} title="ส่งผลงาน">
      <p className="text-[15px] leading-relaxed">
        ทีมละ 1 ชิ้น ใครในทีมส่งก็ได้ ส่งแล้วแก้ได้จนถึง {HAND_IN_TH}
      </p>

      {!open && <p className="font-semibold">ปิดรับผลงานแล้ว</p>}

      {open && waiting.length > 0 && (
        <section className="space-y-3 rounded-2xl p-4" style={outline}>
          <h2 className="text-lg font-semibold">ยังส่งไม่ได้ เหลืออีก {waiting.length} คนที่ยังทำขั้นก่อนเริ่มไม่ครบ</h2>
          <ul className="space-y-2 text-[15px]">
            {waiting.map((m, i) => (
              <li key={`${m.name}-${i}`}>
                <span className="font-semibold">{m.name}</span>: {waitingFor(m)}
              </li>
            ))}
          </ul>
          <Muted>ทุกคนทำได้ที่หน้าของตัวเอง ในหัวข้อ ก่อนเริ่ม</Muted>
        </section>
      )}

      {open && waiting.length === 0 && <HandInForm token={token} existing={existing} />}

      {!open && existing && (
        <section className="space-y-1 text-[15px]">
          <p className="font-semibold">{existing.projectName}</p>
          <a href={existing.videoUrl} className="underline underline-offset-4" target="_blank" rel="noopener noreferrer">
            ดูคลิป
          </a>
        </section>
      )}

      {endOpen && (
        <section className="space-y-3">
          <p className="text-[15px]">ส่งแล้ว ตอบคำถามหลังจบอีกชุด แต่ละคนตอบเองที่หน้าของตัวเอง</p>
          {view.reg.members
            .filter((m) => !m.end_answered_at && m.start_answered_at)
            .map((m) => (
              <Link
                key={m.id}
                href={`/hackathon/join/${token}/questions?m=${m.position}&phase=end`}
                className={primaryClass}
                style={outline}
              >
                คำถามหลังจบ{view.reg.members.length > 1 ? `: ${m.nickname || m.full_name}` : ""}
              </Link>
            ))}
        </section>
      )}

      <BackLink href={backHref}>กลับไปหน้าของเรา</BackLink>
    </Page>
  );
}
