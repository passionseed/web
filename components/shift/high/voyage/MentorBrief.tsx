"use client";

import { Users } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { Fold } from "@/components/shift/high/loop/Fold";
import { LineBox } from "@/components/shift/high/loop/LineBox";
import s from "@/components/shift/high/loop/loop.module.css";
import { Back } from "@/components/shift/high/loop/LoopShell";
import c from "@/components/shift/high/loop/mentor/mentor.module.css";
import m from "@/components/shift/high/map/map.module.css";
import { ONE_STUDENT } from "@/lib/content/shift-high/safety";
import { BEFORE, circleOf, MENTOR_ASKS, OK_COPY, wayLabel } from "@/lib/content/shift-high/voyage";
import { LEVEL_COPY, type SkillLevel, skillOf, skillsOf } from "@/lib/content/shift-high/voyage-skills";
import { dayName, giveOk, type LevelDraft, levelGap, LINE_MAX, type Loop, loopToAnswer, replyTo, stillToLead, type Voyage, waitsForOk } from "@/lib/shift-high/voyage";
import { VOYAGE_ROUTES } from "@/lib/shift-high/voyageRoutes";
import { VOYAGE_MENTOR } from "@/lib/shift-high/voyageSample";

import { BeforeEntry, LoopLines, PromptsFold, Replies } from "./LoopEntry";
import v from "./voyage.module.css";
import { useVoyage } from "./VoyageProvider";

/** One team in a minute: its latest loop, two questions to ask, one line back. No pass, no fail. In everyday Thai: a mentor does not need our words for planets, captains or the black hole. */
export function MentorBrief({ id }: { id: string }) {
  const { teams } = useVoyage();
  const [sent, setSent] = useState(false);
  const told = useRef<HTMLParagraphElement>(null);
  // The form is far down the page. What was just sent is above it, so the page goes there.
  useEffect(() => {
    if (sent) told.current?.scrollIntoView?.({ block: "center" });
  }, [sent]);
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
        <p className={v.do}>
          <small>ทีมบอกว่าติดอยู่</small>
          {team.stuck}
        </p>
      )}
      {loop && waitsForOk(loop) && <MayGo id={team.id} loop={loop} />}
      {loop ? <LoopNow loop={loop} n={at + 1} /> : <p className={s.strong}>ยังไม่ได้เริ่มรอบแรก</p>}
      {sent && (
        <p ref={told} className={s.strong} role="status">
          {LEVEL_COPY.sent}
        </p>
      )}
      <section className={c.ask}>
        <h2>ลองถาม</h2>
        {MENTOR_ASKS.map((ask) => (
          <p key={ask}>{ask}</p>
        ))}
      </section>
      {loop && <Answer key={`${at}${loop.replies.length}`} team={team} loop={loop} onSent={() => setSent(true)} />}
      <p className={v.alone}>
        <Users aria-hidden="true" />
        {ONE_STUDENT.glance}
      </p>
      <div className={s.folds}>
        {team.before && (
          <Fold label={BEFORE.title} hint={team.before.role}>
            <div className={v.log}>
              <BeforeEntry before={team.before} />
            </div>
          </Fold>
        )}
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
        <PromptsFold />
        <Fold label="ใครยังไม่ได้นำทีม" hint={toLead.length > 0 ? toLead.join(" ") : "นำครบทุกคนแล้ว"}>
          <p>ทุกคนได้นำทีมคนละ 1 รอบ ทีมตั้งแต่ 4 คนนำเป็นคู่ได้</p>
        </Fold>
        <Fold label="วิธีคุย" hint={team.people.join(" ")}>
          <ul className={s.list}>
            <li>ไม่ต้องบอกคำตอบ ถ้าเห็นว่าไปผิดทาง ให้ทีมเจอเอง</li>
            <li>เข้าไปช่วยเมื่อเป็นเรื่องความปลอดภัย หรือ 2 คาบแล้วยังไม่มีอะไรใหม่จากคนจริง</li>
            <li>{OK_COPY.home}</li>
            {ONE_STUDENT.mentor.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </Fold>
      </div>
    </div>
  );
}

/** The one yes a mentor gives: this team may go and meet this person on this day. A no goes in the reply. */
function MayGo({ id, loop }: { id: string; loop: Loop }) {
  const { update } = useVoyage();
  return (
    <section className={v.mayGo}>
      <p className={v.do}>
        <small>{OK_COPY.ask}</small>
        {`${loop.role} · ${dayName(loop.day)}`}
      </p>
      <p className={s.soft}>{OK_COPY.check}</p>
      <button type="button" className={s.main} onClick={() => update(id, (team) => giveOk(team, VOYAGE_MENTOR))}>
        {OK_COPY.yes}
      </button>
    </section>
  );
}

/** A loop as a mentor reads it: the question and why the team picked it, how it finds out, and the log's lines. */
function LoopNow({ loop, n }: { loop: Loop; n: number }) {
  return (
    <section className={v.loopNow}>
      <p className={s.soft}>{`รอบที่ ${n} · ${wayLabel(loop.way)}${loop.landing ? "" : " · กำลังทำอยู่"}`}</p>
      <h2>{loop.question}</h2>
      {loop.why && <p className={s.soft}>{`เลือกเพราะ ${loop.why}`}</p>}
      <LoopLines loop={loop} />
      <p className={s.soft}>{`${loop.captains.join(" และ ")} นำทีมไปหา ${loop.role} (${circleOf(loop.circle)?.label}) · ${dayName(loop.day)}`}</p>
      <Replies loop={loop} />
    </section>
  );
}

const NO_LEVEL: LevelDraft = { who: [], skill: null, level: null, saw: "" };

/** One line to the team, and a level for whoever did something the mentor saw. Either is enough, and the team waits for neither. */
function Answer({ team, loop, onSent }: { team: Voyage; loop: Loop; onSent: () => void }) {
  const { update } = useVoyage();
  const [text, setText] = useState("");
  const [level, setLevel] = useState(NO_LEVEL);
  const [tried, setTried] = useState(false);
  const given = level.who.length > 0 ? level : undefined;
  const gap = given ? levelGap(team, loop, given) : null;
  const send = () => {
    if (gap) return setTried(true);
    update(team.id, (old) => replyTo(old, VOYAGE_MENTOR, text, given));
    onSent();
  };
  return (
    <div className={v.answer}>
      <label htmlFor="reply">ตอบทั้งทีม 1 เรื่อง</label>
      <LineBox id="reply" rows={2} max={LINE_MAX} placeholder="ถามกลับได้ ไม่ต้องบอกว่าผ่านหรือไม่ผ่าน" value={text} onChange={(e) => setText(e.target.value)} />
      {loop.landing && <GiveLevel team={team} loop={loop} level={level} onChange={(patch) => setLevel({ ...level, ...patch })} />}
      {tried && gap && gap !== "who" && (
        <p className={s.gap} role="alert">
          {LEVEL_COPY.gap[gap]}
        </p>
      )}
      <button type="button" className={s.main} disabled={!text.trim() && !given} onClick={send}>
        ส่งให้ทั้งทีม
      </button>
    </div>
  );
}

const LEVELS: readonly SkillLevel[] = [1, 2];
type GiveLevelProps = { team: Voyage; loop: Loop; level: LevelDraft; onChange: (patch: Partial<LevelDraft>) => void };

/** Who, what, how far, what was seen. The rest shows only once a student is picked. */
function GiveLevel({ team, loop, level: { who, skill, level, saw }, onChange }: GiveLevelProps) {
  const toggle = (person: string) => onChange({ who: who.includes(person) ? who.filter((item) => item !== person) : [...who, person] });
  return (
    <fieldset className={v.level}>
      <legend>
        {LEVEL_COPY.title}
        <small>{LEVEL_COPY.hint}</small>
      </legend>
      <div className={v.chips}>
        {team.people.map((person) => (
          <button key={person} type="button" aria-pressed={who.includes(person)} onClick={() => toggle(person)}>
            {person}
          </button>
        ))}
      </div>
      {who.length > 0 && (
        <fieldset>
          <legend>{LEVEL_COPY.skill}</legend>
          <div className={v.chips}>
            {skillsOf(loop.planets).map(({ id, name }) => (
              <button key={id} type="button" aria-pressed={skill === id} onClick={() => onChange({ skill: id })}>
                {name}
              </button>
            ))}
          </div>
        </fieldset>
      )}
      {who.length > 0 && skill && (
        <>
          <fieldset>
            <legend>{LEVEL_COPY.level}</legend>
            <div className={v.how}>
              {LEVELS.map((n) => (
                <button key={n} type="button" aria-pressed={level === n} onClick={() => onChange({ level: n })}>
                  <b>{`เลเวล ${n}`}</b>
                  {skillOf(skill).tasks[n - 1]}
                </button>
              ))}
            </div>
          </fieldset>
          <label>
            {LEVEL_COPY.saw}
            <LineBox rows={2} max={LINE_MAX} placeholder={LEVEL_COPY.like} value={saw} onChange={(e) => onChange({ saw: e.target.value })} />
          </label>
        </>
      )}
    </fieldset>
  );
}
