"use client";

import { Users } from "lucide-react";
import { useState } from "react";

import { Fold } from "@/components/shift/high/loop/Fold";
import { LineBox } from "@/components/shift/high/loop/LineBox";
import s from "@/components/shift/high/loop/loop.module.css";
import { Back } from "@/components/shift/high/loop/LoopShell";
import c from "@/components/shift/high/loop/mentor/mentor.module.css";
import m from "@/components/shift/high/map/map.module.css";
import { ONE_STUDENT } from "@/lib/content/shift-high/safety";
import { CIRCLES, LADDER_COPY, ladderLabel, MENTOR_ASKS, PROOFS } from "@/lib/content/shift-high/voyage";
import { dayName, LINE_MAX, type Loop, loopToAnswer, replyTo, stillToLead, type Voyage } from "@/lib/shift-high/voyage";
import { VOYAGE_ROUTES } from "@/lib/shift-high/voyageRoutes";
import { VOYAGE_MENTOR } from "@/lib/shift-high/voyageSample";

import { LoopLines, PlanetRow, Replies } from "./LoopEntry";
import v from "./voyage.module.css";
import { useVoyage } from "./VoyageProvider";

/** One team, a minute before the talk: its latest loop, two questions to ask, one line back. No pass, no fail. */
export function MentorBrief({ id }: { id: string }) {
  const { teams } = useVoyage();
  const team = teams.find((item) => item.id === id);
  if (!team) return <Back href={VOYAGE_ROUTES.mentor}>ทุกทีม</Back>;
  const at = loopToAnswer(team);
  const loop = team.loops[at];
  const toLead = stillToLead(team);
  const others = team.loops.map((item, i) => ({ item, n: i + 1 })).filter(({ n }) => n !== at + 1);
  return (
    <div className={s.form}>
      <Back href={VOYAGE_ROUTES.mentor}>ทุกทีม</Back>
      <h1 className={m.title}>{team.name}</h1>
      <p className={s.goal}>{team.goal}</p>
      {team.stuck && (
        <p className={c.want}>
          <small>อยู่ในหลุมดำ</small>
          {team.stuck}
        </p>
      )}
      {loop ? <LoopNow loop={loop} n={at + 1} /> : <p className={s.strong}>ยังไม่ได้เริ่มรอบแรก</p>}
      <section className={c.ask}>
        <h2>ลองถาม</h2>
        {MENTOR_ASKS.map((ask) => (
          <p key={ask}>{ask}</p>
        ))}
      </section>
      {loop && <Answer key={`${at}${loop.replies.length}`} team={team} />}
      <p className={v.alone}>
        <Users aria-hidden="true" />
        {ONE_STUDENT.glance}
      </p>
      <div className={s.folds}>
        {others.length > 0 && (
          <Fold label="รอบอื่น" hint={`${others.length} รอบ`}>
            <ol className={v.log}>
              {others.map(({ item, n }) => (
                <li key={n}>
                  <LoopNow loop={item} n={n} />
                </li>
              ))}
            </ol>
          </Fold>
        )}
        <Fold label="ใครยังไม่ได้เป็นกัปตัน" hint={toLead.length > 0 ? toLead.join(" ") : "เป็นครบทุกคนแล้ว"}>
          <p>ทุกคนได้เป็นกัปตันคนละ 1 รอบ ทีมตั้งแต่ 4 คนเป็นคู่ได้</p>
        </Fold>
        <Fold label="วิธีคุย" hint={team.people.join(" ")}>
          <ul className={s.list}>
            <li>ไม่ต้องบอกคำตอบ ถ้าเห็นว่าไปผิดทาง ให้ทีมเจอเอง</li>
            <li>เข้าไปช่วยเมื่อเป็นเรื่องความปลอดภัย หรือ 2 คาบแล้วยังไม่มีอะไรใหม่จากคนจริง</li>
            {ONE_STUDENT.mentor.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </Fold>
      </div>
    </div>
  );
}

/** A loop as a mentor reads it: the question, the log's lines, and how the team knows. */
function LoopNow({ loop, n }: { loop: Loop; n: number }) {
  const circle = CIRCLES.find((item) => item.value === loop.circle)?.label;
  const no = loop.landing && ladderLabel(loop.landing.firstNo);
  const proof = PROOFS.find((item) => item.value === loop.landing?.proof)?.label;
  return (
    <section className={v.loopNow}>
      <header>
        <p className={s.soft}>{loop.landing ? `รอบที่ ${n} · ${proof}` : `รอบที่ ${n} · กำลังบิน`}</p>
        <PlanetRow planets={loop.planets} />
      </header>
      <h2>{loop.question}</h2>
      <LoopLines loop={loop} />
      {no && <p className={s.strong}>{`${LADDER_COPY.first}: ${no}`}</p>}
      <p className={s.soft}>{`กัปตัน ${loop.captains.join(" และ ")} ไปหา ${loop.role} (${circle}) · ${dayName(loop.day)}`}</p>
      <Replies loop={loop} />
    </section>
  );
}

function Answer({ team }: { team: Voyage }) {
  const { update } = useVoyage();
  const [text, setText] = useState("");
  return (
    <div className={v.answer}>
      <label htmlFor="reply">ตอบทั้งทีม 1 เรื่อง</label>
      <LineBox id="reply" rows={2} max={LINE_MAX} placeholder="ถามกลับได้ ไม่ต้องบอกว่าผ่านหรือไม่ผ่าน" value={text} onChange={(e) => setText(e.target.value)} />
      <button type="button" className={s.main} disabled={!text.trim()} onClick={() => update(team.id, (old) => replyTo(old, VOYAGE_MENTOR, text))}>
        ส่งให้ทั้งทีม
      </button>
    </div>
  );
}
