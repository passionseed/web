import { ClipboardCheck, Ear, Repeat, Scale, Wrench } from "lucide-react";
import type { ReactNode } from "react";

import { COPY } from "./copy";
import styles from "./theme.module.css";

/**
 * The four methods mentors use with a team, each drawn as what the team does (from #762, kept by Big
 * on 2026-12-18). Only methods the brain or facts.ts backs: the riskiest assumption first (Big,
 * 2026-11-29), interviews about what really happened (SHIFT day 1), the feedback loop (Angpao,
 * 2026-12-16) and profit per unit (journey.ts, Big 2026-12-14). The Mom Test by name and jobs to be
 * done wait for Big's yes. Plain boxes and one static image: nothing here repaints on scroll. On a
 * phone the four sit in a row that snaps card by card, the next one peeking in from the right.
 */

/** Everything a team believes, piled on the one belief the rest needs. */
function Pile() {
  const { pile, first, card } = COPY.risk;
  return (
    <>
      <ol className={styles.pile} aria-label={COPY.methods.example}>
        {pile.map((belief, i) => (
          <li key={belief} className={i === pile.length - 1 ? styles.pileBase : undefined}>
            {belief}
          </li>
        ))}
      </ol>
      <p className={styles.pileFirst}>
        <span aria-hidden="true">↑</span> {first}
      </p>
      <div className={styles.blank}>
        <p>{card.title}</p>
        <dl>
          {card.rows.map(([lead, gap]) => (
            <div key={lead}>
              <dt>{lead}</dt>
              <dd>{gap}</dd>
            </div>
          ))}
        </dl>
      </div>
    </>
  );
}

/** The same talk, opened two ways: one earns praise, one earns a story you can dig into. */
function Questions() {
  const { bad, good, then } = COPY.listen;
  return (
    <div className={styles.talk}>
      <div className={styles.talkBad}>
        <p className={styles.bubble}>
          <s>{bad.q}</s>
        </p>
        <p className={styles.gets}>{bad.gets}</p>
      </div>
      <div className={styles.talkGood}>
        <p className={styles.bubble}>{good.q}</p>
        <p className={styles.gets}>{good.gets}</p>
        <ul>
          {then.map((q) => (
            <li key={q} className={styles.bubble}>
              {q}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

/** One lap: build, let a real person try, fix, and round again. */
function Loop() {
  return (
    <div className={styles.lap}>
      {/* eslint-disable-next-line @next/next/no-img-element -- the rocket going round, clockwise: build, measure, learn */}
      <img src="/shift-high/scene/orbit.webp" width={640} height={640} alt="" aria-hidden="true" loading="lazy" decoding="async" />
      <ol>
        {COPY.loop.steps.map((s) => (
          <li key={s.en}>
            <strong>
              {s.th} <span lang="en">{s.en}</span>
            </strong>
            {s.body}
          </li>
        ))}
      </ol>
    </div>
  );
}

/** One unit sold, twice, under the same price line: the cost stops before it, or runs past it. */
function Unit() {
  const { price, cost, profit, loss, good, bad } = COPY.money;
  return (
    <div className={styles.unit}>
      <p className={styles.unitPrice}>{price}</p>
      <div className={styles.unitBar}>
        <span className={styles.unitCost}>{cost}</span>
        <span className={styles.unitProfit}>{profit}</span>
      </div>
      <p className={styles.unitNote}>{good}</p>
      <p className={styles.unitPrice}>{price}</p>
      <div className={styles.unitBar}>
        <span className={`${styles.unitCost} ${styles.unitCostOver}`} />
        <span className={styles.unitLoss}>{loss}</span>
      </div>
      <p className={styles.unitCostLine}>{cost}</p>
      <p className={styles.unitNote}>{bad}</p>
    </div>
  );
}

const METHODS: { key: string; en: string; title: string; body: string; icon: ReactNode; art: ReactNode }[] = [
  { key: "risk", ...COPY.risk, icon: <ClipboardCheck aria-hidden="true" />, art: <Pile /> },
  { key: "listen", ...COPY.listen, icon: <Ear aria-hidden="true" />, art: <Questions /> },
  { key: "loop", ...COPY.loop, icon: <Repeat aria-hidden="true" />, art: <Loop /> },
  { key: "money", ...COPY.money, icon: <Scale aria-hidden="true" />, art: <Unit /> },
];

export function Methods() {
  return (
    <section className={styles.methodsSection} data-rfw-section="methods">
      <h2 className={styles.cardTitle}>
        <Wrench aria-hidden="true" />
        {COPY.methods.title}
      </h2>
      {/* One card per method, side by side: a swipe on a phone instead of four screens of scrolling. */}
      <ol className={styles.methods} tabIndex={0} aria-label={COPY.methods.title}>
        {METHODS.map((m, i) => (
          <li key={m.key} className={styles.method}>
            <h3 className={styles.methodTitle}>
              {i + 1}. {m.title}
            </h3>
            <p className={styles.english} lang="en">
              {m.en}
            </p>
            <p className={styles.body}>{m.body}</p>
            <div className={styles.methodArt}>{m.art}</div>
          </li>
        ))}
      </ol>
    </section>
  );
}
