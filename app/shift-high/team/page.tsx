import type { Metadata } from "next";
import Link from "next/link";

import m from "@/components/shift/high/map/map.module.css";
import { ShiftHighShell } from "@/components/shift/high/map/ShiftHighShell";
import { CreateTeamForm, type BoardOption } from "@/components/shift/high/team/CreateTeamForm";
import { TeamView } from "@/components/shift/high/team/TeamView";
import { LOGIN_COPY } from "@/lib/auth/loginCopy";
import { loginPath } from "@/lib/auth/loginPath";
import { getShiftHighViewer } from "@/lib/shift-high/viewer";
import { listSubmissions, memberIds, teamForUser, teamShipSeed } from "@/lib/supabase/shift-high-teams";
import { getViewer, listBoards, profilesById } from "@/lib/supabase/whiteboards";
import { createServiceRoleClient } from "@/utils/supabase/server";

export const metadata: Metadata = {
  title: "ทีมเรา | SHIFT High",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

/** First name only: students are minors (as on /shift-high/u/[id]). */
function firstName(name: string | undefined): string {
  return name?.trim().split(/\s+/)[0] || "สมาชิก";
}

/** The team's own page: who is in it, its board, where its ship is, and what mentors said (PS-343). */
export default async function Page() {
  const viewer = await getShiftHighViewer();
  if (!viewer) {
    return (
      <ShiftHighShell tab="team" title="ทีมเรา" lead="ล็อกอินก่อน แล้วสร้างทีมหรือเข้าทีมด้วยลิงก์จากเพื่อน" showMentor={false}>
        <Link className={m.btn} href="/login?next=/shift-high/team">
          ล็อกอิน
        </Link>
      </ShiftHighShell>
    );
  }

  const db = createServiceRoleClient();
  const team = await teamForUser(db, viewer.userId);

  if (!team) {
    return (
      <ShiftHighShell
        tab="team"
        title="สร้างทีม"
        lead="สร้างทีมแล้วได้ไวท์บอร์ดของทีมทันที เพื่อนในทีมมีลิงก์ชวนแล้ว? เปิดลิงก์นั้นเลย ไม่ต้องสร้างใหม่"
        showMentor={viewer.isMentor}
      >
        <CreateTeamForm />
        <p className={m.nav} style={{ margin: "12px 0 0 -10px" }}>
          <Link href={loginPath("/shift-high/team", { switch: "1" })} prefetch={false}>
            {LOGIN_COPY.switchAccount.teamPage}
          </Link>
        </p>
      </ShiftHighShell>
    );
  }

  // Only for the small "use a board you already made" option.
  const boardViewer = await getViewer();
  const boards: BoardOption[] = boardViewer
    ? (await listBoards(boardViewer)).filter((b) => b.role === "owner" && b.id !== team.whiteboardId).map((b) => ({ id: b.id, title: b.title }))
    : [];

  const [ids, answers, board, shipSeed] = await Promise.all([
    memberIds(db, team.id),
    listSubmissions(db, team.id),
    team.whiteboardId
      ? db.from("whiteboards").select("id, title").eq("id", team.whiteboardId).maybeSingle().then((r) => r.data as { id: string; title: string } | null)
      : Promise.resolve(null),
    teamShipSeed(db, team.id),
  ]);
  const people = await profilesById(ids);

  return (
    <TeamView
      team={team}
      isMentor={viewer.isMentor}
      memberNames={ids.map((id) => ({ id, name: firstName(people[id]?.name), avatarUrl: people[id]?.avatarUrl ?? null }))}
      answers={answers}
      board={board}
      boards={boards}
      shipSeed={shipSeed}
    />
  );
}
