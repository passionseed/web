import { Building2, Check, HandCoins, HeartPulse, RefreshCcw, Scale, SearchCheck, Send, ShieldCheck, Sparkles, Users, X, type LucideIcon } from "lucide-react";

import { RFW } from "../facts";

import styles from "./theme.module.css";
import { IcebergArt, TrashArt, ValueArt } from "./Vectors";

/**
 * Why the program exists, as two pictures, shown before what the team helps with.
 * The idea is Angpao's (2026-12-16): AI makes most projects easy to build, the hard part is bringing
 * one to real use, and that is what separates a student project that ends in the bin from one with
 * real value. The examples and the Thai wording below are a first draft written from that brief and
 * are waiting for his review. None of it is a number, a date or a promise. The example project at
 * the end is the exception: it is a fact from facts.ts.
 */

/** What a project still needs after it is built, in the order the iceberg numbers them. */
const NEEDS: { icon: LucideIcon; title: string; body: string }[] = [
  { icon: Users, title: "คนใช้จริง", body: "รู้ว่าใครคือคนใช้ และได้คุยกับเขาจริง" },
  { icon: SearchCheck, title: "ปัญหาที่มีอยู่จริง", body: "พิสูจน์ว่ามีคนเจอปัญหานี้จริง ไม่ใช่แค่เราคิดเอง" },
  { icon: RefreshCcw, title: "Feedback ที่วนกลับมา", body: "ให้คนลองใช้ รับ feedback แล้วกลับมาแก้ ทำซ้ำไปเรื่อย ๆ" },
  { icon: Send, title: "ทางไปถึงคนใช้", body: "ทำให้คนที่ควรได้ใช้ รู้จักและเข้าถึงได้" },
  { icon: ShieldCheck, title: "ใช้ได้ทุกวัน ไม่ใช่แค่วันเดโม", body: "ระบบไม่ล่ม และมีคนดูแลต่อหลังงานจบ" },
  { icon: HandCoins, title: "เหตุผลให้ไปต่อ", body: "มีรายได้ ผู้สนับสนุน หรือทีมที่ตั้งใจทำต่อ" },
];

/** The same four questions, answered by each kind of project. */
const VERSUS: { trash: string; value: string }[] = [
  { trash: "ทำเพื่อส่งงานหรือแข่งให้จบ", value: "ทำเพื่อคนที่จะใช้จริง" },
  { trash: "จบที่วันพรีเซนต์", value: "เริ่มจริงหลังวันพรีเซนต์" },
  { trash: "คนที่เคยเห็นมีแค่ทีมกับกรรมการ", value: "มีคนใช้จริง และกลับมาใช้อีก" },
  { trash: "วัดจากคะแนนและสไลด์", value: "วัดจากการใช้งานและ feedback" },
];

export function ShiftHighWhy() {
  return (
    <>
      <section className={styles.card}>
        <h2 className={styles.cardTitle}>
          <Sparkles aria-hidden="true" />
          <span>สร้างด้วย AI ง่ายขึ้นมาก แต่ใช้งานจริงต้องมีมากกว่านั้น</span>
        </h2>
        <p className={styles.body}>ทุกวันนี้ project ส่วนใหญ่สร้างให้เสร็จได้ง่ายด้วย AI ส่วนที่ยากคือการพาไปถึงการใช้งานจริง</p>

        <div className={styles.iceberg}>
          <IcebergArt />
          <p className={styles.icebergTip}>
            <strong>สร้างให้เสร็จ</strong>
            AI ช่วยได้เยอะ
          </p>
          <p className={styles.icebergDeep}>
            <strong>พาไปใช้งานจริง</strong>
            ส่วนที่ใหญ่กว่ามาก
          </p>
        </div>

        <ol className={styles.needs}>
          {NEEDS.map(({ icon: Icon, title, body }, i) => (
            <li key={title}>
              <span className={styles.needNumber}>{i + 1}</span>
              <div>
                <h3>
                  <Icon aria-hidden="true" />
                  {title}
                </h3>
                <p>{body}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section className={styles.card}>
        <h2 className={styles.cardTitle}>
          <Scale aria-hidden="true" />
          <span>ต่างกันตรงไหน</span>
        </h2>
        <div className={styles.versus}>
          <div className={`${styles.versusHead} ${styles.versusTrash}`}>
            <TrashArt />
            <h3>project ที่จบแล้วทิ้ง</h3>
          </div>
          <div className={`${styles.versusHead} ${styles.versusValue}`}>
            <ValueArt />
            <h3>project ที่มีคุณค่าจริง</h3>
          </div>
          {VERSUS.map((row) => (
            <div key={row.trash} className={styles.versusRow}>
              <p className={styles.versusTrash}>
                <X aria-hidden="true" />
                {row.trash}
              </p>
              <p className={styles.versusValue}>
                <Check aria-hidden="true" />
                {row.value}
              </p>
            </div>
          ))}
        </div>
      </section>

      {RFW.example && (
        <section className={styles.card}>
          <h2 className={styles.cardTitle}>
            <HeartPulse aria-hidden="true" />
            <span>ตัวอย่าง project ที่ไปถึงการใช้งานจริง</span>
          </h2>
          <figure className={styles.example}>
            {/* Already sized and compressed: next/image adds nothing here. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={RFW.example.image} alt={`หน้าจอของ ${RFW.example.name} ${RFW.example.whatTh}`} width={910} height={550} loading="lazy" decoding="async" />
            <figcaption>
              <strong>{RFW.example.name}</strong>
              {RFW.example.whatTh}
            </figcaption>
          </figure>
          {/* from the project to the people who use it, one dot for each week */}
          <div className={styles.exampleTrack} aria-hidden="true">
            <span className={styles.exampleEnd}>
              <HeartPulse />
            </span>
            <span className={styles.exampleLine}>
              {Array.from({ length: RFW.example.weeks }, (_, i) => (
                <i key={i} />
              ))}
            </span>
            <span className={styles.exampleEnd}>
              <Building2 />
            </span>
          </div>
          <p className={styles.exampleFact}>
            <span className={styles.statBig}>{RFW.example.weeks} สัปดาห์</span>
            ร่วมมือและนำไปทดสอบกับ {RFW.example.partner} {RFW.example.partnerTh} ภายในเวลา {RFW.example.weeks} สัปดาห์
          </p>
        </section>
      )}
    </>
  );
}
