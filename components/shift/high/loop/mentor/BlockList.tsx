import s from "@/components/shift/high/loop/loop.module.css";
import { FOUNDATION_COPY, LEVEL_COPY, type BlockId } from "@/lib/content/shift-high/blocks";
import { type Foundation, reached } from "@/lib/shift-high/foundation";

import c from "./mentor.module.css";

/** Every block the team stands on, roots first, one row each. */
export function BlockList({ foundation, stop, weakest }: { foundation: Foundation; stop: number; weakest: BlockId }) {
  return (
    <section className={s.step}>
      {/* DRAFT */}
      <h2>ฐานที่ทีมเดินถึงแล้ว</h2>
      <ol className={c.blocks}>
        {reached(stop).map((block) => {
          const { level, evidence, verdict } = foundation[block.id];
          return (
            <li key={block.id} data-weakest={block.id === weakest ? "true" : undefined}>
              <p className={c.blockName}>
                <b>{block.name}</b>
                <span>{LEVEL_COPY[level].label}</span>
              </p>
              <p>{evidence?.text ?? "ยังไม่มีหลักฐาน"}</p>
              {verdict && <p className={s.soft}>{`${FOUNDATION_COPY[verdict.kind]} (${verdict.mentor})`}</p>}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
