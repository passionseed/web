import Link from "next/link";

import { Wordmark } from "@/components/brand/Wordmark";
import { highAnuphan } from "@/components/shift/high/fonts";
import { formatThaiDate } from "@/lib/content/shift-cohort";

import { DeadlineLine } from "../DeadlineLine";
import { RFW, priceLine } from "../facts";
import { APPLY_LABEL } from "../parts";
import { RfwPaySheet } from "../RfwPaySheet";
import { questions } from "../RfwQuestions";
import { RfwTracker } from "../RfwTracker";

import { Calendar } from "./Calendar";
import { COPY, NEEDS } from "./copy";
import { Methods } from "./Methods";
import styles from "./page.module.css";
import { SessionSteps } from "./SessionSteps";
import { Winners } from "./Winners";

/** Answered in the winners' section instead. */
const NOT_HERE = ["who", "elemental"];

/** Price, length, place and dates. A fact that is still unknown leaves its row out. */
function offerRows(): [string, string][] {
  const mentor = RFW.helpTh?.find((h) => h.key === "tools");
  const rows: [string, string | null | undefined][] = [
    ["เริ่ม", RFW.startsOn && `${formatThaiDate(RFW.startsOn)} พร้อมกันทุกทีม`],
    ["ที่ไหน", RFW.formatTh],
    ["Mentor", RFW.mentorPerWeek && `สัปดาห์ละ ${RFW.mentorPerWeek} ครั้ง ${mentor?.body ?? ""}`],
    ["Demo Day", RFW.demoDayOn && [formatThaiDate(RFW.demoDayOn), RFW.demoDayTh].filter(Boolean).join(" ")],
  ];
  return rows.filter((row): row is [string, string] => Boolean(row[1]));
}

function Offer() {
  const price = priceLine(RFW.priceBaht);
  return (
    <section className={styles.section} data-rfw-section="offer">
      {price && (
        <p className={styles.figure}>
          {price}{" "}
          <span>
            ตลอด {RFW.weeks} สัปดาห์ {RFW.payTh}
          </span>
        </p>
      )}
      <dl className={styles.offer}>
        {offerRows().map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <DeadlineLine className={styles.body} />
    </section>
  );
}

function Why() {
  return (
    <section className={styles.section} data-rfw-section="why">
      <h2 className={styles.h2}>{COPY.why.title}</h2>
      <p className={styles.body}>{COPY.why.body}</p>
      <ol className={styles.needs}>
        {NEEDS.map((n) => (
          <li key={n.title}>
            <strong>{n.title}</strong>
            {n.body}
          </li>
        ))}
      </ol>
    </section>
  );
}

function Example() {
  const ex = RFW.example;
  if (!ex) return null;
  return (
    <section className={styles.section} data-rfw-section="example">
      <h2 className={styles.h2}>{COPY.example}</h2>
      <figure className={styles.example}>
        {/* Already sized and compressed: next/image adds nothing here. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={ex.image} alt={`หน้าจอของ ${ex.name} ${ex.whatTh}`} width={910} height={550} loading="lazy" decoding="async" />
        <figcaption>
          <strong>{ex.name}</strong> {ex.whatTh} ร่วมมือและนำไปทดสอบกับ {ex.partner} {ex.partnerTh} ภายในเวลา {ex.weeks} สัปดาห์
        </figcaption>
      </figure>
    </section>
  );
}

function Faq() {
  return (
    <section className={styles.section} data-rfw-section="questions">
      <h2 className={styles.h2}>{COPY.faq}</h2>
      <div className={styles.faq}>
        {questions()
          .filter(({ key }) => !NOT_HERE.includes(key))
          .map(({ key, q, a }, i) => (
            <details key={key} open={i === 0}>
              <summary>{q}</summary>
              <p>{a}</p>
            </details>
          ))}
      </div>
      <p className={styles.body}>
        ยังไม่แน่ใจว่าเหมาะไหม?{" "}
        <a href="#talk" data-rfw-cta="questions_talk" className={styles.link}>
          คุยกับทีมก่อน
        </a>
      </p>
    </section>
  );
}

/**
 * Both ways in, side by side at the top and at the end, so a winner is never left with only the paid
 * button. The price stands next to the paid link, not on it (Big, 2026-12-16).
 */
function WaysIn({ at, winnersFirst }: { at: "hero" | "final"; winnersFirst: boolean }) {
  const pay = (
    <a href="#pay" data-rfw-cta={at} className={winnersFirst ? styles.link : styles.mainButton}>
      {APPLY_LABEL}
    </a>
  );
  const free = (
    <a href="#winners" data-rfw-cta={`${at}_winners`} className={winnersFirst ? styles.mainButton : styles.link}>
      {COPY.winnersHook}
    </a>
  );
  return (
    <p className={styles.actions}>
      {winnersFirst ? (
        <>
          {free}
          <span>
            {COPY.notWinner} {priceLine(RFW.priceBaht)} {pay}
          </span>
        </>
      ) : (
        <>
          {pay}
          {free}
        </>
      )}
    </p>
  );
}

/**
 * One page for SHIFT High and Request for Winners, which are the same program (Big, 2026-12-07 and
 * 2026-12-17). /shift-high and /request-for-winners both show it; `winnersFirst` only moves the
 * winners' section to the top, so a winner never meets the paid button first.
 *
 * Nothing here moves, blurs, blends or is painted behind the page, so a fast scroll on a phone only
 * shifts finished tiles. Keep it that way: __tests__/one-page.test.ts fails on those CSS properties.
 */
export function ShiftHighPage({ winnersFirst = false }: { winnersFirst?: boolean }) {
  const facts = [`${RFW.weeks} สัปดาห์`, RFW.formatTh, !winnersFirst && priceLine(RFW.priceBaht)].filter(Boolean).join(" · ");
  return (
    <main className={`${highAnuphan.variable} ${styles.page}`}>
      {/* Both addresses count as the funnel's "info" page; page_path and the button names tell them apart. */}
      <RfwTracker page="info" />
      <header className={styles.hero}>
        <div className={styles.inner}>
          <Link href="/" className={styles.home}>
            <Wordmark />
          </Link>
          <h1>
            <span className={styles.name} lang="en">
              Shift[High]
            </span>
            <span className={styles.tagline}>{COPY.tagline}</span>
          </h1>
          <p className={styles.forWho}>
            {COPY.forWho}
            <br />
            {facts}
          </p>
          <WaysIn at="hero" winnersFirst={winnersFirst} />
        </div>
        <SessionSteps />
      </header>

      {winnersFirst && <Winners />}
      <Offer />
      <Why />
      <Methods />
      <Example />
      <Calendar />
      {!winnersFirst && <Winners />}
      <Faq />

      <footer className={styles.finale} data-rfw-section="final">
        <div className={styles.inner}>
          <h2 className={styles.finaleTitle}>{COPY.tagline}</h2>
          <WaysIn at="final" winnersFirst={winnersFirst} />
          <p className={styles.footLinks}>
            <Link href="/request-for-winners/parent" data-rfw-cta="final_parent" className={styles.link}>
              สำหรับผู้ปกครอง
            </Link>
            <a href={RFW.lineUrl} data-rfw-cta="final_line" target="_blank" rel="noopener noreferrer" className={styles.link}>
              LINE @passionseed
            </a>
          </p>
        </div>
      </footer>
      <RfwPaySheet openOnHash />
    </main>
  );
}
