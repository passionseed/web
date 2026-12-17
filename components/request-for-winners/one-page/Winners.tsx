import { RFW, SOON_TH, priceLine } from "../facts";

import { COPY } from "./copy";
import styles from "./page.module.css";

/**
 * Request for Winners: the free way in for contest winners, with its own button to LINE. The free
 * form (#apply) stays as the second way. Which contests count is (fill in) in facts.ts.
 */
export function Winners() {
  const { title, line, form, steps, elemental, contests, askContest } = COPY.winners;
  return (
    <section id="winners" className={styles.winners} data-rfw-section="winners">
      <div className={styles.inner}>
        <p className={styles.winnersName} lang="en">
          {RFW.name}
        </p>
        <h2 className={styles.h2}>{title}</h2>
        <p className={styles.figure}>
          {priceLine(RFW.winnersPriceBaht) ?? SOON_TH} <span>สำหรับผู้ชนะการแข่งขัน</span>
        </p>
        <ol className={styles.winnersSteps}>
          {steps.map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ol>
        <p className={styles.body}>
          {elemental}
          <br />
          {RFW.whichContestsTh ? `${contests}: ${RFW.whichContestsTh}` : askContest}
        </p>
        <p className={styles.actions}>
          <a href={RFW.lineUrl} data-rfw-cta="winners_line" target="_blank" rel="noopener noreferrer" className={styles.lineButton}>
            {line}
          </a>
          <a href="#apply" data-rfw-cta="winners_form" className={styles.link}>
            {form}
          </a>
        </p>
      </div>
    </section>
  );
}
