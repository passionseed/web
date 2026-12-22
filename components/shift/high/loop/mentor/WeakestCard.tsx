import { FOUNDATION_COPY, LEVEL_COPY } from "@/lib/content/shift-high/blocks";
import type { Foundation } from "@/lib/shift-high/foundation";
import { dayLabel, type Reaction } from "@/lib/shift-high/loop";

import c from "./mentor.module.css";
import type { Weakest } from "./weakest";

// DRAFT Thai, all of it, until Big rewrites it.
const REACTION: Partial<Record<Reaction, string>> = { lukewarm: "คนลองแล้วยังเฉยๆ", bad: "คนลองแล้วไม่ชอบ" };

/** The first thing on the brief: the weakest block, what the team points at, and what to ask. */
export function WeakestCard({ weakest, foundation }: { weakest: Weakest; foundation: Foundation }) {
  const { block, poor } = weakest;
  const { level, evidence, verdict } = foundation[block.id];
  return (
    <section className={c.card} aria-labelledby="weakest-title">
      <h2 id="weakest-title">{`เสี่ยงสุดตอนนี้: ${block.name}`}</h2>
      <p className={c.level}>{`${LEVEL_COPY[level].label} (${LEVEL_COPY[level].means})`}</p>
      <dl>
        <div>
          <dt>หลักฐานที่ทีมให้</dt>
          <dd className={c.evidence}>{evidence?.text ?? "ยังไม่มีหลักฐาน"}</dd>
        </div>
        {verdict?.kind === "questioned" && (
          <div>
            <dt>{FOUNDATION_COPY.questioned}</dt>
            <dd>{`${verdict.why} (${verdict.mentor})`}</dd>
          </div>
        )}
        <div>
          <dt>ฐานข้อนี้อ่อนมักเป็นแบบนี้</dt>
          <dd>{block.weak}</dd>
        </div>
        <div>
          <dt>ลองถามทีม</dt>
          <dd className={c.ask}>{block.ask}</dd>
        </div>
      </dl>
      {poor && (
        <div className={c.trace}>
          <p>{`${REACTION[poor.send.reaction]} (${dayLabel(poor.send.at)}) ไล่จากของที่สร้างลงไปหาฐาน`}</p>
          <ol aria-label="ไล่จากของที่สร้างลงไปหาฐาน">
            {poor.path.map((step) => (
              <li key={step.id} aria-current={step.id === block.id ? "true" : undefined}>
                {step.name}
              </li>
            ))}
          </ol>
        </div>
      )}
    </section>
  );
}
