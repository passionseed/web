import type { Metadata } from "next";
import Link from "next/link";

import m from "@/components/shift/high/map/map.module.css";
import { ShiftHighShell } from "@/components/shift/high/map/ShiftHighShell";
import { Rocket } from "@/components/request-for-winners/theme-test/Rocket";
import { Crew } from "@/components/shift/high/team/Crew";
import { Flight } from "@/components/shift/high/team/Flight";
import { JoinTeamButton } from "@/components/shift/high/team/JoinTeamButton";
import s from "@/components/shift/high/team/team.module.css";
import { rocketColors } from "@/lib/shift-high/rocket";
import { firstName } from "@/lib/shift-high/teamPage";
import { isInviteToken } from "@/lib/shift-high/teams";
import { getShiftHighViewer } from "@/lib/shift-high/viewer";
import { memberIds, teamByToken, teamForUser, teamShipSeed } from "@/lib/supabase/shift-high-teams";
import { profilesById } from "@/lib/supabase/whiteboards";
import { createServiceRoleClient } from "@/utils/supabase/server";

export const metadata: Metadata = {
  title: "เข้าทีม | SHIFT High",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

/**
 * A team's invite link. Everyone joins with their own PassionSeed account: signed out, the
 * page sends them to log in (or sign up with Google or Discord) and back here. Nothing about
 * the team shows before that except its name.
 */
export default async function Page({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const here = `/shift-high/team/join/${token}`;
  const db = createServiceRoleClient();
  const team = isInviteToken(token) ? await teamByToken(db, token) : null;

  if (!team) {
    return (
      <ShiftHighShell tab="team" title="ลิงก์นี้ใช้ไม่ได้" lead="ขอลิงก์ใหม่จากเพื่อนในทีม" showMentor={false}>
        <Link className={m.btn} href="/shift-high/team">
          ไปหน้าทีม
        </Link>
      </ShiftHighShell>
    );
  }

  const viewer = await getShiftHighViewer();
  if (!viewer) {
    return (
      <ShiftHighShell tab="team" title={`เข้าทีม ${team.name}`} lead="ล็อกอินหรือสมัครด้วย Google หรือ Discord ก่อน แล้วจะกลับมาที่หน้านี้" showMentor={false}>
        <Link className={m.btn} href={`/login?next=${encodeURIComponent(here)}`}>
          ล็อกอินเพื่อเข้าทีม
        </Link>
      </ShiftHighShell>
    );
  }

  const mine = await teamForUser(db, viewer.userId);
  if (mine) {
    const same = mine.id === team.id;
    return (
      <ShiftHighShell
        tab="team"
        title={same ? `คุณอยู่ทีม ${team.name} แล้ว` : `คุณอยู่ทีม ${mine.name}`}
        lead={same ? "ไปดูหน้าทีมได้เลย" : "อยู่ได้ทีละทีม ถ้าจะย้าย ออกจากทีมเดิมในหน้าทีมก่อน แล้วเปิดลิงก์นี้อีกครั้ง"}
        showMentor={viewer.isMentor}
      >
        <Link className={m.btn} href="/shift-high/team">
          ไปหน้าทีม
        </Link>
      </ShiftHighShell>
    );
  }

  // Signed in and holding the invite link: show who they are about to join, first names only.
  const [ids, seed] = await Promise.all([memberIds(db, team.id), teamShipSeed(db, team.id)]);
  const people = await profilesById(ids);

  return (
    <ShiftHighShell tab="team" title={`เข้าทีม ${team.name}`} lead={team.project ?? "เพื่อนชวนเข้าทีม"} showMentor={viewer.isMentor}>
      <Flight station={team.station}>
        <Rocket className={s.rocket} design={rocketColors(seed)} idPrefix="join-rocket" />
      </Flight>
      <JoinTeamButton token={token} />
      <p className={s.soft} style={{ margin: "8px 0 24px" }}>
        เข้าแล้ววาดบนบอร์ดทีมได้เลย
      </p>
      <h2 className={s.h}>คนในทีม</h2>
      <Crew people={ids.map((id) => ({ id, name: firstName(people[id]?.name), avatarUrl: people[id]?.avatarUrl ?? null }))} />
    </ShiftHighShell>
  );
}
