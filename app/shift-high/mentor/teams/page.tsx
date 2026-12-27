import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { ShiftHighShell } from "@/components/shift/high/map/ShiftHighShell";
import { AnswerPreview } from "@/components/shift/high/team/AnswerPreview";
import { ReviewForm } from "@/components/shift/high/team/ReviewForm";
import s from "@/components/shift/high/team/team.module.css";
import { ClearDanger, StationPicker } from "@/components/shift/high/team/TeamRowControls";
import { stationByN } from "@/lib/content/shift-high";
import { answerText, formatWhen } from "@/lib/shift-high/teams";
import { getShiftHighViewer } from "@/lib/shift-high/viewer";
import { listTeams, pendingQueue } from "@/lib/supabase/shift-high-teams";
import { profilesById } from "@/lib/supabase/whiteboards";
import { createServiceRoleClient } from "@/utils/supabase/server";

export const metadata: Metadata = {
  title: "ตรวจคำตอบ | SHIFT High",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

/**
 * Mentors (PS-343): teams in the black hole first, then answers waiting for review (oldest
 * first), then every team with its station. Approving moves a team's ship one station on.
 */
export default async function Page() {
  const viewer = await getShiftHighViewer();
  if (!viewer) redirect("/login?next=/shift-high/mentor/teams");
  if (!viewer.isMentor) redirect("/shift-high/team");

  const db = createServiceRoleClient();
  const [teams, queue] = await Promise.all([listTeams(db), pendingQueue(db, 20)]);
  const teamById = new Map(teams.map((t) => [t.id, t]));
  const senders = await profilesById([...new Set(queue.flatMap((q) => (q.submittedBy ? [q.submittedBy] : [])))]);
  const stuck = teams.filter((t) => t.dangerSince).sort((a, b) => a.dangerSince!.localeCompare(b.dangerSince!));

  return (
    <ShiftHighShell
      tab="mentor-teams"
      title="ตรวจคำตอบ"
      lead="ผ่านเมื่อคำตอบครบตามที่สถานีถาม ส่งกลับพร้อมโน้ตที่ถามแทนบอก ทั้งทีมเห็นโน้ต"
      showMentor
    >
      {stuck.length > 0 && (
        <section className={s.section}>
          <h2 className={s.h}>
            <span className={s.danger}>หลุมดำ</span> {stuck.length} ทีม
          </h2>
          <ul className={s.queue}>
            {stuck.map((t) => (
              <li key={t.id} className={s.item}>
                <div className={s.hole}>
                  <span className={s.holeArt} aria-hidden />
                  <div>
                    <b>{t.name}</b> <span className={s.soft}>· สถานี {t.station} · จอดตั้งแต่ {formatWhen(t.dangerSince!)}</span>
                    {t.dangerNote && <p className={s.note}>{t.dangerNote}</p>}
                    <div className={s.row}>
                      {t.whiteboardId && (
                        <Link className={`${s.soft}`} href={`/whiteboard/${t.whiteboardId}`}>
                          เปิดบอร์ดทีม
                        </Link>
                      )}
                      <ClearDanger teamId={t.id} />
                    </div>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className={s.section}>
        <h2 className={s.h}>รอตรวจ {queue.length > 0 ? `${queue.length} คำตอบ` : ""}</h2>
        {queue.length === 0 ? (
          <p className={s.soft}>ยังไม่มีคำตอบรอตรวจ</p>
        ) : (
          <ul className={s.queue}>
            {queue.map((q) => {
              const team = teamById.get(q.teamId);
              const station = stationByN(q.station);
              const text = answerText(q.elements);
              return (
                <li key={q.id} className={s.item}>
                  <div>
                    <b>{team?.name ?? "ทีม"}</b>{" "}
                    {(q.attempt ?? 1) > 1 && <span className={s.status} data-status="pending">อัปเดตแล้ว · ส่งครั้งที่ {q.attempt}</span>}
                    <span className={s.soft}>
                      · สถานี {q.station}
                      {station && ` ${station.name}: ${station.question}`} · ส่งโดย {(q.submittedBy && senders[q.submittedBy]?.name) || "คนในทีม"}{" "}
                      {(q.attempt ?? 1) > 1 ? `อัปเดต ${formatWhen(q.submittedAt)}` : formatWhen(q.submittedAt)}
                    </span>
                  </div>
                  {team?.project && <p className={s.soft} style={{ margin: 0 }}>{team.project}</p>}
                  {station && (
                    <ul className={s.cleared} aria-label="ผ่านสถานีนี้เมื่อ">
                      {station.cleared.map((line) => (
                        <li key={line}>{line}</li>
                      ))}
                    </ul>
                  )}
                  <AnswerPreview submissionId={q.id} elements={q.elements} label={text || `คำตอบสถานี ${q.station}`} />
                  {q.whiteboardId && (
                    <Link className={s.soft} href={`/whiteboard/${q.whiteboardId}?focus=${encodeURIComponent(String((q.elements[0] as { id?: string })?.id ?? ""))}`}>
                      ดูบนบอร์ดทีม
                    </Link>
                  )}
                  <ReviewForm submissionId={q.id} />
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className={s.section}>
        <h2 className={s.h}>ทุกทีม {teams.length}</h2>
        {teams.length === 0 ? (
          <p className={s.soft}>ยังไม่มีทีม นักเรียนสร้างทีมได้ที่ passionseed.org/shift-high/team</p>
        ) : (
          <table className={s.table}>
            <thead>
              <tr>
                <th>ทีม</th>
                <th>คน</th>
                <th>สถานี</th>
                <th>บอร์ด</th>
              </tr>
            </thead>
            <tbody>
              {teams.map((t) => (
                <tr key={t.id}>
                  <td>
                    {t.name}
                    {t.dangerSince && <span className={s.danger}> · หลุมดำ</span>}
                    {t.project && <div className={s.soft}>{t.project}</div>}
                  </td>
                  <td>{t.memberCount}</td>
                  <td style={{ minWidth: 180 }}>
                    <StationPicker teamId={t.id} station={t.station} />
                  </td>
                  <td>{t.whiteboardId ? <Link href={`/whiteboard/${t.whiteboardId}`}>เปิด</Link> : <span className={s.soft}>ยังไม่ผูก</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </ShiftHighShell>
  );
}
