"use client";

import { projectRecordOf } from "@/lib/next/proof";
import { useWorld } from "@/lib/next/world/store";
import { nickOf } from "@/lib/next/world/select";
import { namesWords, NEW_LINE } from "@/lib/next/proof/copy";
import { cn } from "@/lib/utils";

import { TrustMark } from "./Marks";
import { DecisionBody, What } from "./Thread";
import css from "./proof.module.css";

/**
 * The moment a line lands on a record: pencil turns to pen, or the choice gets circled.
 * Give it the evidence id. Shown right after the partner confirms or decides.
 */
export function NewLine({ evidenceId }: { evidenceId: string }) {
  const { world, me } = useWorld();
  const evidence = world.evidence.find((e) => e.id === evidenceId);
  const record = evidence && projectRecordOf(world, evidence.projectId);
  if (!evidence || !record) return null;
  const decisionId = evidence.artifact?.type === "decision" ? evidence.artifact.decisionId : null;
  const decision = record.decisions.find((d) => d.id === decisionId);
  const line = record.lines.find((l) => l.id === evidenceId);
  if (!decision && line?.trust !== "confirmed") return null;
  return (
    <div className={cn(css.paper, css.slip)} role="status">
      <div className={cn(css.row, "!pb-0")}>
        <TrustMark trust="confirmed" className={cn(css.mark, css.markIn)} />
        <div>
          {decision ? <DecisionBody decision={decision} world={world} viewerId={me?.id ?? ""} fresh /> : <What line={line!} fresh />}
          <p className={cn(css.how, css.after)}>{NEW_LINE(namesWords(evidence.by.map((id) => nickOf(world, id))))}</p>
        </div>
      </div>
    </div>
  );
}
