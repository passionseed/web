import type { Metadata } from "next";
import Link from "next/link";

import { HandInForm } from "@/components/hackathon/elemental/research/HandInForm";
import { NotOwner } from "@/components/hackathon/elemental/research/NotOwner";
import { BackLink, Muted, Page, outline, primaryClass } from "@/components/hackathon/elemental/research/ui";
import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";
import { CERTIFICATE_PATH, HAND_IN_NOT_YET_TH, HAND_IN_TH, handInAllowed, handInOpen, handInStarted, lateHandIn, soloSignUp, teamKey } from "@/lib/hackathon/elemental/research";
import { ownerView } from "@/lib/hackathon/elemental/research-owner";
import { itemsFor } from "@/lib/hackathon/elemental/research-questionnaire";
import { loadTeamElement } from "@/lib/supabase/elemental-team-element";
import { NoCertificateNotice } from "@/components/hackathon/elemental/research/NoCertificateNotice";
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
    m.needsAnswers && !m.answered && "ตอบคำถามก่อนเริ่ม",
    m.parent === "declined" && "ผู้ปกครองไม่ยินยอมให้เข้าร่วมงาน",
    m.parent === "withdrawn" && "ผู้ปกครองถอนความยินยอมให้เข้าร่วมงาน",
  ].filter(Boolean);
  return steps.join(" · ");
}

/**
 * The team's hand-in. Locked while a paid teammate still owes the start
 * questionnaire or a parent said no. A parent who hasn't answered yet doesn't
 * lock it: that teammate is named as getting no certificate until then.
 */
export default async function HandInPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const backHref = `/hackathon/join/${token}`;
  const view = await ownerView(token);
  if (view.kind !== "owner") return <NotOwner view={view} backHref={backHref} eyebrow={EYEBROW} />;

  const [team, existing, teamElement] = await Promise.all([
    teamReadiness(view.reg.teamId, view.reg.id),
    getHandIn(view.reg.eventSlug, teamKey(view.reg.teamId, view.reg.id)),
    view.reg.teamId ? loadTeamElement(view.reg.teamId) : Promise.resolve(null),
  ]);
  const waiting = team.filter((m) => !m.ready);
  const noCertificate = team.filter((m) => m.ready && !m.certificate).map((m) => m.name);
  const started = handInStarted();
  // After the deadline a team with no hand-in (or a late one) may still hand in, for the gallery and the certificate.
  const late = started && lateHandIn(existing?.submittedAt);
  const open = started && handInAllowed(existing?.submittedAt);
  // The end questionnaire is the student's own, so only on a one-person sign-up (research.ts, soloSignUp).
  const self = soloSignUp(view.reg) ? view.reg.members[0] : null;
  const endOpen = Boolean(existing) && itemsFor("end").length > 0 && Boolean(self?.start_answered_at) && !self?.end_answered_at;

  return (
    <Page eyebrow={EYEBROW} title="ส่งผลงาน">
      <p className="text-[15px] leading-relaxed">
        ทีมละ 1 ชิ้น ใครในทีมส่งก็ได้ ส่งแล้วแก้ได้จนถึง {HAND_IN_TH} กรรมการตัดสินจากหน้านี้ และหลังสตาฟตรวจ ผลงานจะขึ้นแกลเลอรีของงาน (แสดงชื่อทีมและผลงาน ไม่แสดงชื่อคน)
      </p>

      {!started && <p className="font-semibold">{HAND_IN_NOT_YET_TH}</p>}
      {started && !open && <p className="font-semibold">ปิดรับผลงานแล้ว</p>}
      {late && (
        <p className="font-semibold">
          ปิดรับผลงานเพื่อตัดสินแล้ว แต่ยังส่งได้เพื่อขึ้นแกลเลอรีและรับเกียรติบัตร ผลงานที่ส่งตอนนี้ไม่เข้ารอบตัดสิน
        </p>
      )}

      {existing && (
        <section className="space-y-3">
          <p className="text-[15px]">ทีมเราส่งผลงานแล้ว ทุกคนในทีมรับเกียรติบัตรได้ที่นี่ ตอบแบบสอบถามสั้นๆ แล้วดาวน์โหลด</p>
          <Link href={CERTIFICATE_PATH} className={primaryClass} style={outline}>
            รับเกียรติบัตร
          </Link>
        </section>
      )}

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

      {open && <NoCertificateNotice names={noCertificate} />}

      {open && waiting.length === 0 && <HandInForm token={token} existing={existing} teamElement={teamElement} />}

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
          <p className="text-[15px]">ส่งผลงานแล้ว เหลือตอบคำถามหลังจบอีกชุด</p>
          <Link href={`/hackathon/join/${token}/questions?phase=end`} className={primaryClass} style={outline}>
            คำถามหลังจบ
          </Link>
        </section>
      )}

      <BackLink href={backHref}>กลับไปหน้าของเรา</BackLink>
    </Page>
  );
}
