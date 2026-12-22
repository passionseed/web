import s from "@/components/shift/high/loop/loop.module.css";
import { FOUNDATION_COPY, LEVEL_COPY, REACTION_COPY } from "@/lib/content/shift-high/blocks";
import { reached } from "@/lib/shift-high/foundation";
import { lastSend, type LoopTeam, poorReaction, weakPoint } from "@/lib/shift-high/loop";

import c from "./mentor.module.css";

/** Every block the team stands on, roots first, one row each. */
export function BlockList({ team }: { team: LoopTeam }) {
  const send = lastSend(team);
  const poor = poorReaction(send?.reaction);
  const { block: suggested } = weakPoint(team);
  const picked = team.focus?.by === "note" && team.focus.block === suggested.id;
  return (
    <section className={s.step}>
      {/* DRAFT */}
      <h2>แต่ละเรื่อง ทีมรู้มาจากไหน</h2>
      <p className={s.soft}>คำทางขวาคือระดับที่ทีมเลือกเอง</p>
      <ol className={c.blocks}>
        {reached(team.stop).map((block) => {
          const { level, evidence, verdict } = team.foundation[block.id];
          return (
            <li key={block.id}>
              <p className={c.blockName}>
                <b>{block.name}</b>
                <span>{LEVEL_COPY[level].label}</span>
              </p>
              <p>{evidence?.text ?? "ยังไม่มีหลักฐาน"}</p>
              {/* The level says how sure the evidence is, not that it went well. */}
              {block.id === "used" && poor && send && <p className={s.soft}>{`ทีมเลือกว่าคนที่ลอง: ${REACTION_COPY[send.reaction]}`}</p>}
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
