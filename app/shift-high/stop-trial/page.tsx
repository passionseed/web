import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { ShiftHighShell } from "@/components/shift/high/map/ShiftHighShell";
import { TrialDoor, TrialStop } from "@/components/shift/high/stop-trial/TrialStop";
import s from "@/components/shift/high/stop-trial/trial.module.css";
import { STOPS } from "@/lib/content/shift-high/stops";
import { type BoardElement, hasCanvas, teamWork } from "@/lib/shift-high/stopCanvas";
import { stopTrialOn, TRIAL_STATION, TRIAL_STOP } from "@/lib/shift-high/stopTrial";
import type { Work } from "@/lib/shift-high/stopView";
import { getSubmission, listSubmissions, teamForUser } from "@/lib/supabase/shift-high-teams";
import { getViewer, loadBoard, roleFor } from "@/lib/supabase/whiteboards";
import { createServiceRoleClient } from "@/utils/supabase/server";

export const metadata: Metadata = {
  title: "ลองสถานี 3 บนบอร์ดจริง | SHIFT High",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

/**
 * Stop 3 on a real whiteboard, for made-up students on the trial site only (PS-343).
 * docs/features/shift-high-stop-trial.md. Thai is a DRAFT for Big.
 */
export default async function Page() {
  if (!stopTrialOn()) notFound();
  const viewer = await getViewer();
  const db = createServiceRoleClient();
  const team = viewer && (await teamForUser(db, viewer.id));
  const role = viewer && team?.whiteboardId ? await roleFor(team.whiteboardId, viewer) : null;
  const board = viewer && team?.whiteboardId && role ? await loadBoard(team.whiteboardId, viewer, role) : null;

  if (!viewer || !team || !board) {
    return (
      <ShiftHighShell tab="team" title="ลองสถานี 3 บนบอร์ดจริง" lead="เว็บทดลอง ไม่มีข้อมูลนักเรียนจริง เปิดสองเครื่อง เข้าคนละคน แล้วทำบนบอร์ดเดียวกันได้เลย" showMentor={false}>
        <TrialDoor />
      </ShiftHighShell>
    );
  }

  const stop = STOPS[TRIAL_STOP - 1];
  const elements = board.elements as BoardElement[];
  const answers = await listSubmissions(db, team.id, 10);
  const sent = answers.find((a) => a.station === TRIAL_STATION && (a.status === "pending" || a.status === "approved"));
  const answer = sent && (await getSubmission(db, sent.id));
  // Once sent, the picture is exactly what the team circled. Before that, it is their whole board.
  const mine = teamWork(elements);
  let work: Work = mine.length > 0 ? "working" : "empty";
  if (answer) work = "sent";
  const shown = answer?.elements ?? (mine.length > 0 ? elements.filter((el) => !el.isDeleted) : []);
  const other = viewer.name.endsWith("A") ? "b" : "a";

  return (
    <ShiftHighShell tab="team" title={team.name} lead="เว็บทดลอง บอร์ดของจริง ข้อมูลสมมติ" showMentor={false}>
      <div className={s.who}>
        {`ตอนนี้เป็น ${viewer.name}`}
        <form method="post" action="/shift-high/stop-trial/enter">
          <button type="submit" name="who" value={other}>{`เปลี่ยนเป็น ${other.toUpperCase()}`}</button>
        </form>
      </div>
      <TrialStop stop={stop} boardId={board.id} work={work} contents={shown} canvas={hasCanvas(elements, stop.n)} />
    </ShiftHighShell>
  );
}
