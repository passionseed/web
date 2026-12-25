"use client";

import { useEffect, useRef } from "react";
import { wantsStill } from "@/components/next/town/useTicker";
import { makerGuide } from "@/lib/next/problems/guide";
import { personOf, teamOf } from "@/lib/next/world/select";
import { useWorld } from "@/lib/next/world/store";
import { SampleButton } from "./SampleButton";
import { startingPair } from "./logic";
import { draftKey, isRecord, type StepProps } from "./step";
import { answersTo } from "./talk";
import { TalkThread } from "./TalkThread";
import { useStored } from "./useStored";
import { WhoWent } from "./WhoWent";
import styles from "./maker.module.css";

/** How long the owner takes to answer. */
const BEAT_MS = 900;

interface Talk {
  asked: string[];
  answered: number;
  ended: boolean;
  learned: string;
  who: string[];
  sample: boolean;
}

const fits = (value: unknown) => isRecord(value) && Array.isArray(value.asked) && typeof value.answered === "number" && Array.isArray(value.who) && value.who.length >= 2;

/** Ask, listen, say thanks. What was asked and heard is written down as it happened. */
export function TalkStep({ project, problem, finish }: StepProps) {
  const { world, me } = useWorld();
  const guide = makerGuide(problem);
  const owner = personOf(world, problem.ownerId);
  const [talk, setTalk, drop] = useStored<Talk>(draftKey("chat", project), () => ({ asked: [], answered: 0, ended: false, learned: "", who: startingPair(teamOf(world, project.teamId)?.memberIds ?? [], me?.id), sample: false }), fits);
  const change = (part: Partial<Talk>) => setTalk((last) => ({ ...last, ...part }));
  const pending = talk.asked.length > talk.answered;
  const left = guide.ask.filter((question) => !talk.asked.includes(question));
  const enough = !pending && talk.answered >= Math.min(2, guide.ask.length);
  const end = useRef<HTMLDivElement>(null);
  const asks = talk.asked.length;

  useEffect(() => {
    if (!pending) return;
    const beat = setTimeout(() => setTalk((last) => ({ ...last, answered: last.asked.length })), wantsStill() ? 0 : BEAT_MS);
    return () => clearTimeout(beat);
  }, [pending, asks, setTalk]);

  // Keep the newest words in view.
  useEffect(() => {
    if (asks) end.current?.scrollIntoView?.({ block: "nearest", behavior: wantsStill() ? "auto" : "smooth" });
  }, [asks, talk.answered, talk.ended]);

  const sample = () =>
    change({ asked: guide.ask.slice(0, 2), answered: 2, ended: true, learned: "ตอนยุ่งจริง ๆ ไม่มีใครว่างจดเลย", who: teamOf(world, project.teamId)?.memberIds ?? [], sample: true });
  const send = () => {
    const asked = talk.asked.slice(0, talk.answered);
    const heard = asked.flatMap((question) => answersTo(guide.ask, guide.heard, question));
    const input = { projectId: project.id, who: talk.who, asked, heard, learned: talk.learned, sample: talk.sample || undefined };
    if (finish("logTalk", input, "จดไว้แล้ว ต่อไปไปยืนดูของจริง", "room")) drop();
  };
  if (!owner) return null;

  return (
    <div className={styles.step}>
      <TalkThread owner={owner} ask={guide.ask} heard={guide.heard} asked={talk.asked} answered={talk.answered} />
      {talk.ended ? (
        <label className={`${styles.group} nx-rise`}>
          <span>มีอะไรผิดคาดไหม (ไม่ใส่ก็ได้)</span>
          <input className="nx-input" value={talk.learned} maxLength={160} onChange={(event) => change({ learned: event.target.value })} />
        </label>
      ) : (
        <div className={styles.group} role="group" aria-label="เลือกว่าจะถามอะไร">
          {left.map((question) => (
            <button key={question} type="button" className="nx-choice" disabled={pending} onClick={() => change({ asked: [...talk.asked, question] })}>
              {question}
            </button>
          ))}
        </div>
      )}
      {talk.ended && left.length > 0 && (
        <button type="button" className="nx-btn nx-btn--plain nx-soft" onClick={() => change({ ended: false })}>
          ถามต่ออีกหน่อย
        </button>
      )}
      <SampleButton onClick={sample} />
      <div ref={end} className={styles.end} />
      {talk.ended ? (
        <div className={styles.foot}>
          <WhoWent compact pair teamId={project.teamId} title="ใครไป" who={talk.who} onChange={(who) => change({ who })} />
          <button type="button" className="nx-btn nx-btn--wide" onClick={send}>
            จดไว้
          </button>
        </div>
      ) : (
        enough && (
          <div className={`${styles.foot} nx-rise`}>
            <button type="button" className="nx-btn nx-btn--wide" onClick={() => change({ ended: true })}>
              พอแล้ว ขอบคุณ
            </button>
          </div>
        )
      )}
    </div>
  );
}
