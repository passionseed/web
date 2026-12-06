"use client";

import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";

import { ISLAND_COPY } from "../copy";
import styles from "../island.module.css";

/**
 * A sheet over the full-screen island: from the bottom on a phone (the map
 * still showing above it), a side panel from 768px. Focus moves to its close
 * button; Escape, the close button or a tap outside closes it, and focus goes
 * back to `returnFocus()` (the plot that opened it) or else to whatever had it.
 */
export interface SheetFrameProps {
  /** Id of the heading that names the dialog. */
  labelledBy: string;
  onClose: () => void;
  /** Where focus lands on close; null or absent: the element that had it when the sheet opened. */
  returnFocus?: () => HTMLElement | null;
  style?: CSSProperties;
  testId?: string;
  children: ReactNode;
}

export function SheetFrame({ labelledBy, onClose, returnFocus, style, testId, children }: SheetFrameProps) {
  const close = useRef<HTMLButtonElement>(null);
  const back = useRef(returnFocus);
  back.current = returnFocus;

  useEffect(() => {
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    close.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      (back.current?.() ?? opener)?.focus({ preventScroll: true });
    };
  }, [onClose]);

  return (
    <div className={styles.sheetLayer}>
      <div className={styles.sheetBackdrop} onClick={onClose} aria-hidden="true" />
      <section className={styles.sheet} role="dialog" aria-modal="true" aria-labelledby={labelledBy} style={style} data-testid={testId}>
        <button ref={close} type="button" className={styles.sheetClose} onClick={onClose}>
          {ISLAND_COPY.close}
        </button>
        {children}
      </section>
    </div>
  );
}
