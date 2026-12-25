"use client";

import Link from "next/link";
import { Avatar } from "@/components/next/ui/Avatar";
import { Page } from "@/components/next/ui/Page";
import { whereIs } from "@/lib/next/world/scene";
import { liveProjectOf, nickOf, personOf, problemOf, teamOf } from "@/lib/next/world/select";
import { useWorld } from "@/lib/next/world/store";
import { MentorQuestionBox } from "./MentorQuestionBox";
import { PastProjects } from "./PastProjects";
import { PromiseLine } from "./PromiseLine";
import { RoomNow } from "./RoomNow";
import { TeamNotes } from "./TeamNotes";
import styles from "./maker.module.css";

export function TeamRoom({ teamId }: { teamId: string }) {
  const { world, me, ready } = useWorld();
  const team = teamOf(world, teamId);
  if (!team) {
    return (
      <Page title={ready ? "หาทีมนี้ไม่เจอ" : "กำลังเปิด"}>
        <Link href="/next" className="nx-btn nx-btn--wide">กลับไปที่ย่าน</Link>
      </Page>
    );
  }
  const mine = me?.role === "maker" && me.teamId === team.id;
  const open = world.questions.filter((question) => !question.answer && world.projects.some((project) => project.id === question.projectId && project.teamId === team.id));
  const project = liveProjectOf(world, team.id);
  return (
    <Page title={team.name} placeId={ready ? whereIs(world, team) : undefined}>
      <ul className={styles.faces} aria-label="คนในทีม">
        {team.memberIds.map((id) => {
          const person = personOf(world, id);
          return person && (
            <li key={id}>
              <Avatar look={person.look} size={48} />
              <span className="nx-small">{person.nick}</span>
            </li>
          );
        })}
      </ul>
      <RoomNow team={team} project={project} mine={mine} />
      {open.map((question) => (
        <MentorQuestionBox key={question.id} question={question} mine={mine} />
      ))}
      {project && <PromiseLine key={project.id} project={project} owner={nickOf(world, problemOf(world, project.problemId)?.ownerId)} mine={mine} />}
      <TeamNotes team={team} canWrite={mine || (Boolean(me) && me?.id === team.mentorId)} />
      <PastProjects teamId={team.id} />
    </Page>
  );
}
