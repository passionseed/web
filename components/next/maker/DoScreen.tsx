"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Page } from "@/components/next/ui/Page";
import { useAct } from "@/components/next/ui/useAct";
import type { Stage } from "@/lib/next/types";
import { whereIs } from "@/lib/next/world/scene";
import { liveProjectOf, problemOf, stageOf, teamOf } from "@/lib/next/world/select";
import { useWorld } from "@/lib/next/world/store";
import { BuildStep } from "./BuildStep";
import { makerStep, theirTurn, type MakerStep } from "./logic";
import { SketchStep } from "./SketchStep";
import type { StepProps } from "./step";
import { TalkStep } from "./TalkStep";
import { useTop } from "./useTop";
import { VisitStep } from "./VisitStep";
import styles from "./maker.module.css";

const TITLES: Record<MakerStep, string> = { talk: "ไปคุย", visit: "ไปยืนดู", sketch: "วาดสองแบบ", build: "ลงมือทำ", fixing: "แก้ให้ดีขึ้น" };

function Away({ line, href, label }: { line: string; href: string; label: string }) {
  return (
    <div className={styles.step}>
      <p className={`${styles.lead} nx-rise`}>{line}</p>
      <Link href={href} className="nx-btn nx-btn--wide">{label}</Link>
    </div>
  );
}

/** The current step: one screen, one job. */
export function DoScreen({ teamId }: { teamId: string }) {
  const { world, me, ready } = useWorld();
  const act = useAct();
  const router = useRouter();
  // The action moves the project on. Hold this screen still until the next page is up.
  const [leaving, setLeaving] = useState<{ projectId: string; stage: Stage } | null>(null);

  const [watching, setWatching] = useState(false);

  const team = teamOf(world, teamId);
  const room = `/next/team/${teamId}`;
  const project = leaving ? world.projects.find((item) => item.id === leaving.projectId) : team && liveProjectOf(world, team.id);
  const problem = project && problemOf(world, project.problemId);
  const stage = leaving?.stage ?? (project && stageOf(world, project));
  const step = stage && makerStep(stage);
  const mine = me?.role === "maker" && me.teamId === teamId;
  const title = !ready ? "กำลังเปิด" : !team ? "หาทีมนี้ไม่เจอ" : mine && step ? TITLES[step] : team.name;

  // You are somewhere: at the owner's place, at the workshop, or wherever the team is now.
  const at = mine && step && problem ? (step === "talk" || step === "visit" ? problem.placeId : "workshop") : team && whereIs(world, team);
  const placeId = !ready || (mine && step === "visit" && watching) ? undefined : at;

  useTop(`${ready}-${step}`);

  const body = () => {
    if (!team) return <Away line="ลิงก์นี้อาจเก่าไปแล้ว" href="/next" label="กลับไปที่ย่าน" />;
    if (!mine) return <Away line={me ? "ห้องนี้ของอีกทีม ดูได้อย่างเดียว" : "เลือกก่อนว่าตอนนี้เป็นใคร"} href={me ? room : "/next"} label={me ? "ไปดูห้องทีม" : "ไปเลือก"} />;
    if (!project || !problem || !stage) return <Away line="ตอนนี้ยังไม่มีงานค้าง ไปหาเรื่องที่อยากช่วยกัน" href="/next/problems" label="ดูเรื่องในย่าน" />;
    if (!step) return <Away line={theirTurn(world, project, stage)} href={room} label="กลับห้องทีม" />;
    const finish: StepProps["finish"] = (name, input, done, to) => {
      setLeaving({ projectId: project.id, stage });
      const ok = act(name, input, done).ok;
      if (ok) router.push(to === "town" ? "/next" : room);
      else setLeaving(null);
      return ok;
    };
    const props = { project, problem, finish };
    const key = `${project.id}-${step}-${project.handovers.length}`;
    switch (step) {
      case "talk": return <TalkStep key={key} {...props} />;
      case "visit": return <VisitStep key={key} {...props} onWatching={setWatching} />;
      case "sketch": return <SketchStep key={key} {...props} />;
      default: return <BuildStep key={key} {...props} fixing={step === "fixing"} />;
    }
  };

  return (
    <Page title={title} placeId={placeId} back={team ? { href: room, label: "กลับห้องทีม" } : undefined}>
      {body()}
    </Page>
  );
}
