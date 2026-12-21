import type { Metadata } from "next";
import Link from "next/link";

import m from "@/components/shift/high/map/map.module.css";
import { ShiftHighShell } from "@/components/shift/high/map/ShiftHighShell";
import { JoinTeamButton } from "@/components/shift/high/team/JoinTeamButton";
import { isInviteToken } from "@/lib/shift-high/teams";
import { getShiftHighViewer } from "@/lib/shift-high/viewer";
import { teamByToken, teamForUser } from "@/lib/supabase/shift-high-teams";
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

  return (
    <ShiftHighShell tab="team" title={`เข้าทีม ${team.name}`} lead={team.project ?? "เพื่อนชวนเข้าทีม"} showMentor={viewer.isMentor}>
      <JoinTeamButton token={token} />
    </ShiftHighShell>
  );
}
