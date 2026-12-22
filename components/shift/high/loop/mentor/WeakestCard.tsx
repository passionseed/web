import { FOUNDATION_COPY, LEVEL_COPY } from "@/lib/content/shift-high/blocks";
import { dayLabel, lastSend, type LoopTeam, type Reaction, weakPoint } from "@/lib/shift-high/loop";

import c from "./mentor.module.css";

// DRAFT Thai, all of it, until Big rewrites it.
const REACTION: Partial<Record<Reaction, string>> = { lukewarm: "คนลองแล้วยังเฉยๆ", bad: "คนลองแล้วไม่ชอบ" };

/** The first thing on the brief: the weakest block, what the team points at, and what to ask. */
export function WeakestCard({ team }: { team: LoopTeam }) {
  const { block, path } = weakPoint(team);
  const send = lastSend(team);
  const { level, evidence, verdict } = team.foundation[block.id];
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
      {send && path && (
        <div className={c.trace}>
          <p>{`${REACTION[send.reaction]} (${dayLabel(send.at)}) ไล่จากของที่สร้างลงไปหาฐาน`}</p>
          <ol aria-label="ไล่จากของที่สร้างลงไปหาฐาน">
            {path.map((step) => (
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
