"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { Problem, TownEventKind } from "@/lib/next/types";
import { useWorld } from "@/lib/next/world/store";
import { dayOf, thaiAgo } from "@/lib/next/world/dates";
import { projectForProblem } from "@/lib/next/world/select";
import { annoyance } from "@/lib/next/problems/content";
import { countedThisWeek, guessPerWeek, markOn, monthOf } from "@/lib/next/problems/count";
import { newTipFor } from "@/lib/next/problems/tips";
import { ownerMoves, problemsOf, turnFor, type Turn } from "@/lib/next/problems/turn";
import { CalendarPage, monthName } from "../calendar/CalendarPage";
import { CountDay } from "./CountDay";
import { PutUpProblem } from "./PutUpProblem";
import { PRIMARY, QUIET, Frame, Lead, Part, Primary, Quiet, Title } from "./parts";
import { AgreeTurn, AskedTurn, DecideTurn, DoneTurn, LaterTurn, RewriteTurn, SketchTurn, StopHere, TryTurn, WaitTurn } from "./turns";
import { TipView } from "./Tips";
import { UseToday } from "./UseToday";
import styles from "./owner.module.css";

function TurnView({ turn, problem }: { turn: Turn; problem: Problem }) {
  switch (turn.kind) {
    case "asked": return <AskedTurn turn={turn} problem={problem} />;
    case "sketches": return <SketchTurn turn={turn} />;
    case "agree": return <AgreeTurn turn={turn} />;
    case "tryToday": return <TryTurn turn={turn} problem={problem} />;
    case "tryLater": return <LaterTurn turn={turn} />;
    case "decide": return <DecideTurn turn={turn} problem={problem} />;
    case "rewrite": return <RewriteTurn problem={problem} />;
    case "kept":
    case "stopped": return <DoneTurn turn={turn} />;
    default: return <WaitTurn turn={turn} problem={problem} />;
  }
}

/** Remounts when the turn changes, so an old answer never carries into the next question. */
const turnKey = (turn: Turn) =>
  [turn.kind, "project" in turn ? `${turn.project.id}-${turn.project.handovers.length}-${turn.project.tryDays.length}` : "", "request" in turn ? turn.request.id : ""].join(":");

function CalendarPart({ problem, turn }: { problem: Problem; turn: Turn }) {
  const { world, act } = useWorld();
  const today = dayOf(world.now);
  const project = projectForProblem(world, problem.id);
  const week = countedThisWeek(problem, world.now);
  const month = monthOf(world.now);
  const used = project?.tryDays.filter((day) => day.result !== "notUsed").map((day) => day.date) ?? [];
  const closed = problem.state === "closed";
  // Their guess was just drawn for them once. The calendar comes back when there's something real to see on it.
  const counted = problem.marks.length > 0 || used.length > 0;
  if (closed && !counted) return null;
  const guess = `กะไว้อาทิตย์ละ ${guessPerWeek(problem)} ครั้ง`;
  let line = `วงดินสอคือที่${guess}`;
  if (week.days) line = `อาทิตย์นี้นับแล้ว ${week.days} วัน เจอ ${week.times} ครั้ง (${guess})`;
  else if (!counted) line = `${guess} ลองนับจริงสักวัน แล้วปฏิทินของคุณจะขึ้นตรงนี้`;
  return (
    <Part title={problem.title}>
      {counted && (
        <CalendarPage month={month} marks={problem.marks} guessDays={closed ? [] : problem.days} guessTimes={problem.timesPerDay} used={used} today={today}
          label={`ปฏิทิน${monthName(month)} ${line}`} />
      )}
      <Lead>{line}</Lead>
      {!closed && turn.kind !== "tryToday" && (
        <CountDay key={today} legend={project && !project.trial ? "ก่อนของจะมา วันนี้เจอกี่ครั้ง" : "วันนี้เจอกี่ครั้ง"} value={markOn(problem, today)}
          onCount={(times) => act("markDay", { problemId: problem.id, date: today, times })} />
      )}
    </Part>
  );
}

/** What happened between the owner and the team. Our staff's checks and the mentor's questions to the team stay with them. */
const OWNER_SEES: ReadonlySet<TownEventKind> = new Set<TownEventKind>([
  "posted", "accepted", "talked", "visited", "sketched", "chose", "handedOver", "agreed", "used", "stuck", "wantsFix", "fixed", "kept", "stopped", "told",
]);

function History({ problem }: { problem: Problem }) {
  const { world } = useWorld();
  const project = projectForProblem(world, problem.id);
  const events = world.events
    .filter((event) => event.problemId === problem.id || (project && event.projectId === project.id))
    .filter((event) => OWNER_SEES.has(event.kind))
    .slice(-8)
    .reverse();
  if (events.length < 2) return null;
  return (
    <Part title="ที่ผ่านมา">
      <ol className={styles.history}>
        {events.map((event) => (
          <li key={event.id}><time>{thaiAgo(event.at, world.now)}</time><span>{event.line}</span></li>
        ))}
      </ol>
    </Part>
  );
}

function Tools({ problem, turn }: { problem: Problem; turn: Turn }) {
  const { act } = useWorld();
  const [open, setOpen] = useState(false);
  const [sure, setSure] = useState(false);
  const item = annoyance(problem.kindId);
  return (
    <Part>
      {!["open", "interest", "meet"].includes(turn.kind) && <Quiet aria-expanded={open} onClick={() => setOpen(!open)}>{item.tool.name}</Quiet>}
      {open && <div className={styles.reveal}><UseToday annoyance={item} /></div>}
      <Link href="/next/partner/new" className={QUIET}>เล่าเรื่องอื่นเพิ่ม</Link>
      {"project" in turn && !["kept", "stopped", "decide"].includes(turn.kind) && <StopHere project={turn.project} />}
      {!("project" in turn) && turn.kind !== "down" && (
        <div className={styles.stop}>
          <button type="button" onClick={() => (sure ? act("takeDown", { problemId: problem.id }) : setSure(true))}>{sure ? "แน่ใจนะ แตะอีกทีเพื่อเอาลง" : "เอาป้ายเรื่องนี้ลง"}</button>
        </div>
      )}
    </Part>
  );
}

function OtherProblems({ problems }: { problems: Problem[] }) {
  const { world } = useWorld();
  if (!problems.length) return null;
  return (
    <Part title="เรื่องอื่นของคุณ">
      <ul className={styles.others}>
        {problems.map((problem) => (
          <li key={problem.id}>
            <Link href={`/next/partner/p/${problem.id}`}>
              <span>{problem.title}</span>
              {ownerMoves(turnFor(world, problem)) && <b>รอคุณตอบ</b>}
            </Link>
          </li>
        ))}
      </ul>
    </Part>
  );
}

/**
 * The owner's one page: the thing waiting for them, then their calendar, then
 * what has happened. The same page for the problem that needs them most (home)
 * and for one they opened from the list.
 */
export function OwnerProblem({ problemId }: { problemId?: string }) {
  const { world, me, become } = useWorld();
  const problems = me ? problemsOf(world, me.id) : [];
  const problem = problemId ? problems.find((item) => item.id === problemId) : problems[0];

  if (me?.role !== "partner") {
    return (
      <Frame>
        <Title>หน้านี้เป็นของ|เจ้าของเรื่อง</Title>
        <Lead>ลองเป็นป้านวล แล้วจะเห็นว่าร้านเห็นอะไรบ้าง</Lead>
        <Primary onClick={() => become("nuan")}>เป็นป้านวล</Primary>
        <Link href="/next/problems" className={QUIET}>ดูเรื่องทั้งหมดในย่าน</Link>
      </Frame>
    );
  }
  const tip = newTipFor(world, me.id);
  if (tip && !problemId && (!problem || !ownerMoves(turnFor(world, problem)))) {
    return (
      <Frame placeId={me.placeId}>
        <section className={styles.turn}><TipView tip={tip} /></section>
      </Frame>
    );
  }
  if (!problem) {
    if (!problemId) return <PutUpProblem />;
    return (
      <Frame placeId={me.placeId}>
        <Title>ไม่เจอเรื่องนี้แล้ว</Title>
        <Link href="/next/partner" className={PRIMARY}>กลับหน้าของฉัน</Link>
      </Frame>
    );
  }
  return <Current key={problem.id} problem={problem} others={problems.filter((item) => item.id !== problem.id)} />;
}

function Current({ problem, others }: { problem: Problem; others: Problem[] }) {
  const { world } = useWorld();
  const turn = turnFor(world, problem);
  const key = turnKey(turn);
  // An answer given at the bottom changes the top of the page, so go there and see it.
  const shown = useRef(key);
  useEffect(() => {
    if (shown.current === key) return;
    shown.current = key;
    window.scrollTo({ top: 0 });
  }, [key]);
  return (
    <Frame placeId={problem.placeId}>
      <section className={styles.turn} key={key} aria-live="polite">
        <TurnView turn={turn} problem={problem} />
      </section>
      <CalendarPart problem={problem} turn={turn} />
      <History problem={problem} />
      <OtherProblems problems={others} />
      <Tools problem={problem} turn={turn} />
    </Frame>
  );
}
