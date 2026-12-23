import sky from "@/components/shift/high/map/sky.module.css";
import { CANVAS, StopCanvas } from "@/components/shift/high/stops/StopCanvas";
import stops from "@/components/shift/high/stops/stops.module.css";
import { TwoChecks } from "@/components/shift/high/stops/StopSheet";
import { type Stop, STOPS, STOPS_COPY } from "@/lib/content/shift-high/stops";
import type { Work } from "@/lib/shift-high/stopView";

import { BoardPicture } from "./BoardPicture";
import { StopExamples } from "./StopExamples";
import s from "./trial.module.css";

const { board: BOARD } = STOPS_COPY;
const STATE: Record<Work, string> = { empty: "ยังไม่ได้เริ่ม", working: "กำลังทำ", sent: BOARD.sent };

/** One stop, on the team's real board. Every button here opens that board; the lasso there says what answers the stop. */
export function TrialStop({ stop, boardId, work, contents, canvas }: { stop: Stop; boardId: string; work: Work; contents: unknown[]; canvas: boolean }) {
  return (
    <section className={s.panel}>
      <div className={sky.headMain}>
        <span className={sky.stationNo}>{stop.n}</span>
        <div>
          <h2 className={sky.sheetTitle}>{stop.question}</h2>
          <p className={sky.sheetMeta}>{`สถานี ${stop.n} จาก ${STOPS.length} · ${STATE[work]}`}</p>
        </div>
      </div>
      <p className={stops.doNow}>{stop.seed.now}</p>
      <form method="post" action="/shift-high/stop-trial/open">
        <button type="submit" className={s.picture} aria-label={contents.length > 0 ? "เปิดบอร์ดของทีม" : "เปิดบอร์ดของทีม ยังไม่มีใครใส่อะไร"}>
          {contents.length > 0 ? <BoardPicture boardId={boardId} elements={contents} /> : <span className={s.nothing}>ยังไม่มีใครใส่อะไร</span>}
        </button>
        <button type="submit" className={`${sky.btn} ${stops.open}`}>
          {BOARD.open[work]}
        </button>
        <p className={stops.forms}>{BOARD.forms}</p>
      </form>
      <TwoChecks stop={stop} ticked={work === "sent"} />
      {/* Starts closed: seeing examples first pulls every team towards the same shape. */}
      <details className={stops.fold}>
        <summary>คิดไม่ออก? ดูตัวอย่าง</summary>
        <StopExamples />
        {!canvas && work !== "sent" && (
          <form method="post" action="/shift-high/stop-trial/open">
            <button type="submit" name="canvas" value="1" className={`${stops.canvasOffer} ${s.offer}`}>
              <svg viewBox={`0 0 ${CANVAS.width} ${CANVAS.height}`} aria-hidden="true">
                <StopCanvas stop={stop.n} />
              </svg>
              <span>
                {BOARD.canvas}
                <small>{BOARD.canvasOptional}</small>
              </span>
            </button>
          </form>
        )}
      </details>
    </section>
  );
}

/** Who to be on the test site: two made-up teammates, so two devices can work on one board. */
export function TrialDoor() {
  return (
    <form method="post" action="/shift-high/stop-trial/enter" className={s.people}>
      <button type="submit" name="who" value="a" className={sky.btn}>
        เข้าเป็นนักเรียนสมมติ A
      </button>
      <button type="submit" name="who" value="b" className={sky.btn}>
        เข้าเป็นนักเรียนสมมติ B
      </button>
    </form>
  );
}
