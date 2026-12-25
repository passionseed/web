"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { Project, Tip } from "@/lib/next/types";
import { useWorld } from "@/lib/next/world/store";
import { nickOf, personOf, placeOf, problemOf, projectOf, teamOf } from "@/lib/next/world/select";
import { EMPTY_DRAFT, saveDraft } from "@/lib/next/problems/draft";
import { beforeAfter } from "@/lib/next/problems/count";
import { tipTargets, tipsFrom } from "@/lib/next/problems/tips";
import { Avatar } from "../ui/Avatar";
import { Lead, Part, Primary, Quiet, Title, Trouble } from "./parts";
import { BeforeAfterView } from "./turns";
import styles from "./owner.module.css";

/** What gets passed on: the thing, the team's name and why it was kept. Never a maker's contact. */
function useTold(project: Project) {
  const { world } = useWorld();
  return {
    problem: problemOf(world, project.problemId),
    team: teamOf(world, project.teamId)?.name ?? "ทีม",
    thing: project.handovers.at(-1)?.tool.title ?? "ของที่ทำ",
    why: project.decisions.at(-1)?.why ?? "",
  };
}

/** After "ใช้ต่อ": is there someone else this would help? */
export function TellOwner({ project }: { project: Project }) {
  const { world, act } = useWorld();
  const [trouble, setTrouble] = useState("");
  const { team, thing } = useTold(project);
  const targets = tipTargets(world, project);
  const told = tipsFrom(world, project.id);
  if (!targets.length && !told.length) return null;

  function tell(toId: string) {
    const result = act("tellOwner", { projectId: project.id, toId });
    setTrouble(result.ok ? "" : result.why);
  }
  return (
    <Part title={told.length ? "บอกต่อแล้ว" : "มีใครเจอเรื่องเดียวกันไหม"}>
      {told.map((tip) => (
        <Lead key={tip.id}>{nickOf(world, tip.toId)}รู้แล้วว่ามี “{thing}” {tip.state === "posted" && "และอยากลองด้วย"}</Lead>
      ))}
      {targets.length > 0 && <Lead>บอกเขาแค่ว่า{team}ทำ “{thing}” ให้ แล้วคุณยังใช้อยู่</Lead>}
      {targets.map(({ person, place }) => (
        <button key={person.id} type="button" className={styles.tell} onClick={() => tell(person.id)}>
          <Avatar look={person.look} size={48} />
          <span><b>บอก{person.nick}</b>{place.name}</span>
        </button>
      ))}
      <Trouble>{trouble}</Trouble>
    </Part>
  );
}

/** What the second owner opens to: another owner, in plain words, with the numbers they counted. */
export function TipView({ tip }: { tip: Tip }) {
  const { world } = useWorld();
  const project = projectOf(world, tip.projectId);
  return project ? <TipLetter tip={tip} project={project} /> : null;
}

function TipLetter({ tip, project }: { tip: Tip; project: Project }) {
  const { world, act, me } = useWorld();
  const router = useRouter();
  const { problem, team, thing, why } = useTold(project);
  const from = personOf(world, tip.fromId);
  if (!problem || !from) return null;

  function same() {
    // Their own numbers, not the first shop's: only the problem itself carries over.
    saveDraft(me?.id ?? "", { ...EMPTY_DRAFT, kindId: problem!.kindId, ownTitle: problem!.title, tipId: tip.id });
    router.push("/next/partner/new?step=often");
  }
  return (
    <>
      <Title>{`${from.nick}บอกต่อมาว่า|ของ${team}ใช้ได้จริง`}</Title>
      <div className={styles.letter}>
        <p>{placeOf(world, problem.placeId)?.name}เจอเรื่องนี้: {problem.title}</p>
        <p>{team}ทำ “{thing}” ให้ ตอนนี้ยังใช้อยู่ เพราะ{why}</p>
        <p className={styles.signed}>{from.nick}</p>
      </div>
      {beforeAfter(problem, project).ready && <BeforeAfterView problem={problem} project={project} />}
      <Primary onClick={same}>ที่ฉันก็เจอ อยากลองบ้าง</Primary>
      <Quiet onClick={() => act("passTip", { tipId: tip.id })}>ที่ฉันไม่เจอเรื่องนี้</Quiet>
      <Lead>ตอบ 3 ข้อเรื่องที่ร้านคุณ แล้วทีมจะขอมาคุยก่อน ยังไม่มีใครเอาของมาวางให้</Lead>
    </>
  );
}
