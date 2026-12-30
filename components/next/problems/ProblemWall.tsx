"use client";

import Link from "next/link";
import type { Problem, World } from "@/lib/next/types";
import { useWorld } from "@/lib/next/world/store";
import { placeOf, projectForProblem, teamOf } from "@/lib/next/world/select";
import { askState, type AskState } from "@/lib/next/problems/askState";
import { monthOf } from "@/lib/next/problems/count";
import { oftenWords } from "@/lib/next/problems/draft";
import { NEED_WORDS } from "@/lib/next/problems/reasons";
import { canSeeProblem } from "@/lib/next/problems/hold";
import { broughtBy } from "@/lib/next/problems/tips";
import { CalendarPage } from "../calendar/CalendarPage";
import { Frame, Lead, Title } from "../partner/parts";
import styles from "./problems.module.css";

type Group = "open" | "needs" | "making" | "done";
const GROUPS: { id: Group; title: string }[] = [
  { id: "open", title: "รอทีมอยู่" },
  { id: "needs", title: "ยากขึ้นอีกขั้น" },
  { id: "making", title: "มีทีมทำอยู่" },
  { id: "done", title: "จบแล้ว" },
];

function groupOf(problem: Problem, state: AskState): Group {
  if (problem.state === "closed") return "done";
  if (problem.state === "taken") return "making";
  return state.kind === "needs" ? "needs" : "open";
}

/** One short line about where a problem is, or "" when it's simply open. */
function statusOf(world: World, problem: Problem, state: AskState): string {
  const project = projectForProblem(world, problem.id);
  if (problem.state === "closed") {
    const decision = project?.decisions.at(-1);
    if (!decision) return "เจ้าของเรื่องเอาลงแล้ว";
    return `${decision.choice === "keep" ? "ใช้ต่อ" : "หยุดไว้แค่นี้"} เพราะ${decision.why}`;
  }
  if (problem.state === "taken") return `${teamOf(world, project?.teamId)?.name ?? "มีทีม"}กำลังทำ`;
  if (state.kind === "needs") return `เปิดเมื่อทีม${state.missing.map((need) => NEED_WORDS[need.kind]).join(" และ")}`;
  if (["checking", "withOwner", "held"].includes(state.kind)) return "ทีมคุณขอไว้แล้ว";
  return state.kind === "ask" && broughtBy(world, state.team, problem) ? "อยากลองของที่ทีมคุณทำไว้" : "";
}

function Row({ problem, state }: { problem: Problem; state: AskState }) {
  const { world } = useWorld();
  const status = statusOf(world, problem, state);
  return (
    <li>
      <Link href={`/next/problems/${problem.id}`} className={styles.row}>
        <span className={styles.mini}>
          <CalendarPage small month={monthOf(world.now)} marks={problem.marks} guessDays={problem.days} guessTimes={problem.timesPerDay} label={`${oftenWords(problem)} จากที่เจ้าของกะไว้`} />
        </span>
        <span className={styles.words}>
          <b>{problem.title}</b>
          <span>{placeOf(world, problem.placeId)?.name} {oftenWords(problem)}</span>
          {status && <em>{status}</em>}
        </span>
      </Link>
    </li>
  );
}

/** Every problem in the town as its own calendar: how bad it is shows before you read. */
export function ProblemWall() {
  const { world, me } = useWorld();
  const rows = world.problems
    .filter((problem) => !problem.takenDown && canSeeProblem(world, problem, me?.id))
    .map((problem) => ({ problem, state: askState(world, me, problem) }));
  return (
    <Frame>
      <Title>เรื่องที่คนในย่าน|เจอซ้ำๆ</Title>
      <Lead>วงถี่คือเจอบ่อย ดินสอคือเจ้าของกะไว้ ปากกาคือนับจริง</Lead>
      {GROUPS.map(({ id, title }) => {
        const mine = rows.filter(({ problem, state }) => groupOf(problem, state) === id)
          .sort((a, b) => b.problem.postedAt.localeCompare(a.problem.postedAt));
        return mine.length ? (
          <section key={id} className={styles.group}>
            <h2>{title}</h2>
            <ul>{mine.map((row) => <Row key={row.problem.id} {...row} />)}</ul>
          </section>
        ) : null;
      })}
    </Frame>
  );
}
