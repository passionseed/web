"use client";

import { useEffect } from "react";
import { makerGuide } from "@/lib/next/problems/guide";
import { placeOf } from "@/lib/next/world/select";
import { useWorld } from "@/lib/next/world/store";
import { minutesFrom, tally } from "./logic";
import { SampleButton } from "./SampleButton";
import { draftKey, isRecord, type StepProps } from "./step";
import { useStored } from "./useStored";
import { WhoWent } from "./WhoWent";
import styles from "./maker.module.css";

interface Visit {
  started: boolean;
  count: number;
  seconds: number;
  who: string[];
  sample: boolean;
}

const fits = (value: unknown) => isRecord(value) && typeof value.count === "number" && typeof value.seconds === "number" && Array.isArray(value.who);

/** Stand there and tap each time it happens. */
export function VisitStep({ project, problem, finish }: StepProps) {
  const { world, me } = useWorld();
  const label = makerGuide(problem).count;
  const [visit, setVisit, drop] = useStored<Visit>(draftKey("visit", project), () => ({ started: false, count: 0, seconds: 0, who: me ? [me.id] : [], sample: false }), fits);
  const change = (part: Partial<Visit>) => setVisit((last) => ({ ...last, ...part }));

  useEffect(() => {
    if (!visit.started) return;
    const clock = setInterval(() => setVisit((last) => ({ ...last, seconds: last.seconds + 1 })), 1000);
    return () => clearInterval(clock);
  }, [visit.started, setVisit]);

  const sample = () => change({ started: true, count: 4, seconds: 20, sample: true });
  const send = () => {
    const input = { projectId: project.id, who: visit.who, label, count: visit.count, minutes: minutesFrom(visit.seconds), sample: visit.sample || undefined };
    if (finish("logVisit", input, "นับจากของจริงแล้ว ต่อไปวาดสองแบบ", "room")) drop();
  };

  if (!visit.started) {
    return (
      <div className={styles.step} key="ready">
        <p className={styles.lead}>
          ยืนดูที่{placeOf(world, problem.placeId)?.name ?? "ร้าน"} แล้วแตะทุกครั้งที่เห็น “{label}”
        </p>
        <WhoWent teamId={project.teamId} title="ใครไปด้วย" who={visit.who} onChange={(who) => change({ who })} />
        <SampleButton onClick={sample} />
        <div className={styles.foot}>
          <button type="button" className="nx-btn nx-btn--wide" disabled={!visit.who.length} onClick={() => change({ started: true })}>
            เริ่มยืนดู
          </button>
        </div>
      </div>
    );
  }
  return (
    <div className={`${styles.step} nx-rise`} key="counting">
      <div className={styles.clock}>
        <strong role="timer">{minutesFrom(visit.seconds)} นาที</strong>
        <span className="nx-small nx-soft">ในตัวอย่าง 1 วินาที = 1 นาที</span>
      </div>
      <button type="button" className={styles.counter} onClick={() => setVisit((last) => ({ ...last, count: tally(last.count, 1) }))} aria-label={`นับเพิ่ม ${label} ตอนนี้ ${visit.count} ครั้ง`}>
        <span className={styles.count} key={visit.count}>{visit.count}</span>
        <span>{label}</span>
      </button>
      <button type="button" className="nx-btn nx-btn--quiet" disabled={!visit.count} onClick={() => setVisit((last) => ({ ...last, count: tally(last.count, -1) }))}>
        เอาออกหนึ่ง
      </button>
      <SampleButton onClick={sample} />
      <div className={styles.foot}>
        <button type="button" className="nx-btn nx-btn--wide" onClick={send}>
          พอแล้ว
        </button>
      </div>
    </div>
  );
}
