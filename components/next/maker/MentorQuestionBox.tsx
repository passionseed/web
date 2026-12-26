"use client";

import { useEffect, useRef, useState } from "react";
import { useAct } from "@/components/next/ui/useAct";
import type { MentorQuestion } from "@/lib/next/types";
import { nickOf } from "@/lib/next/world/select";
import { useWorld } from "@/lib/next/world/store";
import styles from "./maker.module.css";

export function MentorQuestionBox({ question, mine }: { question: MentorQuestion; mine: boolean }) {
  const { world } = useWorld();
  const act = useAct();
  const [text, setText] = useState("");
  const [changedPlan, setChangedPlan] = useState(false);
  const box = useRef<HTMLElement>(null);
  const id = `q-${question.id}`;

  // The room is drawn after the saved town is read, too late for the browser's own jump.
  useEffect(() => {
    if (window.location.hash === `#${id}`) box.current?.scrollIntoView?.({ block: "start" });
  }, [id]);

  return (
    <section ref={box} id={id} className={styles.section}>
      <h2>{nickOf(world, question.byId)}ถามว่า</h2>
      <p className={styles.lead}>{question.text}</p>
      {mine && (
        <form
          className={styles.group}
          onSubmit={(event) => {
            event.preventDefault();
            act("answerMentor", { questionId: question.id, text, changedPlan }, "ตอบแล้ว");
          }}
        >
          <textarea className="nx-input" rows={2} value={text} maxLength={200} aria-label="คำตอบของทีม" placeholder="ตอบตามจริง ยังไม่รู้ก็ได้" onChange={(event) => setText(event.target.value)} />
          <button type="button" className="nx-choice" aria-pressed={changedPlan} onClick={() => setChangedPlan((on) => !on)}>
            คำถามนี้ทำให้เราเปลี่ยนแผน
          </button>
          <button type="submit" className="nx-btn nx-btn--quiet" disabled={!text.trim()}>
            ส่งคำตอบ
          </button>
        </form>
      )}
    </section>
  );
}
