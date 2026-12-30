"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import type { Handover, Moment, ToolState } from "@/lib/next/types";
import { useAct } from "@/components/next/ui/useAct";
import { lastHandover, problemOf, projectOf, teamOf } from "@/lib/next/world/select";
import { useWorld } from "@/lib/next/world/store";
import { tryTap } from "./logic";
import { ToolView } from "./ToolView";
import styles from "./tools.module.css";

/** The handed-over thing, full screen: real for its owner, a throwaway copy for the team that made it. */
export function ToolPage({ projectId }: { projectId: string }) {
  const { world, me, ready } = useWorld();
  const act = useAct();

  if (!ready) return <Frame><p className={styles.empty} role="status">กำลังเปิด</p></Frame>;

  const project = projectOf(world, projectId);
  const problem = problemOf(world, project?.problemId);
  const team = teamOf(world, project?.teamId);
  const isOwner = Boolean(me && problem?.ownerId === me.id);
  const isMaker = Boolean(me && team?.memberIds.includes(me.id));
  const handover = project && lastHandover(project);

  if (!me) return <Sorry line="เลือกก่อนว่าตอนนี้เป็นใคร" />;
  if (!project || !problem || !team) return <Sorry line="หาของชิ้นนี้ไม่เจอแล้ว" />;
  if (!isOwner && !isMaker) return <Sorry line="ของชิ้นนี้ทำไว้ให้เจ้าของเรื่องใช้" />;

  const back = isOwner
    ? { href: `/next/partner/p/${problem.id}`, label: "กลับหน้าร้าน" }
    : { href: `/next/team/${team.id}`, label: "กลับห้องทีม" };
  if (!handover) return <Sorry line="ยังไม่มีของส่งมา รอสักนิดนะ" back={back} />;

  // A new version or another person starts the screen clean.
  const key = `${project.id}-${handover.version}-${me.id}`;
  return (
    <Frame>
      <Link href={back.href} className={styles.back}>{back.label}</Link>
      <p className={styles.from}>
        {team.name}ทำให้ · {handover.whatToTry}
      </p>
      {isOwner ? (
        <ToolView key={key} tool={handover.tool} state={project.tool} now={world.now} onTap={(tap) => act("toolTap", { projectId, tap })} />
      ) : (
        <TryCopy key={key} handover={handover} start={project.tool} now={world.now} />
      )}
    </Frame>
  );
}

/** A maker's taps stay on this screen: nothing is saved and nothing counts as use. */
function TryCopy({ handover, start, now }: { handover: Handover; start: ToolState; now: Moment }) {
  const [state, setState] = useState(start);
  return (
    <>
      <p className={styles.trying}>ลองเล่นได้ ไม่นับเป็นการใช้จริง</p>
      <ToolView
        tool={handover.tool}
        state={state}
        now={now}
        // Several "done"s can be sent in one go, so each builds on the one before.
        onTap={(tap) => setState((current) => tryTap(handover.tool, current, tap, now).state)}
      />
    </>
  );
}

function Frame({ children }: { children: ReactNode }) {
  return (
    <main className={styles.screen}>
      <div className={styles.column}>{children}</div>
    </main>
  );
}

function Sorry({ line, back = { href: "/next", label: "กลับไปที่ย่าน" } }: { line: string; back?: { href: string; label: string } }) {
  return (
    <Frame>
      <p className={styles.sorry}>{line}</p>
      <Link href={back.href} className={styles.go}>{back.label}</Link>
    </Frame>
  );
}
