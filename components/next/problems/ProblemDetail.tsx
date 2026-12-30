"use client";

import Link from "next/link";
import { useState } from "react";
import type { Problem } from "@/lib/next/types";
import { useWorld } from "@/lib/next/world/store";
import { thaiDay } from "@/lib/next/world/dates";
import { nickOf, placeOf, problemOf, teamOf } from "@/lib/next/world/select";
import { readable } from "@/lib/next/world/text";
import { annoyance } from "@/lib/next/problems/content";
import { askState, type AskState } from "@/lib/next/problems/askState";
import { countedThisWeek, guessPerWeek, monthOf } from "@/lib/next/problems/count";
import { costWords, oftenWords } from "@/lib/next/problems/draft";
import { NEED_WORDS } from "@/lib/next/problems/reasons";
import { canSeeProblem } from "@/lib/next/problems/hold";
import { broughtBy } from "@/lib/next/problems/tips";
import { CalendarPage } from "../calendar/CalendarPage";
import { PRIMARY, Frame, Lead, Part, Primary, Quiet, Title } from "../partner/parts";
import { AskForm } from "./AskForm";
import styles from "./problems.module.css";

function FirstStep({ problem }: { problem: Problem }) {
  const { team } = annoyance(problem.kindId);
  return (
    <Part title="ถ้ารับเรื่องนี้ เริ่มตรงนี้เลย">
      <ol className={styles.first}>
        <li><b>ไปดู</b><span>{team.watch}</span></li>
        <li><b>นับ</b><span>{team.count}</span></li>
        <li><b>ถาม</b><span>{team.ask}</span></li>
      </ol>
    </Part>
  );
}

function Withdraw({ requestId }: { requestId: string }) {
  const { act } = useWorld();
  return <Quiet onClick={() => act("withdrawRequest", { requestId })}>ยกเลิกคำขอ</Quiet>;
}

/** The owner heard about something this team already made for someone else. */
function Bringing({ problem }: { problem: Problem }) {
  const { world, me } = useWorld();
  const first = broughtBy(world, teamOf(world, me?.teamId), problem);
  if (!first) return null;
  const owner = nickOf(world, problem.ownerId);
  const firstOwner = nickOf(world, problemOf(world, first.problemId)?.ownerId);
  return (
    <Part title={`${owner}อยากลองของที่ทำให้${firstOwner}`}>
      <Lead>เริ่มจาก “{first.handovers.at(-1)?.tool.title}” ได้เลย ไม่ต้องวาดใหม่ แต่ไปคุยกับไปดูที่นี่ก่อน เพราะที่นี่อาจไม่เหมือนที่เดิม</Lead>
    </Part>
  );
}

function AskPart({ problem, state }: { problem: Problem; state: AskState }) {
  const { world } = useWorld();
  const [asking, setAsking] = useState(false);
  const owner = nickOf(world, problem.ownerId);
  switch (state.kind) {
    case "ask":
      return asking ? (
        <Part title={`ขอช่วยเรื่องของ${owner}`}><AskForm problem={problem} /></Part>
      ) : (
        <Primary onClick={() => setAsking(true)}>{state.team.name}ขอช่วยเรื่องนี้</Primary>
      );
    case "held":
      return (
        <Part title="พี่ทีมงานขอให้แก้ก่อนส่งใหม่">
          <Lead>{state.request.check?.note}</Lead>
          <AskForm problem={problem} again={state.request} />
          <Withdraw requestId={state.request.id} />
        </Part>
      );
    case "checking":
      return (
        <Part title="พี่ทีมงานกำลังดูให้">
          <Lead>ดูที่นัด เวลา คนที่จะไป และที่บ้านรู้หรือยัง ครบแล้วถึงจะส่งไปถาม{owner}</Lead>
          <Withdraw requestId={state.request.id} />
        </Part>
      );
    case "withOwner":
      return (
        <Part title={`รอ${owner}ตอบ`}>
          <Lead>ขอนัดไว้ {thaiDay(state.request.meet.date)} {state.request.meet.time} น.</Lead>
          <Withdraw requestId={state.request.id} />
        </Part>
      );
    case "declined":
      return (
        <Part title={`${owner}ยังไม่สะดวกตอนนี้`}>
          <Lead>{state.request.answer || "ไม่ได้บอกเหตุผล"} ไม่ใช่ความผิดของทีมนะ</Lead>
          <Link href="/next/problems" className={PRIMARY}>ดูเรื่องอื่นในย่าน</Link>
        </Part>
      );
    case "needs":
      return (
        <Part title="เรื่องนี้ยังไม่เปิดให้ทีมคุณ">
          <ul className={styles.needs}>
            {state.missing.map((need) => <li key={need.kind}>{NEED_WORDS[need.kind]} {need.count > 1 ? `อีก ${need.count} เรื่อง` : "ให้ได้ก่อน 1 เรื่อง"}</li>)}
          </ul>
          <Link href="/next/problems" className={PRIMARY}>หาเรื่องที่ทำได้ตอนนี้</Link>
        </Part>
      );
    case "busy":
      return (
        <Part title="ทีมคุณมีงานค้างอยู่">
          <Lead>ทำทีละเรื่อง จบเรื่องนั้นก่อนแล้วค่อยกลับมา</Lead>
          <Link href={`/next/team/${state.project.teamId}`} className={PRIMARY}>ไปที่งานของทีม</Link>
        </Part>
      );
    case "askedElsewhere":
      return (
        <Part title="ทีมคุณขอเรื่องอื่นไว้แล้ว">
          <Link href={`/next/problems/${state.request.problemId}`} className={PRIMARY}>ดูเรื่องที่ขอไว้</Link>
        </Part>
      );
    case "noTeam":
      return (
        <Part title="ต้องมีทีมก่อน">
          <Link href="/next/me" className={PRIMARY}>ไปหาทีม</Link>
        </Part>
      );
    case "ours":
      return <Link href={`/next/team/${state.project.teamId}`} className={PRIMARY}>ไปทำต่อ</Link>;
    case "mine":
      return <Link href={`/next/partner/p/${problem.id}`} className={PRIMARY}>ดูว่าถึงไหนแล้ว</Link>;
    case "taken":
      return <Lead>{teamOf(world, state.project?.teamId)?.name ?? "มีทีม"}กำลังทำเรื่องนี้อยู่</Lead>;
    case "finished": {
      const decision = state.project?.decisions.at(-1);
      return (
        <Part title={decision?.choice === "keep" ? `${owner}ใช้ต่อ` : `${owner}หยุดไว้แค่นี้`}>
          <Lead>{decision ? `เพราะ${decision.why}` : "เจ้าของเรื่องเอาลงเอง"} {state.project && `ทำโดย${teamOf(world, state.project.teamId)?.name}`}</Lead>
        </Part>
      );
    }
    default:
      return <Lead>ทีมนักเรียนขอช่วยเรื่องนี้ได้ โดยพี่ทีมงานดูให้ก่อนทุกครั้ง</Lead>;
  }
}

export function ProblemDetail({ problemId }: { problemId: string }) {
  const { world, me } = useWorld();
  const problem = problemOf(world, problemId);
  if (!problem || !canSeeProblem(world, problem, me?.id)) {
    return (
      <Frame>
        <Title>ไม่เจอเรื่องนี้แล้ว</Title>
        <Link href="/next/problems" className={PRIMARY}>ดูเรื่องทั้งหมดในย่าน</Link>
      </Frame>
    );
  }
  const state = askState(world, me, problem);
  const words = me ? readable(problem.ownWords, world, me.id) : "";
  const week = countedThisWeek(problem, world.now);
  const owner = nickOf(world, problem.ownerId);
  const counted = week.days ? `อาทิตย์นี้นับจริง ${week.days} วัน เจอ ${week.times} ครั้ง` : `${owner}กะว่าอาทิตย์ละ ${guessPerWeek(problem)} ครั้ง ยังไม่มีใครนับจริง`;
  const cost = costWords(problem);
  const showFirst = ["ask", "held", "checking", "withOwner", "look"].includes(state.kind);
  return (
    <Frame placeId={problem.placeId} back={{ href: "/next/problems", label: "เรื่องทั้งหมด" }}>
      <div className={styles.heading}>
        <Title>{problem.title}</Title>
        <Lead>{placeOf(world, problem.placeId)?.name}</Lead>
      </div>
      {words && <blockquote className={styles.quote}>{words}</blockquote>}
      {!words && problem.ownWords && !problem.ownWords.hidden && <p className={styles.note}>{owner}เล่าเพิ่มไว้ พี่ทีมงานกำลังอ่านก่อนส่งต่อ</p>}
      <CalendarPage month={monthOf(world.now)} marks={problem.marks} guessDays={problem.state === "closed" ? [] : problem.days} guessTimes={problem.timesPerDay} today={world.now.slice(0, 10)} label={counted} />
      <dl className={styles.facts}>
        <div><dt>เจอบ่อยแค่ไหน</dt><dd>{oftenWords(problem)}</dd></div>
        {cost && <div><dt>แต่ละครั้ง</dt><dd>{cost}</dd></div>}
        {problem.today && <div><dt>ตอนนี้ทำยังไง</dt><dd>{problem.today}</dd></div>}
        {!cost && !problem.today && <div><dt>ยังไม่รู้</dt><dd>แต่ละครั้งเสียเวลาแค่ไหน แล้วตอนนี้ทำยังไงอยู่ ไว้ถามตอนไปคุย</dd></div>}
        <div><dt>ตัวเลขมาจากไหน</dt><dd>{counted}</dd></div>
      </dl>
      <Bringing problem={problem} />
      <AskPart problem={problem} state={state} />
      {showFirst && <FirstStep problem={problem} />}
    </Frame>
  );
}
