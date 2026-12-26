"use client";

import type { Moment, Tool, ToolState } from "@/lib/next/types";
import type { ToolTap } from "@/lib/next/world/actions/partner";
import { dayOf, timeOf } from "@/lib/next/world/dates";
import { own } from "./logic";
import styles from "./tools.module.css";

interface Props {
  tool: Extract<Tool, { kind: "rounds" }>;
  state: ToolState;
  now: Moment;
  onTap: (tap: ToolTap) => void;
}

/** Today's list. Tap when it's done, tap again to take it back. */
export function RoundsTool({ tool, state, now, onTap }: Props) {
  const done = state.done[dayOf(now)];
  const items = [...new Set(tool.items)];
  if (!items.length) return <p className={styles.empty}>ยังไม่มีรายการ</p>;
  return (
    <>
      <p className={styles.total} aria-live="polite">
        เสร็จ {items.filter((item) => own(done, item)).length} จาก {items.length}
      </p>
      <ul className={styles.list}>
        {items.map((item) => {
          const at = own(done, item);
          return (
            <li key={item}>
              <button type="button" className={styles.round} aria-pressed={Boolean(at)} onClick={() => onTap({ do: "tick", item })}>
                <span className={styles.what}>{item}</span>
                <span className={styles.mark}>{at ? `เสร็จ ${timeOf(at)}` : "รอทำ"}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </>
  );
}
