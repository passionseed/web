"use client";

import { useState } from "react";
import { makerGuide } from "@/lib/next/problems/guide";
import { nickOf, teamOf } from "@/lib/next/world/select";
import { useWorld } from "@/lib/next/world/store";
import { SampleButton } from "./SampleButton";
import { draftKey, isRecord, type StepProps } from "./step";
import { useStored } from "./useStored";
import { WhoWent } from "./WhoWent";
import styles from "./maker.module.css";

interface Talk {
  asked: string[];
  heard: string[];
  learned: string;
  who: string[];
  sample: boolean;
}

const flip = (list: string[], item: string) => (list.includes(item) ? list.filter((other) => other !== item) : [...list, item]);
const fits = (value: unknown) => isRecord(value) && Array.isArray(value.asked) && Array.isArray(value.heard) && Array.isArray(value.who);

/** First pick what to ask and go. Then come back and tap what you heard. */
export function TalkStep({ project, problem, finish }: StepProps) {
  const { world, me } = useWorld();
  const guide = makerGuide(problem);
  const owner = nickOf(world, problem.ownerId);
  const [talk, setTalk, drop] = useStored<Talk>(draftKey("talk", project), () => ({ asked: [], heard: [], learned: "", who: me ? [me.id] : [], sample: false }), fits);
  const [back, setBack] = useState(() => talk.heard.length > 0);
  const change = (part: Partial<Talk>) => setTalk((last) => ({ ...last, ...part }));

  const sample = () => {
    change({ asked: guide.ask.slice(0, 2), heard: guide.heard.slice(0, 2), learned: "ตอนยุ่งจริง ๆ ไม่มีใครว่างจดเลย", who: teamOf(world, project.teamId)?.memberIds ?? [], sample: true });
    setBack(true);
  };
  const send = () => {
    if (finish("logTalk", { projectId: project.id, who: talk.who, asked: talk.asked, heard: talk.heard, learned: talk.learned, sample: talk.sample || undefined }, "จดไว้แล้ว ต่อไปไปยืนดูของจริง", "room")) drop();
  };

  if (!back) {
    return (
      <div className={styles.step} key="ask">
        <fieldset className={styles.group}>
          <legend>จะถาม{owner}ว่าอะไร</legend>
          {guide.ask.map((line, index) => (
            <button key={line} type="button" className="nx-choice nx-rise" style={{ "--i": index } as React.CSSProperties} aria-pressed={talk.asked.includes(line)} onClick={() => change({ asked: flip(talk.asked, line) })}>
              {line}
            </button>
          ))}
        </fieldset>
        <SampleButton onClick={sample} />
        <div className={styles.foot}>
          <button type="button" className="nx-btn nx-btn--wide" disabled={!talk.asked.length} onClick={() => setBack(true)}>
            คุยมาแล้ว
          </button>
        </div>
      </div>
    );
  }
  return (
    <div className={`${styles.step} nx-rise`} key="heard">
      <fieldset className={styles.group}>
        <legend>{owner}พูดว่าอะไรบ้าง</legend>
        {guide.heard.map((line) => (
          <button key={line} type="button" className="nx-choice" aria-pressed={talk.heard.includes(line)} disabled={!talk.heard.includes(line) && talk.heard.length >= 4} onClick={() => change({ heard: flip(talk.heard, line) })}>
            {line}
          </button>
        ))}
      </fieldset>
      <label className={styles.group}>
        <span>มีอะไรที่ไม่คิดว่าจะได้ยิน</span>
        <input className="nx-input" value={talk.learned} maxLength={160} onChange={(event) => change({ learned: event.target.value })} />
      </label>
      <WhoWent teamId={project.teamId} title="ใครไปคุยบ้าง" who={talk.who} onChange={(who) => change({ who })} />
      <button type="button" className="nx-btn nx-btn--plain nx-soft" onClick={() => setBack(false)}>
        กลับไปดูคำถาม
      </button>
      <SampleButton onClick={sample} />
      <div className={styles.foot}>
        <button type="button" className="nx-btn nx-btn--wide" disabled={!talk.heard.length || !talk.who.length} onClick={send}>
          จดไว้
        </button>
      </div>
    </div>
  );
}
