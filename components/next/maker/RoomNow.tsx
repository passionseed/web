"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import type { Project, Team } from "@/lib/next/types";
import { nickOf, openRequestOf, problemOf, stageOf } from "@/lib/next/world/select";
import { useWorld } from "@/lib/next/world/store";
import { readable } from "@/lib/next/world/text";
import { allWaiting, waitingFor } from "@/lib/next/world/waiting";
import { makerStep, requestTurn, theirTurn } from "./logic";
import { PromiseLine } from "./PromiseLine";
import { Story } from "./Story";
import styles from "./maker.module.css";

/** The team's own next-step button. It stands in for the bar at the bottom, so there's only one. */
function NextStep({ line, href, button }: { line?: string; href: string; button: string }) {
  return (
    <div className={`${styles.ownStep} nx-rise`}>
      {line && <p>{line}</p>}
      <Link href={href} className="nx-btn nx-btn--wide">{button}</Link>
    </div>
  );
}

function Between({ team, mine, asks }: { team: Team; mine: boolean; asks: ReactNode }) {
  const { world, me } = useWorld();
  const request = openRequestOf(world, team.id);
  if (!request) {
    return (
      <section className={styles.section}>
        <p className={styles.lead}>ตอนนี้ยังไม่มีงานค้าง พักได้ หรือจะไปหาเรื่องใหม่ก็ได้</p>
        {mine && <NextStep href="/next/problems" button="ดูเรื่องในย่าน" />}
        {asks}
      </section>
    );
  }
  const waiting = mine && me ? waitingFor(world, me.id) : undefined;
  return (
    <section className={styles.section}>
      <p className={styles.lead}>{problemOf(world, request.problemId)?.title}</p>
      <p>{requestTurn(world, request, nickOf(world, team.mentorId) || "ทีมงาน")}</p>
      {mine && request.state === "held" && waiting && <NextStep href={`/next/problems/${request.problemId}`} button="ไปแก้" />}
      {asks}
    </section>
  );
}

function Working({ project, mine, asks }: { project: Project; mine: boolean; asks: ReactNode }) {
  const { world, me } = useWorld();
  const problem = problemOf(world, project.problemId);
  if (!problem) return null;
  const owner = nickOf(world, problem.ownerId);
  const stage = stageOf(world, project);
  const words = readable(problem.ownWords, world, me?.id ?? "");
  const step = makerStep(stage);
  const href = `/next/team/${project.teamId}/do`;
  // A mentor's question can be ahead of it in line, so look through all of them for this step's words.
  const button = mine && me ? allWaiting(world, me.id).find((item) => item.href === href)?.button : undefined;
  return (
    <section className={styles.section}>
      <div>
        <p className={styles.lead}>{problem.title}</p>
        {words && <p className="nx-hand">“{words}”</p>}
        <p className="nx-soft">{owner}เล่าไว้</p>
      </div>
      <PromiseLine project={project} owner={owner} mine={mine} />
      {!step && <p>{theirTurn(world, project, stage)}</p>}
      {step && mine && <NextStep href={href} button={button ?? "ทำขั้นต่อไป"} />}
      {asks}
      <Story projectId={project.id} />
    </section>
  );
}

/** `asks` are the mentor's open questions: after the next step, before the story. */
export function RoomNow({ team, project, mine, asks }: { team: Team; project?: Project; mine: boolean; asks: ReactNode }) {
  return project ? <Working project={project} mine={mine} asks={asks} /> : <Between team={team} mine={mine} asks={asks} />;
}
