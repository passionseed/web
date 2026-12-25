"use client";

import type { Project } from "@/lib/next/types";
import { useWorld } from "@/lib/next/world/store";
import { readable } from "@/lib/next/world/text";
import { SketchPaper } from "./SketchPaper";
import styles from "./maker.module.css";

/** The drawing the owner kept, and why the other one was crossed out. */
export function OwnerPick({ project }: { project: Project }) {
  const { world, me } = useWorld();
  const answer = project.sketchAnswer;
  const kept = project.sketches.find((sketch) => sketch.id !== answer?.cannotUseId);
  const crossed = project.sketches.find((sketch) => sketch.id === answer?.cannotUseId);
  if (!answer || !kept) return null;
  const note = readable(answer.note, world, me?.id ?? "");
  return (
    <figure className={styles.pick}>
      <SketchPaper sketch={kept} />
      <figcaption>
        เลือก “{kept.label}”
        {crossed && (
          <span className="nx-soft">
            {" "}ส่วน “{crossed.label}” ไม่เอา: {answer.why}
          </span>
        )}
        {note && <span className={`nx-hand ${styles.block}`}>{note}</span>}
      </figcaption>
    </figure>
  );
}
