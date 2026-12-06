import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";

import { TeamEvidenceList, TeamEvidenceNotice, elementAccent } from "@/components/hackathon/elemental/team-evidence/TeamEvidenceList";
import { MentorBoardView } from "@/components/hackathon/mentor/MentorBoardView";
import { EL_FONT, EL_GROUND } from "@/components/hackathon/poster/elemental/brand";
import { EVIDENCE_COPY as C } from "@/lib/hackathon/elemental/team-evidence-copy";
import { MENTOR_SESSION_COOKIE, getMentorBySessionToken } from "@/lib/hackathon/mentor-db";
import { ELEMENTAL_EVENT_EDITION } from "@/lib/supabase/elemental";
import { bookedTeamId, loadBoardSnapshot, teamBoardId } from "@/lib/supabase/elemental-mentor-board";
import { loadOneTeamEvidence } from "@/lib/supabase/elemental-team-evidence";

// Who is signed in and what the team wrote change by the minute.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "บอร์ดของทีม | Elemental Hackathon",
  robots: { index: false, follow: false },
};

const G = EL_GROUND;
const DASHBOARD = "/hackathon/mentor/dashboard";

/**
 * /hackathon/mentor/team-board/<booking id>: the board of a team that booked
 * this mentor, so the mentor can read up before the talk. Mentor login only,
 * and only through the mentor's own booking that is not cancelled
 * (elemental-mentor-board.ts).
 *
 * First the real board, drawn view-only as it is at page load (Big,
 * 2026-12-06: mentors should see the board itself). The mentor never joins
 * the live board: no cursor, comments or edits, and the team does not see
 * them there. Then the same notes as a list (the redacted view of
 * /hackathon/elemental/team-boards).
 */
export default async function MentorTeamBoardPage({ params }: { params: Promise<{ bookingId: string }> }) {
  const token = (await cookies()).get(MENTOR_SESSION_COOKIE)?.value;
  const mentor = token ? await getMentorBySessionToken(token) : null;
  if (!mentor) redirect("/hackathon/mentor/login");

  const { bookingId } = await params;
  const teamId = await bookedTeamId(mentor.id, bookingId);
  const boardId = teamId ? await teamBoardId(ELEMENTAL_EVENT_EDITION, teamId) : null;
  const board = boardId ? await loadBoardSnapshot(boardId) : [];
  const result = teamId ? await loadOneTeamEvidence({ edition: ELEMENTAL_EVENT_EDITION, teamId, audience: "booked_mentor" }) : ({ status: "not_found" } as const);

  return (
    <main className="min-h-screen" style={{ background: G.bg, color: G.text, fontFamily: EL_FONT.body }}>
      <div className="mx-auto max-w-[1100px] px-5 pb-16 pt-8" lang="th">
        <Link href={DASHBOARD} className="inline-flex min-h-[44px] items-center text-[16px] underline underline-offset-4" style={{ color: G.secondary }}>
          กลับไปตารางของคุณ
        </Link>
        <h1 className="mt-2 text-[30px] leading-[1.25]" style={{ fontFamily: EL_FONT.display, fontWeight: 300 }}>
          บอร์ดของทีมที่จองคุณ
        </h1>
        {result.status === "ok" ? (
          <>
            <p className="mt-2 text-[16px] leading-[1.5]" style={{ color: G.secondary }}>
              บอร์ดจริงของทีม ดูได้อย่างเดียว เลื่อนและซูมได้ ทีมไม่เห็นว่าคุณเปิดดู รีเฟรชหน้านี้เพื่อดูสิ่งที่ทีมเพิ่งแก้
            </p>
            {board.length > 0 ? (
              <div className="mt-4">
                <MentorBoardView bookingId={bookingId} elements={board} />
              </div>
            ) : (
              <TeamEvidenceNotice>ทีมนี้ยังไม่มีอะไรบนบอร์ด</TeamEvidenceNotice>
            )}
            <div className="max-w-[640px]">
              <h2 className="mt-10 text-[22px] leading-[1.3]" style={{ fontFamily: EL_FONT.display, fontWeight: 300 }}>
                สรุปโน้ตบนบอร์ด
              </h2>
              <p className="mt-1 text-[15px] leading-[1.5]" style={{ color: G.fine }}>
                กดชื่อทีมเพื่อดูโน้ตแยกตามช่องและผลการทดสอบกับคนจริง
              </p>
              <TeamEvidenceList teams={[result.team]} accent={elementAccent(result.element)} />
            </div>
          </>
        ) : result.status === "failed" ? (
          <TeamEvidenceNotice alert>{C.failed}</TeamEvidenceNotice>
        ) : (
          <TeamEvidenceNotice>ไม่พบบอร์ดของนัดนี้ นัดอาจถูกยกเลิกไปแล้ว หรือไม่ใช่นัดของคุณ</TeamEvidenceNotice>
        )}
      </div>
    </main>
  );
}
