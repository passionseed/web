import { Trophy } from "lucide-react";

import { APPLY_LABEL } from "../parts";
import { RFW, SOON_TH, priceLine } from "../facts";

import { COPY } from "./copy";
import styles from "./theme.module.css";

/**
 * Request for Winners: the free way in for contest winners, with its own button to LINE (from #762).
 * The free form (#apply) stays as the second way. Only Elemental winners join free (Big, 2026-12-18).
 */
export function Winners() {
  const { title, same, line, form, steps, otherContest } = COPY.winners;
  return (
    <section id="winners" className={`${styles.card} ${styles.winners}`} data-rfw-section="winners">
      <h2 className={styles.cardTitle}>
        <Trophy aria-hidden="true" />
        {title}
      </h2>
      <p className={styles.figure}>
        {priceLine(RFW.winnersPriceBaht) ?? SOON_TH} <span>สำหรับทีมที่ได้รางวัลจาก {RFW.whichContestsTh}</span>
      </p>
      <p className={styles.body}>
        <span lang="en">{RFW.name}</span>: {same}
      </p>
      <ol className={styles.winnersSteps}>
        {steps.map((s) => (
          <li key={s}>{s}</li>
        ))}
      </ol>
      <p className={styles.body}>
        {otherContest} {priceLine(RFW.priceBaht)}{" "}
        <a href="#pay" data-rfw-cta="winners_pay" className={styles.link}>
          {APPLY_LABEL}
        </a>
      </p>
      <p className={styles.actions}>
        <a href={RFW.lineUrl} data-rfw-cta="winners_line" target="_blank" rel="noopener noreferrer" className={styles.lineButton}>
          {line}
        </a>
        <a href="#apply" data-rfw-cta="winners_form" className={styles.link}>
          {form}
        </a>
      </p>
    </section>
  );
}

/**
 * Both ways in, at the top and at the end, so a winner is never left with only the paid button. The
 * price stands next to the paid link, not on it (Big, 2026-12-16). On /request-for-winners the free
 * way leads.
 */
export function WaysIn({ at, winnersFirst }: { at: "hero" | "final"; winnersFirst: boolean }) {
  const pay = (
    <a href="#pay" data-rfw-cta={at} className={winnersFirst ? styles.link : styles.mainButton}>
      {APPLY_LABEL}
      {!winnersFirst && <span aria-hidden="true"> →</span>}
    </a>
  );
  const free = (
    <a href="#winners" data-rfw-cta={`${at}_winners`} className={winnersFirst ? styles.mainButton : styles.link}>
      {COPY.winnersHook}
      {winnersFirst && <span aria-hidden="true"> →</span>}
    </a>
  );
  return (
    <div className={styles.ways}>
      {winnersFirst ? (
        <>
          {free}
          <p>
            {COPY.notWinner} {priceLine(RFW.priceBaht)} {pay}
          </p>
        </>
      ) : (
        <>
          {pay}
          <p>{free}</p>
        </>
      )}
    </div>
  );
}
