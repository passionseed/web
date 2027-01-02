"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";

import m from "@/components/shift/high/map/map.module.css";
import { ONE_STUDENT } from "@/lib/content/shift-high/safety";
import { openSlots, type Slot, slotLabel, TALK_MINUTES } from "@/lib/shift-high/loop";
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
  const about = `${TALK_MINUTES} นาที ทั้งทีม ในห้องของทีมบน Discord`;

  // A team that has a talk came back after sending more, or to change it: what it has comes first. DRAFT
  if (talk) {
    const rest = (kind: Slot["kind"]) => slots.filter((slot) => slot.kind === kind && slot.at !== talk.at);
    return (
      <div className={s.form}>
        <Back href={LOOP_ROUTES.team}>หน้าทีม</Back>
        <h1 className={m.title}>นัดเดิมยังอยู่</h1>
        <p className={s.strong}>{`คุยกับพี่ ${slotLabel(talk)}`}</p>
        <p className={s.goal}>{about}</p>
        <Link className={s.main} href={LOOP_ROUTES.team}>
          กลับหน้าทีม
        </Link>
        <details className={s.fold}>
          <summary>เปลี่ยนเวลา หรือยกเลิก</summary>
          <SlotList title="ในคาบ" slots={rest("session")} onPick={book} />
          <SlotList title="19:00 วันอื่น" slots={rest("evening")} onPick={book} />
          <button type="button" className={s.quiet} onClick={() => book(null)}>
            ยกเลิกนัดนี้
          </button>
        </details>
      </div>
    );
  }

  return (
    <div className={s.form}>
      <Back href={LOOP_ROUTES.team}>หน้าทีม</Back>
      <h1 className={m.title}>นัดคุยกับพี่</h1>
      <p className={s.goal}>{about}</p>
      {first && (
        <button type="button" className={s.main} onClick={() => book(first)}>
          {slotLabel(first)}
        </button>
      )}
      <details className={s.fold} open={!first}>
        <summary>เวลาอื่น</summary>
        <SlotList title="ในคาบ" slots={sessions} onPick={book} />
        <SlotList title="19:00 วันอื่น" slots={evenings} onPick={book} />
      </details>
      <p className={s.soft}>{ONE_STUDENT.student}</p>
    </div>
  );
}

function SlotList({ title, slots, onPick }: { title: string; slots: Slot[]; onPick: (slot: Slot) => void }) {
  if (slots.length === 0) return null;
  return (
    <section className={s.step}>
      <h2>{title}</h2>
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
