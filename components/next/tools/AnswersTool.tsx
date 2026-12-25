"use client";

import { useEffect, useRef, useState } from "react";
import type { Tool } from "@/lib/next/types";
import type { ToolTap } from "@/lib/next/world/actions/partner";
import { answerSize } from "./logic";
import styles from "./tools.module.css";

interface Props {
  tool: Extract<Tool, { kind: "answers" }>;
  onTap: (tap: ToolTap) => void;
  /** Inside the builder the answer stays in place instead of covering the screen. */
  preview?: boolean;
}

/** Big questions. Tap one and the answer is large enough to turn round and show. */
export function AnswersTool({ tool, onTap, preview }: Props) {
  const [open, setOpen] = useState<string | null>(null);
  const shown = tool.pairs.find((pair) => pair.q === open);
  const back = useRef<HTMLButtonElement>(null);
  const isOpen = Boolean(shown);

  useEffect(() => {
    if (!isOpen) return;
    back.current?.focus({ preventScroll: true });
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && setOpen(null);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isOpen]);

  if (shown) {
    return (
      <div className={preview ? styles.answer : `${styles.answer} ${styles.answerFull}`}>
        <div className={styles.answerBody}>
          <p className={styles.asked}>{shown.q}</p>
          <p className={styles.said} style={{ fontSize: answerSize(shown.a, tool.big) }}>{shown.a}</p>
        </div>
        <button ref={back} type="button" className={styles.go} onClick={() => setOpen(null)}>กลับ</button>
      </div>
    );
  }

  if (!tool.pairs.length) return <p className={styles.empty}>ยังไม่มีคำถาม</p>;

  return (
    <ul className={styles.list}>
      {tool.pairs.map((pair, index) => (
        <li key={index}>
          <button
            type="button"
            className={styles.question}
            onClick={() => {
              setOpen(pair.q);
              onTap({ do: "open", q: pair.q });
            }}
          >
            {pair.q}
          </button>
        </li>
      ))}
    </ul>
  );
}
