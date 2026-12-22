"use client";

import { useRouter } from "next/navigation";

import m from "@/components/shift/high/map/map.module.css";
import { openSlots, type Slot, slotLabel, TALK_MINUTES, unanswered } from "@/lib/shift-high/loop";
import { SAMPLE_NOW } from "@/lib/shift-high/loopSample";
import { LOOP_ROUTES } from "@/lib/shift-high/loopRoutes";

import s from "./loop.module.css";
import { useLoop } from "./LoopProvider";
import { Back } from "./LoopShell";

/** Pick a time for the whole team: the next free 19:00 first, then every other time this week. */
export function BookTalk() {
  const { teams, mine: team, update } = useLoop();
  const router = useRouter();
  const taken = teams.flatMap((other) => (other.id !== team.id && other.talk ? [other.talk] : []));
  const slots = openSlots(SAMPLE_NOW, taken, team.people.length);
  const first = slots.find((slot) => slot.kind === "evening");
  const evenings = slots.filter((slot) => slot.kind === "evening" && slot !== first);
  const sessions = slots.filter((slot) => slot.kind === "session");

  const book = (talk: Slot | null) => {
    update(team.id, (old) => ({ ...old, talk }));
    router.push(LOOP_ROUTES.team);
  };

  return (
    <div className={s.form}>
      <Back href={LOOP_ROUTES.team}>หน้าทีม</Back>
      <h1 className={m.title}>เลือกเวลาคุยกับพี่</h1>
      <p className={s.goal}>
        {unanswered(team) && "ส่งงานแล้ว "}คุยครั้งละ {TALK_MINUTES} นาที พี่คุยกับทั้งทีมในห้องของทีมบน Discord ไม่คุยตัวต่อตัว
      </p>
      {team.talk && <p className={s.strong}>{`ตอนนี้จองไว้ ${slotLabel(team.talk)}`}</p>}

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
      <p className={s.soft}>เริ่มคุยเมื่อมีน้องในทีมมาอย่างน้อย 2 คน ถ้ามาคนเดียว ย้ายไปคุยในคาบ</p>
      {team.talk && (
        <button type="button" className={s.quiet} onClick={() => book(null)}>
          ยกเลิกนัดนี้
        </button>
      )}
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
