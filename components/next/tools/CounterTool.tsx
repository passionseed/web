"use client";

import type { Moment, Tool, ToolState } from "@/lib/next/types";
import type { ToolTap } from "@/lib/next/world/actions/partner";
import { dayOf } from "@/lib/next/world/dates";
import { own, usualCount } from "./logic";
import styles from "./tools.module.css";

interface Props {
  tool: Extract<Tool, { kind: "counter" }>;
  state: ToolState;
  now: Moment;
  onTap: (tap: ToolTap) => void;
}

/** Today's count, with what a usual day looks like once there are two to go by. */
export function CounterTool({ tool, state, now, onTap }: Props) {
  const today = dayOf(now);
  if (!tool.items.length) return <p className={styles.empty}>ยังไม่มีของให้นับ</p>;
  return (
    <ul className={styles.list}>
      {[...new Set(tool.items)].map((item) => {
        const count = own(state.counts[today], item) ?? 0;
        const usual = usualCount(state.counts, item, today);
        return (
          <li key={item} className={`${styles.counter} ${item.length > 14 ? styles.long : ""}`}>
            <span className={styles.what}>
              {item}
              {usual !== undefined && <span className={styles.time}>ปกติ {usual}</span>}
            </span>
            <button type="button" className={styles.minus} disabled={!count} onClick={() => onTap({ do: "count", item, by: -1 })} aria-label={`ลด ${item}`}>
              −
            </button>
            <output className={styles.tally} aria-label={`${item} วันนี้`}>{count}</output>
            <button type="button" className={styles.plus} onClick={() => onTap({ do: "count", item, by: 1 })} aria-label={`เพิ่ม ${item}`}>
              +
            </button>
          </li>
        );
      })}
    </ul>
  );
}
