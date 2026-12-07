import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";

import { OwnerFrame } from "@/components/hackathon/elemental/owner-kit/OwnerFrame";
import { OwnerScores } from "@/components/hackathon/elemental/owner-kit/OwnerScores";
import { ELEMENT_MARKS } from "@/components/hackathon/elemental/owner-kit/scenes";
import { EL } from "@/components/hackathon/poster/elemental/brand";
import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";
import { toJudgeTeam } from "@/lib/hackathon/elemental/final-score";
import { resolveScoringJudge, type SignedLink } from "@/lib/hackathon/elemental/final-score-access";
import { elementTh, handinDueLabel } from "@/lib/hackathon/elemental/owner-feed";
import { OWNER_SESSION_COOKIE } from "@/lib/hackathon/elemental/owner-session";
import { loadJudgeScores, loadScoresLock, loadScoringTeams } from "@/lib/supabase/elemental-final-scores";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: `${ELEMENTAL.edition} Hackathon: ให้คะแนนผลงาน`,
  robots: { index: false, follow: false },
};

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
const soft = { fontWeight: 300, color: EL.creamSoft } as const;

function Notice({ children }: { children: React.ReactNode }) {
  return (
    <p className="mt-8 max-w-[600px] text-[18px] leading-[1.6]" style={soft}>
      {children}
    </p>
  );
}

/**
 * HAC-107: a judge scores the teams they judge, from the owner session or the
 * signed owner link. Shows the submitted work only (final-score.ts JudgeTeam)
 * and the judge's own scores, never another judge's.
 */
export default async function OwnerScoresPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const link: SignedLink | null = one(params.s) ? { o: one(params.o), el: one(params.el), s: one(params.s) } : null;
  const session = (await cookies()).get(OWNER_SESSION_COOKIE)?.value;
  const access = await resolveScoringJudge({ session, link });

  const heading = (
    <h1 className="mt-12 text-[40px] leading-[1.15] sm:text-[56px]" style={{ fontWeight: 200 }}>
      ให้คะแนนผลงาน
    </h1>
  );

  if (access.kind === "signed-out") {
    return (
      <OwnerFrame tag="กรรมการ">
        {heading}
        <Notice>
          เข้าสู่ระบบที่{" "}
          <Link href="/hackathon/elemental/owner" className="underline underline-offset-4" style={{ color: EL.cream }}>
            หน้าเจ้าของโจทย์
          </Link>{" "}
          ก่อน แล้วกลับมาที่หน้านี้
        </Notice>
      </OwnerFrame>
    );
  }
  if (access.kind === "not-judge") {
    return (
      <OwnerFrame tag="กรรมการ">
        {heading}
        <Notice>องค์กรของคุณยังไม่ได้ลงชื่อเป็นกรรมการ ถ้าจะร่วมตัดสิน ทักทีมงาน</Notice>
      </OwnerFrame>
    );
  }

  const { judge } = access;
  const [teams, mine, lockedAt] = await Promise.all([loadScoringTeams(judge.elements), loadJudgeScores(judge.judge), loadScoresLock()]);
  const mineByTeam = new Map(mine.map((r) => [r.teamId, r]));
  const judgeTeams = teams
    .filter((t) => t.handedIn)
    .map((t) => {
      const own = mineByTeam.get(t.id);
      return toJudgeTeam(t, own ? { scores: own.scores, comment: own.comment, updatedAt: own.updatedAt } : null);
    });
  const elements = Object.fromEntries(Object.entries(ELEMENT_MARKS).map(([k, v]) => [k, { th: elementTh(k as keyof typeof ELEMENT_MARKS), color: v.color }]));

  return (
    <OwnerFrame tag="กรรมการ">
      {heading}
      <p className="mt-3 max-w-[640px] text-[18px] leading-[1.6]" style={soft}>
        ดูคลิปและลิงก์ที่แต่ละทีมส่ง แล้วให้คะแนน 4 ข้อ ข้อละ 1 ถึง 5 ตามเกณฑ์เดียวกับที่ทุกทีมได้รับ แก้คะแนนได้จนกว่าทีมงานจะปิดการให้คะแนน
        กรรมการคนอื่นไม่เห็นคะแนนของคุณ
      </p>
      <p className="mt-2 max-w-[640px] text-[15px] leading-[1.6]" style={soft}>
        หน้านี้แสดงเฉพาะผลงานที่ทีมส่ง ไม่มีชื่อหรือข้อมูลของสมาชิก
      </p>
      {judgeTeams.length === 0 ? (
        <Notice>ยังไม่มีทีมที่ส่งผลงานในรายการของคุณ ทุกทีม{handinDueLabel()}</Notice>
      ) : (
        <OwnerScores teams={judgeTeams} locked={lockedAt !== null} link={link} elements={elements} />
      )}
    </OwnerFrame>
  );
}
