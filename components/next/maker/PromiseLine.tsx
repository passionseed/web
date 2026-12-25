"use client";

import { useState } from "react";
import { useAct } from "@/components/next/ui/useAct";
import type { Project } from "@/lib/next/types";
import styles from "./maker.module.css";

/** One sentence the team writes: what will be different for this person. */
export function PromiseLine({ project, owner, mine }: { project: Project; owner: string; mine: boolean }) {
  const act = useAct();
  const [text, setText] = useState<string | null>(null);
  const editing = mine && (text !== null || !project.promise);

  if (!editing) {
    if (!project.promise) return null;
    return (
      <div className={`nx-paper ${styles.promise}`}>
        <p className="nx-hand">{project.promise}</p>
        {mine && (
          <button type="button" className="nx-btn nx-btn--plain nx-small" onClick={() => setText(project.promise ?? "")}>
            แก้
          </button>
        )}
      </div>
    );
  }
  return (
    <form
      className={styles.group}
      onSubmit={(event) => {
        event.preventDefault();
        if (act("setPromise", { projectId: project.id, promise: text ?? "" }).ok) setText(null);
      }}
    >
      <label htmlFor="promise">อะไรจะดีขึ้นสำหรับ{owner}</label>
      <input id="promise" className="nx-input" value={text ?? ""} maxLength={120} onChange={(event) => setText(event.target.value)} />
      <button type="submit" className="nx-btn nx-btn--quiet" disabled={!text?.trim()}>
        สัญญาไว้แบบนี้
      </button>
    </form>
  );
}
