"use client";

import { useState } from "react";
import type { Team } from "@/lib/next/types";
import { Sheet } from "@/components/next/ui/Sheet";
import { useAct } from "@/components/next/ui/useAct";
import { EXAMPLES, type TeamNow } from "./mentor-logic";
import styles from "./mentor.module.css";

interface Props {
  team: Team;
  now: TeamNow;
  onClose: () => void;
}

/** One question, asked in the team's space. Tap a good one or write your own. */
export function AskSheet({ team, now, onClose }: Props) {
  const act = useAct();
  const [text, setText] = useState("");

  const send = () => {
    if (!now.project) return;
    if (act("askTeam", { projectId: now.project.id, text }, "ส่งให้ทีมแล้ว").ok) onClose();
  };

  return (
    <Sheet open onOpenChange={(open) => !open && onClose()} title={`ถาม${team.name}`}>
      <div className="nx-stack" style={{ gap: 8 }}>
        {EXAMPLES[now.stage ?? "talk"].map((example) => (
          <button key={example} type="button" className="nx-choice" aria-pressed={text === example} onClick={() => setText(example)}>
            {example}
          </button>
        ))}
        <textarea className="nx-input" aria-label="คำถาม" placeholder="หรือเขียนเอง" rows={3} maxLength={160} value={text} onChange={(event) => setText(event.target.value)} />
        <p className="nx-small nx-soft">ทุกคนในทีมเห็น</p>
        <button type="button" className={`nx-btn nx-btn--wide ${styles.send}`} disabled={!text.trim()} onClick={send}>
          ส่งคำถาม
        </button>
      </div>
    </Sheet>
  );
}
