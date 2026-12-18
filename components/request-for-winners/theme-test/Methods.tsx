import { ClipboardCheck, Ear, Repeat, Scale, Wrench } from "lucide-react";
import type { ReactNode } from "react";

import { RFW } from "../facts";

import { COPY } from "./copy";
import styles from "./theme.module.css";

/**
 * The four methods mentors use with a team, each drawn as what the team does (from #762, kept by Big
 * on 2026-12-18). Only methods the brain or facts.ts backs: the riskiest assumption first (Big,
 * 2026-11-29), interviews about what really happened (SHIFT day 1), the feedback loop (Angpao,
 * 2026-12-16) and profit per unit (journey.ts, Big 2026-12-14). The Mom Test by name and jobs to be
 * done wait for Big's yes. Plain boxes and one static SVG: nothing here repaints on scroll.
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
      <svg viewBox="0 0 320 290" aria-hidden="true">
        <g fill="none" stroke="#ff8fb0" strokeWidth="5">
          <path d="M240 34 C 274 56, 290 96, 286 146" />
          <path d="M226 270 C 190 284, 130 284, 106 274" />
          <path d="M34 170 C 30 116, 44 66, 68 46" />
        </g>
        <g fill="#ff8fb0">
          <path d="M273.5 145 L298.5 147 L284.4 166 Z" />
          <path d="M112.8 263.5 L103.2 286.5 L89.5 267.3 Z" />
          <path d="M60 36.4 L76 55.6 L83.4 33.2 Z" />
        </g>
      </svg>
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
      {RFW.goalTh && (
        <p className={styles.lapGoal}>
          เป้าหมายเดือนแรก
          <br />
          {RFW.goalTh}
        </p>
      )}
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
    <section className={styles.card} data-rfw-section="methods">
      <h2 className={styles.cardTitle}>
        <Wrench aria-hidden="true" />
        {COPY.methods.title}
      </h2>
      <ol className={styles.methods}>
        {METHODS.map((m, i) => (
          <li key={m.key}>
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
