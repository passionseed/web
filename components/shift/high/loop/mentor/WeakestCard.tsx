import { FOUNDATION_COPY, LEVEL_COPY } from "@/lib/content/shift-high/blocks";
import { lastSend, type LoopTeam, type Reaction, weakPoint } from "@/lib/shift-high/loop";

import c from "./mentor.module.css";

// DRAFT Thai, all of it, until Big rewrites it.
const REACTION: Partial<Record<Reaction, string>> = { lukewarm: "คนลองแล้วยังเฉยๆ", bad: "คนลองแล้วไม่ชอบ" };

/**
 * The first thing on the brief. Facts before the pointer: what happened when people tried it, then the
 * block with the least under it and what the team says about it. It suggests where to look and never
 * says what the answer is.
 */
export function WeakestCard({ team }: { team: LoopTeam }) {
  const { block, path } = weakPoint(team);
  const { level, evidence, verdict } = team.foundation[block.id];
  const send = lastSend(team);
  const tried = team.foundation.used.evidence;
  return (
    <section className={c.card} aria-labelledby="weakest-title">
      {send && path && (
        <div className={c.happened}>
          <p>{REACTION[send.reaction]}</p>
          {tried && <p>{tried.text}</p>}
          <p>{send.changed}</p>
        </div>
      )}
      <h2 id="weakest-title">{`น่าเช็กก่อน: ${block.name}`}</h2>
      <p className={c.level}>{`${LEVEL_COPY[level].label} (${LEVEL_COPY[level].means})`}</p>
      <dl>
        <div>
          <dt>ทีมบอกว่า</dt>
          <dd className={c.evidence}>{evidence?.text ?? "ยังไม่ได้บอกอะไร"}</dd>
        </div>
        {verdict?.kind === "questioned" && (
          <div>
            <dt>{FOUNDATION_COPY.questioned}</dt>
            <dd>{`${verdict.why} (${verdict.mentor})`}</dd>
          </div>
        )}
        <div>
          <dt>คำถามที่ใช้เปิดได้</dt>
          <dd>{block.ask}</dd>
        </div>
      </dl>
    </section>
  );
}
