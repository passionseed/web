import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";

import { TeamEvidenceNotice, elementAccent } from "@/components/hackathon/elemental/team-evidence/TeamEvidenceList";
import { MentorBoardView } from "@/components/hackathon/mentor/MentorBoardView";
import { MentorTeamBrief } from "@/components/hackathon/mentor/MentorTeamBrief";
import { EL_FONT, EL_GROUND } from "@/components/hackathon/poster/elemental/brand";
import { EVIDENCE_COPY as C } from "@/lib/hackathon/elemental/team-evidence-copy";
import { MENTOR_SESSION_COOKIE, getMentorBySessionToken } from "@/lib/hackathon/mentor-db";
import { ELEMENTAL_EVENT_EDITION } from "@/lib/supabase/elemental";
import { bookedTalk, loadBoardSnapshot, teamBoardId } from "@/lib/supabase/elemental-mentor-board";
import { loadOneTeamEvidence } from "@/lib/supabase/elemental-team-evidence";

// Who is signed in and what the team wrote change by the minute.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "ทีมที่จองคุณ | Elemental Hackathon",
  robots: { index: false, follow: false },
};

const G = EL_GROUND;
const DASHBOARD = "/hackathon/mentor/dashboard";

/**
 * /hackathon/mentor/team-board/<booking id>: a brief of the team that booked
 * this mentor, so the mentor can read up before the talk. Mentor login only,
 * and only through the mentor's own booking that is not cancelled
 * (elemental-mentor-board.ts).
 *
 * The page is the brief (MentorTeamBrief): the board's notes rearranged to
 * read top to bottom on a phone (Big, 2026-12-06: no canvas on a phone, show
 * what the team is doing). It is built from the redacted evidence view, as
 * /hackathon/elemental/team-boards. On a computer the real board follows it,
 * drawn view-only as it is at page load; the mentor never joins the live
 * board, so there is no cursor, comment or edit.
 */
export default async function MentorTeamBoardPage({ params }: { params: Promise<{ bookingId: string }> }) {
  const token = (await cookies()).get(MENTOR_SESSION_COOKIE)?.value;
  const mentor = token ? await getMentorBySessionToken(token) : null;
  if (!mentor) redirect("/hackathon/mentor/login");

  const { bookingId } = await params;
  const talk = await bookedTalk(mentor.id, bookingId);
  const boardId = talk ? await teamBoardId(ELEMENTAL_EVENT_EDITION, talk.teamId) : null;
  const board = boardId ? await loadBoardSnapshot(boardId) : [];
  const result = talk ? await loadOneTeamEvidence({ edition: ELEMENTAL_EVENT_EDITION, teamId: talk.teamId, audience: "booked_mentor" }) : ({ status: "not_found" } as const);

  return (
    <main className="min-h-screen" style={{ background: G.bg, color: G.text, fontFamily: EL_FONT.body }}>
      <div className="mx-auto max-w-[1100px] px-5 pb-16 pt-6" lang="th">
        <div className="mx-auto max-w-[640px]">
          <Link href={DASHBOARD} className="inline-flex min-h-[44px] items-center text-[16px] underline underline-offset-4" style={{ color: G.secondary }}>
            กลับไปตารางของคุณ
          </Link>
        </div>
        {result.status === "ok" && talk ? (
          <>
            <MentorTeamBrief team={result.team} talk={talk} accent={elementAccent(result.element)} />
            {board.length > 0 ? <MentorBoardView bookingId={bookingId} elements={board} /> : null}
          </>
        ) : (
          <div className="mx-auto max-w-[640px]">
            <h1 className="mt-2 text-[30px] leading-[1.25]" style={{ fontFamily: EL_FONT.display, fontWeight: 300 }}>
              ทีมที่จองคุณ
            </h1>
            {result.status === "failed" ? (
              <TeamEvidenceNotice alert>{C.failed}</TeamEvidenceNotice>
            ) : (
              <TeamEvidenceNotice>ไม่พบนัดนี้ นัดอาจถูกยกเลิกไปแล้ว หรือไม่ใช่นัดของคุณ</TeamEvidenceNotice>
            )}
          </div>
        )}
      </div>
    </main>
  );
}
