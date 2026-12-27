import Link from "next/link";

import { RFW, SOON_TH, priceLine } from "../facts";

import { COPY } from "./copy";
import { SLOTS } from "./slots";
import styles from "./theme.module.css";

/**
 * Request for Winners: the free way in for contest winners, as the second row of the price card
 * (2026-12-20, it was a card of its own), with its own button to LINE (from #762). The free form
 * (#apply) stays as the second way. `id="winners"` keeps every #winners link landing here.
 */
export function WinnersRow() {
  const { title, line, form, steps, anyContest } = COPY.winners;
  return (
    <div id="winners" className={`${styles.priceRow} ${styles.winners}`} data-rfw-section="winners">
      <h3>{title}</h3>
      <p className={styles.figure}>
        {priceLine(RFW.winnersPriceBaht) ?? SOON_TH} <span>{SLOTS.FREE_WHO}</span>
      </p>
      <ol className={styles.winnersSteps}>
        {steps.map((s) => (
          <li key={s}>{s}</li>
        ))}
      </ol>
      <p className={styles.body}>{anyContest}</p>
      <p className={styles.actions} data-way-in="">
        <a href={RFW.lineUrl} data-rfw-cta="winners_line" target="_blank" rel="noopener noreferrer" className={styles.lineButton}>
          {line}
        </a>
        <a href="#apply" data-rfw-cta="winners_form" className={styles.link}>
          {form}
        </a>
      </p>
    </div>
  );
}

/**
 * The three ways in, at the top and at the end (2026-12-20): a project that didn't win (paid), a
 * winner or finalist (free, the whole team), and no project yet (SHIFT). Each line is its own slot.
 * On /request-for-winners the free way leads.
 */
export function WaysIn({ at, winnersFirst }: { at: "hero" | "final"; winnersFirst: boolean }) {
  const pay = (
    <a href="#pay" data-rfw-cta={at} className={winnersFirst ? styles.link : styles.mainButton}>
      {SLOTS.S1_A}
      {!winnersFirst && <span aria-hidden="true"> →</span>}
    </a>
  );
  const free = (
    <a href="#winners" data-rfw-cta={`${at}_winners`} className={winnersFirst ? styles.mainButton : styles.link}>
      {SLOTS.S1_B}
      {winnersFirst && <span aria-hidden="true"> →</span>}
    </a>
  );
  return (
    <div className={styles.ways} data-way-in="" data-way-in-last={at === "final" ? "" : undefined}>
      {winnersFirst ? free : pay}
      <p>{winnersFirst ? pay : free}</p>
      <p>
        <Link href="/shift" data-rfw-cta={`${at}_shift`} className={styles.link}>
          {SLOTS.S1_C}
        </Link>
      </p>
    </div>
  );
}
