"use client";

import { useState } from "react";
import { ToolEditor } from "@/components/next/tools/ToolEditor";
import { tryTap } from "@/components/next/tools/logic";
import { ToolView } from "@/components/next/tools/ToolView";
import { useAct, useSay } from "@/components/next/ui/useAct";
import type { ToolTap } from "@/lib/next/world/actions/partner";
import type { Tool } from "@/lib/next/types";
import { makerGuide } from "@/lib/next/problems/guide";
import { lastHandover, nickOf, placeOf, problemOf, projectOf, teamOf } from "@/lib/next/world/select";
import { useWorld } from "@/lib/next/world/store";
import { emptyToolState, startingTool } from "@/lib/next/world/tools";
import { OwnerPick } from "./OwnerPick";
import { CHANGED, PAPER_TRY } from "@/lib/next/world/ours";
import { SampleButton } from "./SampleButton";
import { draftKey, isRecord, type StepProps } from "./step";
import { useStored } from "./useStored";
import { useTop } from "./useTop";
import { WhoWent } from "./WhoWent";
import styles from "./maker.module.css";

interface Build {
  tool: Tool;
  whatToTry: string;
  changed: string;
  who: string[];
  /** Filled in with the sample button. */
  sample?: boolean;
}

const fits = (value: unknown) => isRecord(value) && isRecord(value.tool) && typeof value.tool.kind === "string" && typeof value.whatToTry === "string" && Array.isArray(value.who);

/** Make the thing (or fix it), then hand it over. */
export function BuildStep({ project, problem, finish, fixing }: StepProps & { fixing: boolean }) {
  const { world, me } = useWorld();
  const act = useAct();
  const say = useSay();
  // Trying it here is pretend: nothing is saved or counted as use.
  const [tried, setTried] = useState(emptyToolState);
  const guide = makerGuide(problem);
  const owner = nickOf(world, problem.ownerId);
  const last = lastHandover(project);
  const reason = project.decisions.at(-1);
  const [build, setBuild, drop] = useStored<Build>(
    draftKey(`build-${project.handovers.length}`, project),
    () => ({ tool: startingTool(project, last?.tool ?? guide.tool), whatToTry: last?.whatToTry ?? "", changed: "", who: me ? [me.id] : [] }),
    fits
  );
  const [sending, setSending] = useState(false);
  useTop(sending ? "send" : "make");
  // A second customer gets something another shop already uses, so there's no drawing to show.
  const fromId = project.fromProjectId;
  const usedAt = placeOf(world, problemOf(world, projectOf(world, fromId)?.problemId)?.placeId)?.name;
  const change = (part: Partial<Build>) => setBuild((now) => ({ ...now, ...part }));

  const sample = () => {
    const tool = fixing ? { ...build.tool, big: true } : startingTool({ ...project, draft: undefined }, guide.tool);
    change({ tool, whatToTry: (tool.paper ? PAPER_TRY : guide.tryThis)[0] ?? "ลองใช้ตอนที่ยุ่งที่สุด", changed: fixing ? CHANGED[0] : "", who: teamOf(world, project.teamId)?.memberIds ?? [], sample: true });
  };
  const tryIt = (tap: ToolTap) => {
    const result = tryTap(build.tool, tried, tap, world.now);
    if (result.why) say(result.why);
    setTried(result.state);
  };
  const next = () => {
    if (act("saveDraft", { projectId: project.id, tool: build.tool }).ok) setSending(true);
  };
  const send = () => {
    if (!act("saveDraft", { projectId: project.id, tool: build.tool }).ok) return;
    const input = { projectId: project.id, who: build.who, whatToTry: build.whatToTry, changed: fixing ? build.changed : undefined, sample: build.sample || undefined };
    if (finish("handOver", input, fixing ? `แก้แล้วส่งให้${owner}อีกรอบ` : `ส่งถึง${owner}แล้ว`, "town")) drop();
  };

  if (!sending) {
    return (
      <div className={styles.step} key="make">
        {fixing && reason ? (
          <p className={styles.reason}>
            {owner}บอกว่า “{reason.why}”
          </p>
        ) : fromId ? (
          <p className={styles.lead}>{usedAt ?? "อีกที่"}ใช้ของชิ้นนี้อยู่แล้ว ปรับให้เข้ากับของ{owner}</p>
        ) : (
          <OwnerPick project={project} />
        )}
        <div className={styles.toolPaper}>
          <ToolView tool={build.tool} state={tried} now={world.now} onTap={tryIt} preview />
        </div>
        <ToolEditor tool={build.tool} onChange={(tool: Tool) => change({ tool })} />
        <SampleButton onClick={sample} />
        <div className={styles.foot}>
          <button type="button" className="nx-btn nx-btn--wide" onClick={next}>
            {fixing ? "แก้เสร็จแล้ว" : "ทำเสร็จแล้ว"}
          </button>
        </div>
      </div>
    );
  }
  const tries: readonly string[] = build.tool.paper ? PAPER_TRY : guide.tryThis;
  const missing =
    fixing && !build.changed.trim() ? "บอกก่อนว่าแก้อะไรไป"
    : !build.whatToTry.trim() ? `เลือกก่อนว่าให้${owner}ลองอะไร`
    : !build.who.length ? "เลือกว่าใครช่วยทำ" : "";
  return (
    <div className={`${styles.step} nx-rise`} key="send">
      {fixing && (
        <fieldset className={styles.group}>
          <legend>แก้อะไรไป</legend>
          {CHANGED.map((line) => (
            <button key={line} type="button" className="nx-choice" aria-pressed={build.changed === line} onClick={() => change({ changed: line })}>
              {line}
            </button>
          ))}
          <input className="nx-input" value={(CHANGED as readonly string[]).includes(build.changed) ? "" : build.changed} maxLength={100} aria-label="พิมพ์สิ่งที่แก้เอง" placeholder="หรือพิมพ์เอง" onChange={(event) => change({ changed: event.target.value })} />
        </fieldset>
      )}
      <fieldset className={styles.group}>
        <legend>ให้{owner}ลองอะไรก่อน</legend>
        {tries.map((line) => (
          <button key={line} type="button" className="nx-choice" aria-pressed={build.whatToTry === line} onClick={() => change({ whatToTry: line })}>
            {line}
          </button>
        ))}
        <input className="nx-input" value={tries.includes(build.whatToTry) ? "" : build.whatToTry} maxLength={100} aria-label="พิมพ์สิ่งที่ให้ลองเอง" placeholder="หรือพิมพ์เอง" onChange={(event) => change({ whatToTry: event.target.value })} />
      </fieldset>
      <WhoWent teamId={project.teamId} title="ใครช่วยกันทำ" who={build.who} onChange={(who) => change({ who })} />
      <button type="button" className="nx-btn nx-btn--plain nx-soft" onClick={() => setSending(false)}>
        กลับไปแก้ของ
      </button>
      <SampleButton onClick={sample} />
      <div className={styles.foot}>
        {missing && <p className={styles.missing}>{missing}</p>}
        <button type="button" className="nx-btn nx-btn--wide" disabled={Boolean(missing)} onClick={send}>
          เอาไปให้{owner}ลอง
        </button>
      </div>
    </div>
  );
}
