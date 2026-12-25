"use client";

import { useState } from "react";
import type { MentorQuestion, Team, World } from "@/lib/next/types";
import { Avatar } from "@/components/next/ui/Avatar";
import { thaiAgo } from "@/lib/next/world/dates";
import { nickOf, personOf } from "@/lib/next/world/select";
import { lastEvent, questionsFor, teamNow, type TeamNow } from "./mentor-logic";
import styles from "./mentor.module.css";

interface Props {
  world: World;
  team: Team;
  index: number;
  onAsk: (now: TeamNow) => void;
}

/** One team: who they are, what they're doing, what happened last, and what she asked them. */
export function TeamRow({ world, team, index, onAsk }: Props) {
  const now = teamNow(world, team);
  const last = lastEvent(world, team.id);
  const questions = questionsFor(world, team.id);

  return (
    <section className={`${styles.team} nx-rise`} style={{ "--i": index } as React.CSSProperties}>
      <h2>{team.name}</h2>
      <ul className={styles.members}>
        {team.memberIds.map((id) => {
          const person = personOf(world, id);
          return person ? (
            <li key={id}>
              <Avatar look={person.look} size={32} />
              {person.nick}
            </li>
          ) : null;
        })}
      </ul>
      <p className={styles.now}>{now.line}</p>
      {now.title && <p className="nx-small nx-soft">{now.title}</p>}
      {last && (
        <p className="nx-small nx-soft">
          {thaiAgo(last.at, world.now)}: {last.kind === "mentorAsked" ? `${nickOf(world, last.personId)}ถามว่า ${last.line}` : last.line}
        </p>
      )}
      <Questions world={world} questions={questions} />
      {now.project && (
        <button type="button" className="nx-btn nx-btn--quiet" onClick={() => onAsk(now)}>
          ถามทีม
        </button>
      )}
    </section>
  );
}

/** Her earlier questions, with what came back. The newest two until she asks for more. */
function Questions({ world, questions }: { world: World; questions: MentorQuestion[] }) {
  const [all, setAll] = useState(false);
  if (!questions.length) return null;
  const shown = all ? questions : questions.slice(0, 2);
  return (
    <>
      <ul className={styles.questions}>
        {shown.map((question) => (
          <li key={question.id}>
            <p className={styles.question}>{question.text}</p>
            {question.answer ? (
              <>
                <div className={`nx-paper ${styles.answer}`}>
                  <p>{question.answer.text}</p>
                  <p className="nx-small nx-soft">
                    {nickOf(world, question.answer.byId)} ตอบ {thaiAgo(question.answer.at, world.now)}
                  </p>
                </div>
                <p className={question.answer.changedPlan ? styles.changed : "nx-small nx-soft"}>
                  {question.answer.changedPlan ? "ทีมเปลี่ยนแผนเพราะคำถามนี้" : "ตอบแล้ว แผนเหมือนเดิม"}
                </p>
              </>
            ) : (
              <p className="nx-small nx-soft">ถามไว้ {thaiAgo(question.at, world.now)} ยังไม่ได้ตอบ</p>
            )}
          </li>
        ))}
      </ul>
      {questions.length > 2 && (
        <button type="button" className={`nx-btn nx-btn--plain ${styles.more}`} aria-expanded={all} onClick={() => setAll(!all)}>
          {all ? "ซ่อนคำถามเก่า" : `ดูคำถามเก่าอีก ${questions.length - 2} ข้อ`}
        </button>
      )}
    </>
  );
}
