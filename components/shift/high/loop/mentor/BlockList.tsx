import s from "@/components/shift/high/loop/loop.module.css";
import { FOUNDATION_COPY, LEVEL_COPY, REACTION_COPY } from "@/lib/content/shift-high/blocks";
import { reached } from "@/lib/shift-high/foundation";
import { type LoopTeam, outcomeOf, weakPoint } from "@/lib/shift-high/loop";

import c from "./mentor.module.css";

/** Every block the team stands on, roots first, one row each. */
export function BlockList({ team }: { team: LoopTeam }) {
  const { block: suggested } = weakPoint(team);
  const picked = team.focus?.by === "note" && team.focus.block === suggested.id;
  return (
    <section className={s.step}>
      {/* DRAFT */}
      <h2>แต่ละเรื่อง ทีมรู้มาจากไหน</h2>
      <p className={s.soft}>รู้จากไหน คือหลักฐานแน่นแค่ไหน ทีมเลือกเอง ไม่ได้แปลว่าผลออกมาดี</p>
      <ol className={c.blocks}>
        {reached(team.stop).map((block) => {
          const { level, evidence, verdict } = team.foundation[block.id];
          const outcome = outcomeOf(team, block);
          return (
            <li key={block.id}>
              <p className={c.blockName}>
                <b>{block.name}</b>
              </p>
              <dl className={c.facts}>
                <div>
                  <dt>รู้จาก</dt>
                  <dd>{LEVEL_COPY[level].label}</dd>
                </div>
                {outcome && (
                  <div>
                    <dt>ผลที่ออกมา</dt>
                    <dd>{REACTION_COPY[outcome]}</dd>
                  </div>
                )}
              </dl>
              <p>{evidence?.text ?? "ยังไม่มีหลักฐาน"}</p>
              {verdict && (
                <p className={s.soft}>
                  {`${FOUNDATION_COPY[verdict.kind]} (${verdict.mentor})`}
                  {verdict.why && `: ${verdict.why}`}
                </p>
              )}
            </li>
          );
        })}
      </ol>
      {/* One quiet line: it reads only the levels, so it can point at the wrong block. */}
      <p className={s.soft}>
        {picked ? `พี่คนก่อนเลือกให้เช็ก: ${suggested.name}` : `ถ้ายังไม่รู้จะเริ่มตรงไหน ลองดู ${suggested.name} เลือกจากระดับที่ทีมให้ตัวเอง จึงผิดได้`}
      </p>
    </section>
  );
}
