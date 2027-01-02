import { type LoopTeam, shortDay } from "@/lib/shift-high/loop";

import c from "./mentor.module.css";

/**
 * Who the team said it is for, in every answer, oldest first and in its own words. Only laid side by
 * side: whether they agree is the mentor's call, and the page never says.
 */
export function WhoFor({ team }: { team: LoopTeam }) {
  return (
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
  );
}
