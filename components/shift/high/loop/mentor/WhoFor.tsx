import s from "@/components/shift/high/loop/loop.module.css";
import { type LoopTeam, shortDay } from "@/lib/shift-high/loop";

import c from "./mentor.module.css";

/**
 * Who the team said it is for, in every answer, oldest first and in its own words. Only laid side by
 * side: whether they agree is the mentor's call, and the page never says. DRAFT.
 */
export function WhoFor({ team }: { team: LoopTeam }) {
  if (team.sends.length === 0) return null;
  return (
    <section className={s.step}>
      <h2>ทีมบอกว่าทำให้ใคร</h2>
      <p className={s.soft}>คำของทีมในแต่ละคำตอบ เรียงตามวันที่ส่ง</p>
      <dl className={c.who}>
        {team.sends.map((send) => (
          <div key={send.at}>
            <dt>
              {`สถานี ${send.stop}`}
              <span>{shortDay(send.at)}</span>
            </dt>
            <dd>{send.forWho}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
