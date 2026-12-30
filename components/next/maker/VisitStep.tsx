"use client";

import { useEffect, useRef } from "react";
import { VisitScene } from "@/components/next/town/VisitScene";
import { makerGuide } from "@/lib/next/problems/guide";
import { personOf, teamOf } from "@/lib/next/world/select";
import { useWorld } from "@/lib/next/world/store";
import { minutesFrom, SAME_TAP_MS, startingPair, tally, VISIT_MINUTES } from "./logic";
import { SampleButton } from "./SampleButton";
import { draftKey, isRecord, type StepProps } from "./step";
import { useStored } from "./useStored";
import { useTop } from "./useTop";
import { WatchMark } from "./WatchMark";
import { WhoWent } from "./WhoWent";
import styles from "./maker.module.css";

interface Visit {
  started: boolean;
  done: boolean;
  /** What the maker tapped. This is what gets sent. */
  count: number;
  /** How often it really happened. Only used to say whether some were missed. */
  truth: number;
  seconds: number;
  who: string[];
  sample: boolean;
}

const fits = (value: unknown) =>
  isRecord(value) && typeof value.count === "number" && typeof value.truth === "number" && typeof value.seconds === "number" && Array.isArray(value.who) && value.who.length >= 2;

/** Stand there, watch, and tap each time you see it. */
export function VisitStep({ project, problem, finish, onWatching }: StepProps & { onWatching: (watching: boolean) => void }) {
  const { world, me } = useWorld();
  const label = makerGuide(problem).count;
  const [visit, setVisit, drop] = useStored<Visit>(draftKey("watch", project), () => ({ started: false, done: false, count: 0, truth: 0, seconds: 0, who: startingPair(teamOf(world, project.teamId)?.memberIds ?? [], me?.id), sample: false }), fits);
  const change = (part: Partial<Visit>) => setVisit((last) => ({ ...last, ...part }));
  const timeUp = visit.seconds >= VISIT_MINUTES;
  const running = visit.started && !visit.done && !timeUp;
  const minutes = minutesFrom(visit.seconds);
  const owner = personOf(world, problem.ownerId);
  const justTapped = useRef(false);
  useTop(`${visit.started}-${visit.done}`);
  const saw = () => {
    if (justTapped.current) return;
    justTapped.current = true;
    setTimeout(() => (justTapped.current = false), SAME_TAP_MS);
    setVisit((last) => ({ ...last, count: tally(last.count, 1) }));
  };

  // Once the watching starts, the shop in front of you takes the place of the one at the top.
  useEffect(() => onWatching(visit.started), [visit.started, onWatching]);
  useEffect(() => {
    if (!running) return;
    const clock = setInterval(() => setVisit((last) => ({ ...last, seconds: last.seconds + 1 })), 1000);
    return () => clearInterval(clock);
  }, [running, setVisit]);

  const sample = () => change({ started: true, done: true, count: 4, truth: 5, seconds: VISIT_MINUTES, sample: true });
  const send = () => {
    const input = { projectId: project.id, who: visit.who, label, count: visit.count, minutes, sample: visit.sample || undefined };
    if (finish("logVisit", input, "นับจากของจริงแล้ว ต่อไปวาดสองแบบ", "room")) drop();
  };

  if (!visit.started) {
    return (
      <div className={styles.step} key="ready">
        <div className={styles.lookFor}>
          {owner && <WatchMark owner={owner} />}
          <div>
            <p className={styles.lead}>เห็นแบบนี้เมื่อไหร่ กดเลย</p>
            <p className="nx-soft">คือตอน{label}</p>
          </div>
        </div>
        <WhoWent pair teamId={project.teamId} title="ใครไปด้วย" who={visit.who} onChange={(who) => change({ who })} />
        <SampleButton onClick={sample} />
        <div className={styles.foot}>
          <button type="button" className="nx-btn nx-btn--wide" onClick={() => change({ started: true })}>
            เริ่มยืนดู
          </button>
        </div>
      </div>
    );
  }
  return (
    <div className={styles.watch}>
      <div className={styles.scene}>
        <VisitScene placeId={problem.placeId} ownerId={problem.ownerId} running={running} onHappen={() => setVisit((last) => ({ ...last, truth: last.truth + 1 }))} />
      </div>
      {visit.done ? (
        <div className={`${styles.step} nx-rise`} role="status">
          <p className={styles.lead}>
            นับได้ {visit.count} ครั้ง ใน {minutes} นาที
          </p>
          {visit.truth > visit.count && <p>จริงๆ มันเกิดบ่อยกว่าที่เห็นนะ เพราะงี้เลยต้องไปกันสองคน</p>}
          <div className={styles.foot}>
            <button type="button" className="nx-btn nx-btn--wide" onClick={send}>
              จดไว้
            </button>
          </div>
        </div>
      ) : (
        <>
          <div className={styles.clock}>
            <strong role="timer">
              {visit.seconds ? minutes : 0} / {VISIT_MINUTES} นาที
            </strong>
            <span className="nx-small nx-soft">1 วินาที = 1 นาที</span>
          </div>
          <button type="button" className={styles.saw} onClick={saw}>
            เห็นแล้ว
            <span className={styles.count} key={visit.count}>
              {visit.count}
            </span>
          </button>
          <p className="nx-small nx-soft">{timeUp ? "ครบเวลาแล้ว" : label}</p>
          <SampleButton onClick={sample} />
          <div className={`${styles.foot} ${styles.pair}`}>
            <button type="button" className="nx-btn nx-btn--quiet" disabled={!visit.count} onClick={() => setVisit((last) => ({ ...last, count: tally(last.count, -1) }))}>
              ลบออก 1
            </button>
            <button type="button" className={`nx-btn ${timeUp ? "" : "nx-btn--quiet"}`} onClick={() => change({ done: true })}>
              พอแล้ว
            </button>
          </div>
        </>
      )}
    </div>
  );
}
