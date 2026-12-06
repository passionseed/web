"use client";

import { useEffect, useRef, type CSSProperties } from "react";

import { ELEMENT_COLOURS } from "@/bot/assets/elemental/sprites";
import { ELEMENT_LABELS } from "@/lib/elemental/core/elements";

import { ISLAND_COPY } from "../copy";
import styles from "../island.module.css";
import type { PlotSheetModel } from "../model";

/**
 * One plot's sheet: the team's name as the map shows it, its element, the
 * tree's stage and which of the board's 7 columns are written. Everyone sees
 * that much. Only the signed-in student's own plot (`mine`) adds its empty
 * columns and the button to their team board. Never a member or a person.
 * Escape, the close button or a tap outside closes it; focus comes back to
 * the plot that opened it.
 */
export interface PlotSheetProps {
  sheet: PlotSheetModel;
  mine: { boardHref: string | null } | null;
  onClose: () => void;
}

const HOME_HREF = "/hackathon/elemental/home";

export function PlotSheet({ sheet, mine, onClose }: PlotSheetProps) {
  const close = useRef<HTMLButtonElement>(null);
  const titleId = `plot-sheet-${sheet.slot}`;

  useEffect(() => {
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    close.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      opener?.focus({ preventScroll: true });
    };
  }, [onClose]);

  const empty = sheet.columns.filter((c) => !c.filled);
  const style = { "--el": ELEMENT_COLOURS[sheet.element].cloth } as CSSProperties;

  return (
    <div className={styles.sheetLayer}>
      <div className={styles.sheetBackdrop} onClick={onClose} aria-hidden="true" />
      <section className={styles.sheet} role="dialog" aria-modal="true" aria-labelledby={titleId} style={style} data-testid="plot-sheet">
        <header className={styles.sheetHead}>
          <div className={styles.sheetTitle}>
            <span className={styles.element}>
              <span className={styles.swatch} aria-hidden="true" />
              {ELEMENT_LABELS[sheet.element].th}
              {mine ? <span className={styles.mineTag}>{ISLAND_COPY.mine}</span> : null}
            </span>
            <h2 id={titleId} className={styles.sheetName}>
              {sheet.name}
            </h2>
          </div>
          <button ref={close} type="button" className={styles.sheetClose} onClick={onClose}>
            {ISLAND_COPY.close}
          </button>
        </header>
        <p className={styles.sheetLine}>
          <span>{ISLAND_COPY.sheetStage(sheet.stage)}</span>
          {sheet.columnsKnown ? <span>{ISLAND_COPY.sheetFilled(sheet.filled)}</span> : null}
        </p>
        {sheet.columnsKnown ? (
          <>
            <h3 className={styles.sheetSub}>{ISLAND_COPY.columnsHeading}</h3>
            <ol className={styles.sheetColumns}>
              {sheet.columns.map((c) => (
                <li key={c.zone} className={styles.sheetColumn} data-filled={c.filled ? "true" : "false"} data-zone={c.zone}>
                  <span className={styles.sheetMark} aria-hidden="true" />
                  <span className={styles.sheetColumnTitle}>{c.title}</span>
                  <span className={styles.sheetColumnState}>{c.filled ? ISLAND_COPY.columnFilled : ISLAND_COPY.columnEmpty}</span>
                </li>
              ))}
            </ol>
          </>
        ) : null}
        {mine ? (
          <div className={styles.sheetMine}>
            {sheet.columnsKnown ? (
              <p>{empty.length === 0 ? ISLAND_COPY.mineAllFilled : ISLAND_COPY.mineEmpty(empty.map((c) => c.title).join(", "))}</p>
            ) : null}
            {mine.boardHref ? (
              <a className={styles.boardButton} href={mine.boardHref}>
                {ISLAND_COPY.openBoard}
              </a>
            ) : (
              <p className={styles.sheetHint}>
                {ISLAND_COPY.noBoard} <a href={HOME_HREF}>{ISLAND_COPY.homeLink}</a>
              </p>
            )}
          </div>
        ) : null}
      </section>
    </div>
  );
}
