"use client";

import { useState } from "react";
import { useAct } from "@/components/next/ui/useAct";
import type { Project } from "@/lib/next/types";
import styles from "./maker.module.css";

/** One sentence the team writes: what will be different for this person. A quiet line until tapped. */
export function PromiseLine({ project, owner, mine }: { project: Project; owner: string; mine: boolean }) {
  const act = useAct();
  const [text, setText] = useState<string | null>(null);

  if (!mine) return project.promise ? <p className={`${styles.section} nx-hand`}>{project.promise}</p> : null;
  if (text === null) {
    return (
      <button type="button" className={`${styles.promise} ${project.promise ? "nx-hand" : "nx-soft"}`} onClick={() => setText(project.promise ?? "")}>
        {project.promise ?? `แตะเขียนว่าเรื่องนี้ของ${owner}จะดีขึ้นยังไง`}
      </button>
    );
  }
  return (
    <form
      className={`${styles.section} nx-rise`}
      onSubmit={(event) => {
        event.preventDefault();
        if (act("setPromise", { projectId: project.id, promise: text }).ok) setText(null);
      }}
    >
      <label htmlFor="promise">ทำเสร็จแล้ว อะไรจะดีขึ้นสำหรับ{owner}</label>
      <input id="promise" className="nx-input" value={text} maxLength={120} autoFocus onChange={(event) => setText(event.target.value)} />
      <button type="submit" className="nx-btn nx-btn--quiet">
        บันทึก
      </button>
    </form>
  );
}
