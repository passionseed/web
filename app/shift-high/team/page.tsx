import type { Metadata } from "next";
import Link from "next/link";

import m from "@/components/shift/high/map/map.module.css";
import { ShiftHighShell } from "@/components/shift/high/map/ShiftHighShell";
import { CreateTeamForm, type BoardOption } from "@/components/shift/high/team/CreateTeamForm";
import { DangerToggle } from "@/components/shift/high/team/DangerToggle";
import s from "@/components/shift/high/team/team.module.css";
import { AttachBoard, EditTeam, InviteLink, LeaveTeam, MakeTeamBoard } from "@/components/shift/high/team/TeamControls";
import { SHIP_RULE, stationByN } from "@/lib/content/shift-high";
import { finished, formatWhen, latestAnswer, type Submission } from "@/lib/shift-high/teams";
import { getShiftHighViewer } from "@/lib/shift-high/viewer";
import { listSubmissions, memberIds, teamForUser } from "@/lib/supabase/shift-high-teams";
import { getViewer, listBoards, profilesById } from "@/lib/supabase/whiteboards";
import { createServiceRoleClient } from "@/utils/supabase/server";

export const metadata: Metadata = {
  title: "ทีมเรา | SHIFT High",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

const STATUS: Record<Submission["status"], string> = {
  pending: "รอพี่ตรวจ",
  approved: "ผ่าน",
  returned: "พี่ส่งกลับ",
  withdrawn: "ส่งใหม่แทนแล้ว",
};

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
      </ShiftHighShell>
    );
  }

  // Only for the small "use a board you already made" option.
  const boardViewer = await getViewer();
  const boards: BoardOption[] = boardViewer
    ? (await listBoards(boardViewer)).filter((b) => b.role === "owner" && b.id !== team.whiteboardId).map((b) => ({ id: b.id, title: b.title }))
    : [];

  const [ids, answers, board] = await Promise.all([
    memberIds(db, team.id),
    listSubmissions(db, team.id),
    team.whiteboardId
      ? db.from("whiteboards").select("id, title").eq("id", team.whiteboardId).maybeSingle().then((r) => r.data as { id: string; title: string } | null)
      : Promise.resolve(null),
  ]);
  const people = await profilesById(ids);
  const station = stationByN(team.station);
  const latest = latestAnswer(answers);
  const done = finished(team, latest);
  const shown = answers.filter((a) => a.status !== "withdrawn");

  return (
    <ShiftHighShell tab="team" title={team.name} lead={team.project ?? "ยังไม่ได้เล่าว่าทีมทำอะไร"} showMentor={viewer.isMentor}>
      <section className={s.section}>
        <h2 className={s.h}>ยานของทีม</h2>
        <p className={s.station}>
          {done ? (
            <b>ผ่านครบ 12 สถานีแล้ว</b>
          ) : (
            <>
              อยู่ <b>สถานี {team.station}</b>
              {station && ` · ${station.question}`}
            </>
          )}
        </p>
        <p className={s.soft}>
          {SHIP_RULE.before} {SHIP_RULE.em}
        </p>
        <div className={s.row}>
          {board && (
            <Link className={`${m.btn} ${m.small}`} href={`/whiteboard/${board.id}`}>
              เปิดบอร์ดเพื่อส่งคำตอบ
            </Link>
          )}
          <Link className={`${m.btn} ${m.ghost} ${m.small}`} href="/shift-high/map">
            ดูบนแผนที่
          </Link>
        </div>
      </section>

      <section className={s.section}>
        <h2 className={s.h}>คำตอบที่ส่ง</h2>
        {shown.length === 0 ? (
          <p className={s.soft}>ยังไม่ได้ส่ง บนบอร์ดกด ส่งคำตอบ แล้ววาดวงล้อมคำตอบ</p>
        ) : (
          <ul className={s.answers}>
            {shown.map((a) => (
              <li key={a.id} className={s.answer}>
                <span className={s.status} data-status={a.status}>
                  {STATUS[a.status]}
                </span>
                สถานี {a.station} <span className={s.soft}>· {formatWhen(a.submittedAt)}</span>
                {a.note && <p className={s.note}>{a.note}</p>}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className={s.section}>
        <h2 className={s.h}>คนในทีม</h2>
        <ul className={s.members}>
          {ids.map((id) => (
            <li key={id} className={s.member}>
              {people[id]?.avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img className={s.avatar} src={people[id].avatarUrl!} alt="" />
              ) : (
                <span className={s.avatar} aria-hidden />
              )}
              {firstName(people[id]?.name)}
            </li>
          ))}
        </ul>
        <InviteLink path={`/shift-high/team/join/${team.inviteToken}`} />
        <p className={s.soft}>เพื่อนกดลิงก์ ล็อกอิน แล้วเข้าทีมและวาดบนบอร์ดทีมได้เลย</p>
      </section>

      <section className={s.section}>
        <h2 className={s.h}>หลุมดำ</h2>
        <DangerToggle on={Boolean(team.dangerSince)} note={team.dangerNote} />
      </section>

      <section className={s.section}>
        <h2 className={s.h}>ไวท์บอร์ดของทีม</h2>
        {board ? (
          <div className={s.row}>
            <Link className={`${m.btn} ${m.small}`} href={`/whiteboard/${board.id}`}>
              เปิด {board.title}
            </Link>
          </div>
        ) : (
          <MakeTeamBoard />
        )}
        <details className={s.more}>
          <summary>หรือใช้บอร์ดที่คุณสร้างไว้แล้วแทน</summary>
          <AttachBoard boards={boards} hasBoard={false} />
        </details>
      </section>

      <section className={s.section}>
        <div className={s.row}>
          <EditTeam name={team.name} project={team.project} />
        </div>
        <LeaveTeam />
      </section>
    </ShiftHighShell>
  );
}
