import Link from "next/link";

import m from "@/components/shift/high/map/map.module.css";
import { PlanetIcon } from "@/components/shift/high/map/PlanetIcon";
import { ShiftHighShell } from "@/components/shift/high/map/ShiftHighShell";
import { SHIP_RULE, stationByN } from "@/lib/content/shift-high";
import { finished, formatWhen, latestAnswer, type Submission, type Team } from "@/lib/shift-high/teams";

import type { BoardOption } from "./CreateTeamForm";
import { DangerToggle } from "./DangerToggle";
import s from "./team.module.css";
import { AttachBoard, EditTeam, InviteLink, LeaveTeam, MakeTeamBoard, NewInviteLink } from "./TeamControls";
import { TeamRocket } from "./TeamRocket";

const STATUS: Record<Submission["status"], string> = {
  pending: "รอพี่ตรวจ",
  approved: "ผ่าน",
  returned: "พี่ส่งกลับ",
  withdrawn: "ส่งใหม่แทนแล้ว",
};

export type TeamViewProps = {
  team: Team;
  isMentor: boolean;
  /** First names only: students are minors. */
  memberNames: { id: string; name: string; avatarUrl: string | null }[];
  answers: Submission[];
  board: { id: string; title: string } | null;
  /** The viewer's own boards, for the small "use a board you made" option. */
  boards: BoardOption[];
  shipSeed: number;
};

/**
 * The team page (PS-343), most important first: the team (its rocket and people, the invite link),
 * the one thing to do (open the board), where the ship is and what the mentor said, then the rest.
 * No data access here: the page loads it, so this can be looked at with any data.
 */
export function TeamView({ team, isMentor, memberNames, answers, board, boards, shipSeed }: TeamViewProps) {
  const station = stationByN(team.station);
  const latest = latestAnswer(answers);
  const done = finished(team, latest);
  const shown = answers.filter((a) => a.status !== "withdrawn");
  // The mentor's newest note for the station the team is at now.
  const sentBack = latest?.status === "returned" && latest.station === team.station ? latest : null;

  return (
    <ShiftHighShell tab="team" title={team.name} lead={team.project ?? "ยังไม่ได้เล่าว่าทีมทำอะไร"} showMentor={isMentor}>
      {/* 1. The team: its rocket and its people. */}
      <TeamRocket seed={shipSeed} />
      <ul className={s.members} aria-label="คนในทีม">
        {memberNames.map((p) => (
          <li key={p.id} className={s.member}>
            {p.avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img className={s.avatar} src={p.avatarUrl} alt="" />
            ) : (
              <span className={s.avatar} aria-hidden />
            )}
            {p.name}
          </li>
        ))}
      </ul>
      <InviteLink path={`/shift-high/team/join/${team.inviteToken}`} />

      {/* 2. The one thing to do: open the board. */}
      <section className={s.section} style={{ borderTop: 0 }}>
        {board ? (
          <Link className={`${m.btn} ${s.primary}`} href={`/whiteboard/${board.id}`}>
            เปิดไวท์บอร์ดทีม
          </Link>
        ) : (
          <MakeTeamBoard />
        )}
      </section>

      {/* 3. Where the ship is, and what the mentor said. */}
      <section className={s.section}>
        <div className={s.stationRow}>
          <PlanetIcon station={team.station} size={52} />
          <div>
            {done ? (
              <p className={s.station}>
                <b>ผ่านครบ 12 สถานีแล้ว</b>
              </p>
            ) : (
              <>
                <p className={s.station}>
                  <b>สถานี {team.station}</b>
                  {station && ` · ${station.question}`}
                </p>
                <p className={s.soft}>{latest?.status === "pending" && latest.station === team.station ? "ส่งคำตอบแล้ว รอพี่ตรวจ" : "ตอบบนไวท์บอร์ด แล้วกด ส่งคำตอบ"}</p>
              </>
            )}
          </div>
        </div>
        {sentBack?.note && (
          <div className={s.mentorNote}>
            <span>พี่ส่งกลับ · {formatWhen(sentBack.reviewedAt ?? sentBack.submittedAt)}</span>
            <p className={s.note}>{sentBack.note}</p>
          </div>
        )}
        {team.dangerSince && <p className={s.danger} style={{ margin: "12px 0 0" }}>ยานจอดอยู่ที่หลุมดำ พี่ๆ เห็นแล้ว</p>}
        <div className={s.row}>
          <Link className={`${m.btn} ${m.ghost} ${m.small}`} href={`/shift-high/map?station=${team.station}`}>
            ดูสถานีนี้บนแผนที่
          </Link>
        </div>
        <p className={s.soft} style={{ marginTop: 12 }}>
          {SHIP_RULE.before} {SHIP_RULE.em}
        </p>
      </section>

      {shown.length > 0 && (
        <section className={s.section}>
          <h2 className={s.h}>คำตอบที่ส่ง</h2>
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
        </section>
      )}

      <section className={s.section}>
        <h2 className={s.h}>หลุมดำ</h2>
        <DangerToggle on={Boolean(team.dangerSince)} note={team.dangerNote} />
      </section>

      <section className={s.section}>
        <details className={s.more} style={{ marginTop: 0 }}>
          <summary>ตั้งค่าทีม</summary>
          <div className={s.row}>
            <EditTeam name={team.name} project={team.project} />
          </div>
          <details className={s.more}>
            <summary>ใช้บอร์ดที่คุณสร้างไว้แล้วแทน</summary>
            <AttachBoard boards={boards} hasBoard={false} />
          </details>
          <NewInviteLink />
          <LeaveTeam />
        </details>
      </section>
    </ShiftHighShell>
  );
}
