import Image from "next/image";
import type { ReactNode } from "react";

import { Wordmark } from "@/components/brand/Wordmark";
import { cancelledLineTh, RFW } from "@/components/request-for-winners/facts";
import m from "@/components/shift/high/map/map.module.css";

import { DEMO_DAY_ON, DEMO_DAY_TH, FIRST_CLASS_ON, HELP, longDayTh } from "./content";
import { deckThai } from "./fonts";
import g from "./guide.module.css";
import { ASK_ROOM, STEPS, type Step } from "./guideSteps";

/**
 * The orientation deck as a page to scroll and follow alone, phone first. It shares the deck's look,
 * font and content (content.ts). The steps are in guideSteps.ts. No motion: people read it while
 * switching to the real pages and back.
 */
export function OrientationGuide() {
  const cancelled = cancelledLineTh();
  return (
    <main className={`${deckThai.variable} ${g.page}`}>
      <div className={m.stars} aria-hidden="true" />
      <div className={m.light} aria-hidden="true" />
      <div className={g.wrap}>
        <header className={g.head}>
          <div className={g.brand}>
            <Wordmark className={g.wordmark} />
            {/* Goes away once Big has approved the Thai. */}
            <span className={g.draft}>DRAFT</span>
          </div>
          <h1 className={g.h1}>คู่มือเริ่มต้น SHIFT High</h1>
          <p className={g.lead}>ทำตามทีละข้อ ไม่ได้มาวันปฐมนิเทศก็เริ่มจากตรงนี้ได้เลย</p>
          <nav aria-label="ขั้นตอน" className={g.toc}>
            {FIRST_CLASS_ON && <p className={g.tocTitle}>ทำก่อนเจอกัน{longDayTh(FIRST_CLASS_ON)}</p>}
            <ol>
              {STEPS.map((step, i) => (
                <li key={step.id}>
                  <a href={`#${step.id}`}>
                    <span className={g.n}>{i + 1}</span>
                    {step.short}
                  </a>
                </li>
              ))}
            </ol>
            <p className={g.tocMore}>
              <a href="#dates">วันเรียน</a>
              <a href="#mentors">พี่ช่วยอะไรได้บ้าง</a>
              <a href="#ask">ถามที่ไหน</a>
            </p>
          </nav>
        </header>

        {STEPS.map((step, i) => (
          <StepSection key={step.id} step={step} n={i + 1} />
        ))}

        <section id="dates" className={g.block}>
          <h2 className={g.h2}>วันเรียน</h2>
          <dl className={g.dates}>
            {FIRST_CLASS_ON && (
              <div>
                <dt>{longDayTh(FIRST_CLASS_ON)}</dt>
                <dd>
                  เรียนวันแรก {RFW.sessionTime} น. {RFW.formatTh}
                </dd>
              </div>
            )}
            {DEMO_DAY_ON && (
              <div>
                <dt>{longDayTh(DEMO_DAY_ON)}</dt>
                <dd>Demo Day {DEMO_DAY_TH}</dd>
              </div>
            )}
          </dl>
          {RFW.scheduleTh && <p className={g.p}>{RFW.scheduleTh}</p>}
          {cancelled && <p className={g.strong}>{cancelled}</p>}
        </section>

        <section id="mentors" className={g.block}>
          <h2 className={g.h2}>พี่ช่วยอะไรได้บ้าง</h2>
          <p className={g.p}>พี่อ่านคำตอบที่ทีมส่ง แล้วให้ผ่าน หรือส่งกลับพร้อมโน้ตว่าควรดูตรงไหนต่อ พี่จะถามให้คิด ไม่ได้คิดแทน</p>
          <ul className={g.help}>
            {HELP.map((item) => (
              <li key={item.title}>
                <b>{item.title}</b>
                {item.body && <span>{item.body}</span>}
              </li>
            ))}
          </ul>
        </section>

        <section id="ask" className={g.block}>
          <h2 className={g.h2}>
            <span>
              สงสัยอะไร ถามใน <span className={g.room}>{ASK_ROOM}</span>
            </span>
          </h2>
          <p className={g.p}>ถามในห้องรวมบน Discord ได้เลย คนที่ติดเรื่องเดียวกันจะได้เห็นคำตอบด้วย</p>
          <p className={g.p}>ไม่เห็นห้องนี้ แปลว่ายังไม่ได้สิทธิ์ของรอบ 1 บอกในกลุ่มแชตที่ส่งคู่มือนี้มาให้</p>
          <p className={g.strong}>ไม่ต้องทักพี่หรือผู้ใหญ่คนไหนเป็นการส่วนตัว</p>
          <p className={g.soft}>ยังไม่ได้อยู่ใน Discord? ลิงก์เข้าอยู่ในหน้าที่ขึ้นหลังสมัคร SHIFT High</p>
        </section>
      </div>
    </main>
  );
}

/** `**x**` in a step's text is a button's name on the real screen. */
function withButtons(text: string): ReactNode {
  return text.split("**").map((part, i) =>
    i % 2 ? (
      <b key={i} className={g.key}>
        {part}
      </b>
    ) : (
      part
    ),
  );
}

function StepSection({ step, n }: { step: Step; n: number }) {
  return (
    <section id={step.id} className={g.step}>
      <div className={g.words}>
        <h2 className={g.h2}>
          <span className={g.n}>{n}</span>
          {step.title}
        </h2>
        {step.lead && <p className={g.p}>{step.lead}</p>}
        <ol className={g.todo}>
          {step.todo.map((line) => (
            <li key={line}>{withButtons(line)}</li>
          ))}
        </ol>
        {step.terms && (
          <dl className={g.terms}>
            {step.terms.map((term) => (
              <div key={term.name}>
                <dt>{term.name}</dt>
                <dd>{term.means}</dd>
              </div>
            ))}
          </dl>
        )}
        {step.note && <p className={g.soft}>{step.note}</p>}
      </div>
      <figure className={g.shots}>
        {/* Test students tapped the pictures: they show real buttons. */}
        <p className={g.sample}>ภาพตัวอย่าง กดในภาพไม่ได้</p>
        {step.shots.map((shot) => (
          <Image key={shot.file} src={shot.file} alt={shot.alt} width={shot.width} height={shot.height} sizes="(min-width: 900px) 390px, 100vw" />
        ))}
        {step.caption && <figcaption className={g.soft}>{step.caption}</figcaption>}
      </figure>
      <div className={g.after}>
        <a className={g.btn} href={step.button.href} target="_blank" rel="noopener">
          {step.button.label}
        </a>
        <details className={g.stuck}>
          <summary>ติดตรงนี้?</summary>
          <dl>
            {step.stuck.map((item) => (
              <div key={item.when}>
                <dt>{item.when}</dt>
                <dd>{item.fix}</dd>
              </div>
            ))}
            <div>
              <dt>ยังไม่ได้อยู่ดี</dt>
              <dd>ถามใน {ASK_ROOM} พร้อมแคปหน้าจอ</dd>
            </div>
          </dl>
        </details>
      </div>
    </section>
  );
}
