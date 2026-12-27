"use client";

import type { CSSProperties } from "react";

import { ELEMENT_COLOURS } from "@/bot/assets/elemental/sprites";
import { ELEMENT_LABELS } from "@/lib/elemental/core/elements";

import { ISLAND_COPY } from "../copy";
import styles from "../island.module.css";
import type { PlotSheetModel } from "../model";
import { SheetFrame } from "./SheetFrame";

/**
 * One plot's sheet: the team's name as the map shows it, its element, the
 * tree's stage and which of the board's 7 columns are written. Everyone sees
 * that much. Only the signed-in student's own plot (`mine`) adds its empty
 * columns and the button to their team board. Never a member or a person.
 * It opens over the map in SheetFrame (a bottom sheet on a phone, a side
 * panel from 768px); Escape, the close button or a tap outside closes it, and
 * focus comes back to the plot (`returnFocus`).
 */
export interface PlotSheetProps {
  sheet: PlotSheetModel;
  mine: { boardHref: string | null } | null;
  onClose: () => void;
  /** The plot's button on the map, for focus to come back to. */
  returnFocus?: () => HTMLElement | null;
}

const HOME_HREF = "/hackathon/elemental/home";

export function PlotSheet({ sheet, mine, onClose, returnFocus }: PlotSheetProps) {
  const titleId = `plot-sheet-${sheet.slot}`;

  const empty = sheet.columns.filter((c) => !c.filled);
  const style = { "--el": ELEMENT_COLOURS[sheet.element].cloth } as CSSProperties;

  return (
    <SheetFrame labelledBy={titleId} onClose={onClose} returnFocus={returnFocus} style={style} testId="plot-sheet">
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
    </SheetFrame>
  );
}
