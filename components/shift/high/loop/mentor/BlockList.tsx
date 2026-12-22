import s from "@/components/shift/high/loop/loop.module.css";
import { FOUNDATION_COPY, LEVEL_COPY, type BlockId } from "@/lib/content/shift-high/blocks";
import { reached } from "@/lib/shift-high/foundation";
import { lastSend, type LoopTeam, poorReaction } from "@/lib/shift-high/loop";

import c from "./mentor.module.css";

/** Every block the team stands on, roots first, one row each. */
export function BlockList({ team, weakest }: { team: LoopTeam; weakest: BlockId }) {
  const poor = poorReaction(lastSend(team)?.reaction);
  return (
    <section className={s.step}>
      {/* DRAFT */}
      <h2>แต่ละเรื่อง ทีมรู้มาจากไหน</h2>
      <ol className={c.blocks}>
        {reached(team.stop).map((block) => {
          const { level, evidence, verdict } = team.foundation[block.id];
          return (
            <li key={block.id} data-weakest={block.id === weakest ? "true" : undefined}>
              <p className={c.blockName}>
                <b>{block.name}</b>
                <span>{LEVEL_COPY[level].label}</span>
              </p>
              <p>{evidence?.text ?? "ยังไม่มีหลักฐาน"}</p>
              {/* The level says how sure the evidence is, not that it went well. */}
              {block.id === "used" && poor && <p className={s.soft}>เห็นจริงว่าคนลองแล้วยังไม่ติดใจ</p>}
              {verdict && <p className={s.soft}>{`${FOUNDATION_COPY[verdict.kind]} (${verdict.mentor})`}</p>}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
