"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";

import m from "@/components/shift/high/map/map.module.css";
import { ONE_STUDENT } from "@/lib/content/shift-high/safety";
import { openSlots, type Slot, slotLabel, TALK_MINUTES, unanswered } from "@/lib/shift-high/loop";
import { clockOf } from "@/lib/shift-high/loopSample";
import { LOOP_ROUTES } from "@/lib/shift-high/loopRoutes";

import s from "./loop.module.css";
import { useLoop } from "./LoopProvider";
import { Back } from "./LoopShell";

/** Pick a time for the whole team: the next free 19:00 first, then every other time this week. */
export function BookTalk() {
  const { teams, mine: team, update } = useLoop();
  const router = useRouter();
  const taken = teams.flatMap((other) => (other.id !== team.id && other.talk ? [other.talk] : []));
  const slots = openSlots(clockOf(team), taken, team.people.length);
  const first = slots.find((slot) => slot.kind === "evening");
  const evenings = slots.filter((slot) => slot.kind === "evening" && slot !== first);
  const sessions = slots.filter((slot) => slot.kind === "session");

  const book = (talk: Slot | null) => {
    update(team.id, (old) => ({ ...old, talk }));
    router.push(LOOP_ROUTES.team);
  };

  const { talk } = team;
  const about = `คุยครั้งละ ${TALK_MINUTES} นาที พี่คุยกับทั้งทีมในห้องของทีมบน Discord ไม่คุยตัวต่อตัว`;

  // A team that has a talk came back after sending more, or to change it: what it has comes first. DRAFT
  if (talk) {
    const rest = (kind: Slot["kind"]) => slots.filter((slot) => slot.kind === kind && slot.at !== talk.at);
    return (
      <div className={s.form}>
        <Back href={LOOP_ROUTES.team}>หน้าทีม</Back>
        <h1 className={m.title}>นัดเดิมยังอยู่</h1>
        <p className={s.strong}>{`คุยกับพี่ ${slotLabel(talk)}`}</p>
        <p className={s.goal}>ไม่ต้องจองใหม่ {about}</p>
        <Link className={s.main} href={LOOP_ROUTES.team}>
          กลับหน้าทีม
        </Link>
        <SlotList title="อยากเปลี่ยนไปคุยในคาบ" slots={rest("session")} onPick={book} />
        <SlotList title="อยากเปลี่ยนเป็น 19:00 วันอื่น" slots={rest("evening")} onPick={book} />
        <button type="button" className={s.quiet} onClick={() => book(null)}>
          ยกเลิกนัดนี้
        </button>
      </div>
    );
  }

  return (
    <div className={s.form}>
      <Back href={LOOP_ROUTES.team}>หน้าทีม</Back>
      <h1 className={m.title}>เลือกเวลาคุยกับพี่</h1>
      <p className={s.goal}>
        {unanswered(team) && "ส่งงานแล้ว "}
        {about}
      </p>
      {first && (
        <section className={s.step}>
          <h2>ว่างเร็วสุด</h2>
          <button type="button" className={s.main} onClick={() => book(first)}>
            {slotLabel(first)}
          </button>
        </section>
      )}
      <SlotList title="คุยในคาบ" note="พี่เข้ามาหาทีมในห้องของทีมระหว่างคาบ" slots={sessions} onPick={book} />
      <SlotList title="19:00 วันอื่น" slots={evenings} onPick={book} />
      <p>{ONE_STUDENT.student}</p>
    </div>
  );
}

function SlotList({ title, note, slots, onPick }: { title: string; note?: string; slots: Slot[]; onPick: (slot: Slot) => void }) {
  if (slots.length === 0) return null;
  return (
    <section className={s.step}>
      <h2>{title}</h2>
      {note && <p>{note}</p>}
      <ul className={s.rows}>
        {slots.map((slot) => (
          <li key={slot.at}>
            <button type="button" onClick={() => onPick(slot)}>
              {slotLabel(slot)}
              <span>เลือก</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
