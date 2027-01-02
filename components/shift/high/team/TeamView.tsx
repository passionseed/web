import Link from "next/link";

import m from "@/components/shift/high/map/map.module.css";
import { ShiftHighShell } from "@/components/shift/high/map/ShiftHighShell";
import { stationByN } from "@/lib/content/shift-high";
import { teamNow } from "@/lib/shift-high/teamPage";
import { finished, formatWhen, latestAnswer, MAX_MEMBERS, type Submission, type Team } from "@/lib/shift-high/teams";

import type { BoardOption } from "./CreateTeamForm";
import { Crew, type CrewMember } from "./Crew";
import { DangerToggle } from "./DangerToggle";
import { Flight, Route } from "./Flight";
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
  memberNames: CrewMember[];
  answers: Submission[];
  board: { id: string; title: string } | null;
  /** The viewer's own boards, for the small "use a board you made" option. */
  boards: BoardOption[];
  shipSeed: number;
};

/**
 * The team page (PS-343): the ship on its way to its planet, the 12 stations, then the one thing to do
 * now (lib/shift-high/teamPage.ts) and what passing takes. People, the black hole and old answers follow.
 * No data access here: the page loads it, so this can be looked at with any data.
 */
export function TeamView({ team, isMentor, memberNames, answers, board, boards, shipSeed }: TeamViewProps) {
  const now = teamNow(team, memberNames.length, answers);
  const station = stationByN(now.target);
  const done = finished(team, latestAnswer(answers));
  const danger = Boolean(team.dangerSince);
  // The note the page already shows in full at the top is not repeated in the list.
  const shown = answers.filter((a) => a.status !== "withdrawn" && a.id !== now.sentBack?.id);
  const alone = now.state === "alone";

  const crew = (
    <section className={s.section}>
      <h2 className={s.h}>คนในทีม</h2>
      <Crew people={memberNames} />
      {memberNames.length < MAX_MEMBERS && <InviteLink path={`/shift-high/team/join/${team.inviteToken}`} main={alone} />}
    </section>
  );
  const hole = (
    <section className={s.section}>
      <h2 className={s.h}>หลุมดำ</h2>
      <DangerToggle on={danger} note={team.dangerNote} />
    </section>
  );

  return (
    <ShiftHighShell tab="team" title={team.name} lead={team.project ?? "ยังไม่ได้เล่าว่าทีมทำอะไร"} showMentor={isMentor}>
      <Flight station={team.station} danger={danger}>
        <TeamRocket seed={shipSeed} />
      </Flight>
      <Route station={team.station} done={done} />

      <div className={s.columns}>
        <div>
          {danger && hole}
          {alone && crew}

          {/* The one thing to do now. */}
          <section className={s.section}>
            {done ? (
              <h2 className={s.question}>ผ่านครบ 12 สถานีแล้ว</h2>
            ) : (
              <>
                {now.state === "waiting" && (
                  <p className={s.waiting}>
                    <b>สถานี {team.station}</b> ส่งคำตอบแล้ว รอพี่ตรวจ
                  </p>
                )}
                <p className={s.station}>
                  <b>สถานี {now.target}</b>
                  {now.target > team.station && <span className={s.soft}> ทำล่วงหน้าได้ระหว่างรอพี่ตรวจ</span>}
                </p>
                <h2 className={s.question}>{station?.question}</h2>
              </>
            )}
            {now.sentBack?.note && (
              <div className={s.mentorNote}>
                <span>พี่ส่งกลับ · {formatWhen(now.sentBack.reviewedAt ?? now.sentBack.submittedAt)}</span>
                <p className={s.note}>{now.sentBack.note}</p>
              </div>
            )}
            <div className={s.act}>
              {board ? (
                <Link className={`${m.btn} ${s.primary} ${alone ? m.ghost : ""}`} href={`/whiteboard/${board.id}`}>
                  เปิดไวท์บอร์ดทีม
                </Link>
              ) : (
                <MakeTeamBoard />
              )}
              {!done && <p className={s.soft}>ตอบบนไวท์บอร์ด แล้วกด ส่งคำตอบ</p>}
            </div>
            {!done && station && (
              <>
                <h3 className={s.passHead}>ผ่านสถานีนี้เมื่อ</h3>
                <ul className={s.pass}>
                  {station.cleared.map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ul>
                <Link className={s.textLink} href={`/shift-high/map?station=${now.target}`}>
                  ดูสถานีนี้บนแผนที่
                </Link>
              </>
            )}
          </section>
        </div>

        <div>
          {!alone && crew}
          {!danger && hole}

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
        </div>
      </div>
    </ShiftHighShell>
  );
}
