"use client";

import Link from "next/link";
import { useWorld } from "@/lib/next/world/store";
import { problemOf } from "@/lib/next/world/select";
import { guessForMonth, nextMonth, thaiMinutes } from "@/lib/next/problems/count";
import { isUp } from "@/lib/next/problems/hold";
import { CalendarPage, monthName } from "../calendar/CalendarPage";
import { PRIMARY, QUIET, Lead, Part, Title } from "./parts";
import styles from "./putUp.module.css";

/** Next month as it will be if nothing changes, ring by ring. */
export function PostedProblem({ problemId }: { problemId: string }) {
  const { world } = useWorld();
  const problem = problemOf(world, problemId);
  if (!problem) return null;
  const up = isUp(problem);
  const month = nextMonth(world.now);
  const guess = guessForMonth(problem, month);
  const lost = [guess.minutes ? thaiMinutes(guess.minutes) : "", guess.baht ? `${guess.baht.toLocaleString("en-US")} บาท` : ""].filter(Boolean);
  const total = `ถ้ายังเป็นแบบนี้ |เดือน${monthName(month)}จะเจอ|ราว ${guess.times.toLocaleString("en-US")} ครั้ง`;
  return (
    <div className={styles.flow}>
      <Title>{total}</Title>
      {lost.length > 0 && <Lead>รวมแล้วราว {lost.join(" กับ ")} จากที่คุณกะไว้</Lead>}
      <CalendarPage month={month} marks={[]} guessDays={problem.days} guessTimes={problem.timesPerDay} draw label={total.replaceAll("|", "")} />
      <Part title={up ? "เรื่องนี้อยู่ในย่านแล้ว" : "ทีมงานอ่านก่อนขึ้นป้าย"}>
        <Lead>{up ? "ป้ายขึ้นที่หน้าร้านแล้ว" : "คุณเขียนเองบางคำ อ่านเสร็จแล้วป้ายจะขึ้นเลย"} ถ้ามีทีมนักเรียนขอมาช่วย ทีมงานจะดูให้ก่อน แล้วค่อยมาถามคุณ</Lead>
        <Link href="/next/partner" className={PRIMARY}>ไปที่หน้าของฉัน</Link>
        <Link href="/next" className={QUIET}>ดูป้ายในย่าน</Link>
      </Part>
    </div>
  );
}
