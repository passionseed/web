import s from "@/components/shift/high/loop/loop.module.css";
import { STOP_GUIDES } from "@/lib/content/shift-high/stop-guide";
import { STOPS } from "@/lib/content/shift-high/stops";

/** The stop's 2 checks, and how to tell each one from what only looks like it. DRAFT */
export function StopChecks({ stop }: { stop: number }) {
  return STOPS[stop - 1].checks.map((check, i) => {
    const { seen, notYet } = STOP_GUIDES[stop].guide[i];
    return (
      <div key={check} className={s.check}>
        <h3>{check}</h3>
        <dl>
          <div>
            <dt>ผ่าน</dt>
            <dd>{seen}</dd>
          </div>
          <div>
            <dt>ยังไม่ถึง</dt>
            <dd>{notYet}</dd>
          </div>
        </dl>
      </div>
    );
  });
}
