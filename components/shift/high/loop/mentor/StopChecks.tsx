import s from "@/components/shift/high/loop/loop.module.css";
import { STOP_GUIDES } from "@/lib/content/shift-high/stop-guide";
import { STOPS } from "@/lib/content/shift-high/stops";

/** The stop's 2 checks in view; how to judge each one is folded, it is only reference. */
export function StopChecks({ stop }: { stop: number }) {
  return (
    <section className={s.step}>
      {/* DRAFT */}
      <h2>{`ดู 2 ข้อของสถานี ${stop}: ${STOPS[stop - 1].question}`}</h2>
      {STOPS[stop - 1].checks.map((check, i) => {
        const guide = STOP_GUIDES[stop].guide[i];
        return (
          <div key={check} className={s.check}>
            <h3>{check}</h3>
            <details className={s.more}>
              <summary>ดูว่านับผ่านยังไง</summary>
              <dl>
                <div>
                  <dt>นับว่าผ่าน</dt>
                  <dd>{guide.seen}</dd>
                </div>
                <div>
                  <dt>ยังไม่ถึง</dt>
                  <dd>{guide.notYet}</dd>
                </div>
                <div>
                  <dt>ลองถาม</dt>
                  <dd>{guide.ask}</dd>
                </div>
              </dl>
            </details>
          </div>
        );
      })}
    </section>
  );
}
