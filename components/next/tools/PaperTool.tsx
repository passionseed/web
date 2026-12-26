"use client";

import { useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import type { Moment, Tool, ToolState } from "@/lib/next/types";
import type { ToolTap } from "@/lib/next/world/actions/partner";
import { dayOf } from "@/lib/next/world/dates";
import { PrintedSheet } from "./PrintedSheet";
import styles from "./tools.module.css";

interface Props {
  tool: Tool;
  state: ToolState;
  now: Moment;
  onTap: (tap: ToolTap) => void;
  preview?: boolean;
}

/** False on the server, where there's no body to print from. */
const useInBrowser = () => useSyncExternalStore(() => () => {}, () => true, () => false);

/**
 * The paper version: the sheet, a way to print it, and one button for "used one", since
 * paper can't count itself. A copy sits straight under <body> so printing gets only that.
 */
export function PaperTool({ tool, state, now, onTap, preview }: Props) {
  const inBrowser = useInBrowser();
  const used = state.uses[dayOf(now)] ?? 0;
  const poster = tool.kind === "answers";
  return (
    <>
      <div className={styles.paper}>
        <PrintedSheet tool={tool} heading={preview ? "h2" : "h1"} />
      </div>
      <button type="button" className={styles.print} onClick={() => window.print()}>พิมพ์</button>
      <div className={`${styles.used} ${preview ? "" : styles.sticky}`}>
        <button type="button" className={styles.go} onClick={() => onTap({ do: "sheet" })}>
          {poster ? "มีคนยืนอ่าน" : "ใช้ไปหนึ่งใบ"}
        </button>
        <p className={styles.usedCount} aria-live="polite">
          {poster ? `วันนี้ ${used} คน` : `วันนี้ใช้ไป ${used} ใบ`}
        </p>
      </div>
      {inBrowser &&
        createPortal(
          <div className={`${styles.printRoot} ${tool.big ? styles.big : ""}`}>
            {/* Here and not in the stylesheet, so other pages keep their own print margins. */}
            <style>{"@media print { @page { size: A4; margin: 8mm; } }"}</style>
            <PrintedSheet tool={tool} heading="h2" />
          </div>,
          document.body
        )}
    </>
  );
}
