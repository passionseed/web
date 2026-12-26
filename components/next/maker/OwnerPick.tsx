"use client";

import type { Project } from "@/lib/next/types";
import { nickOf, problemOf } from "@/lib/next/world/select";
import { useWorld } from "@/lib/next/world/store";
import { readable } from "@/lib/next/world/text";
import { SketchPaper } from "./SketchPaper";
import styles from "./maker.module.css";

/** The drawing the owner kept, what it will be made as, and why. */
export function OwnerPick({ project }: { project: Project }) {
  const { world, me } = useWorld();
  const answer = project.sketchAnswer;
  const kept = project.sketches.find((sketch) => sketch.id !== answer?.cannotUseId);
  if (!answer || !kept) return null;
  const owner = nickOf(world, problemOf(world, project.problemId)?.ownerId);
  const chose = kept.form ? (kept.form === "paper" ? "แบบกระดาษ" : "แบบบนจอ") : `“${kept.label}”`;
  const note = readable(answer.note, world, me?.id ?? "");
  return (
    <figure className={styles.pick}>
      <SketchPaper sketch={kept} />
      <figcaption>
        {owner}เลือก{chose} เพราะ{answer.why}
        {note && <span className={`nx-hand ${styles.block}`}>{note}</span>}
      </figcaption>
    </figure>
  );
}
