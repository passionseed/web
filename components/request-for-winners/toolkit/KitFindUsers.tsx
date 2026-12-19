import Link from "next/link";

import { KIT_FIND_USERS as KIT } from "./content";
import styles from "./toolkit.module.css";

/**
 * Kit 1, find real users: a sheet a team fills in (on screen or printed), a filled-in example, the
 * workshop clips, the safety line and when it's done. Free (Big, 2026-12-18). Teams in the round
 * bring the filled-in sheet to mentor time.
 */
export function KitFindUsers() {
  const { who, list, invite, ask, note } = KIT.steps;
  return (
    <>
      <header>
        <h1 className={styles.title}>{KIT.title}</h1>
        <p className={styles.lead}>{KIT.lead}</p>
      </header>

      <section className={`${styles.card} ${styles.done}`}>
        <strong>ถือว่าเสร็จเมื่อ</strong>
        <p className={styles.body}>{KIT.doneWhen}</p>
      </section>

      <section className={styles.card}>
        <h2 className={styles.cardTitle}>
          <span className={styles.step}>1</span>
          {who.title}
        </h2>
        <p className={styles.body}>{who.body}</p>
        <p className={styles.versus}>
          <s>{who.not}</s>
          <b>{who.but}</b>
        </p>
        <div className={styles.fill}>
          {who.fill.map((label) => (
            <p key={label}>
              {label} <span aria-hidden="true" />
            </p>
          ))}
        </div>
      </section>

      <section className={styles.card}>
        <h2 className={styles.cardTitle}>
          <span className={styles.step}>2</span>
          {list.title}
        </h2>
        <p className={styles.body}>{list.body}</p>
        <table className={styles.table}>
          <thead>
            <tr>
              <th scope="col">#</th>
              {list.columns.map((c) => (
                <th key={c} scope="col">
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: list.rows }, (_, i) => (
              <tr key={i}>
                <td>{i + 1}</td>
                <td />
                <td />
                <td>☐</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className={styles.card}>
        <h2 className={styles.cardTitle}>
          <span className={styles.step}>3</span>
          {invite.title}
        </h2>
        <p className={styles.body}>{invite.body}</p>
        <p className={styles.message}>{invite.message}</p>
      </section>

      <section className={styles.card}>
        <h2 className={styles.cardTitle}>
          <span className={styles.step}>4</span>
          {ask.title}
        </h2>
        <p className={styles.body}>{ask.body}</p>
        <ol className={styles.questions}>
          {ask.questions.map((q) => (
            <li key={q}>{q}</li>
          ))}
        </ol>
        <p className={styles.dont}>{ask.dont}</p>
      </section>

      <section className={styles.card}>
        <h2 className={styles.cardTitle}>
          <span className={styles.step}>5</span>
          {note.title}
        </h2>
        <p className={styles.body}>{note.body}</p>
      </section>

      <section className={`${styles.card} ${styles.example}`}>
        <h2 className={styles.cardTitle}>{KIT.example.team}</h2>
        <dl>
          <div>
            <dt>คนใช้ของเรา</dt>
            <dd>{KIT.example.who}</dd>
          </div>
          <div>
            <dt>3 คนแรกในลิสต์</dt>
            <dd>{KIT.example.list.join(" · ")}</dd>
          </div>
          <div>
            <dt>สิ่งที่ได้จากการคุย</dt>
            <dd>{KIT.example.heard}</dd>
          </div>
        </dl>
      </section>

      <section className={styles.card}>
        <h2 className={styles.cardTitle}>คลิปสั้นจากเวิร์กช็อป</h2>
        <div className={styles.clips}>
          {KIT.clips.map((c) => (
            <a key={c.url} href={c.url} target="_blank" rel="noopener noreferrer" data-rfw-cta="kit_clip">
              {c.title}
              <span>{c.length}</span>
            </a>
          ))}
        </div>
      </section>

      <section className={`${styles.card} ${styles.safety}`}>
        <h2 className={styles.cardTitle}>ปลอดภัยไว้ก่อน</h2>
        <p className={styles.body}>{KIT.safety}</p>
      </section>

      <section className={styles.card}>
        {/* [TH-REVIEW] */}
        <h2 className={styles.cardTitle}>ทำครบแล้ว ทำอะไรต่อ</h2>
        <p className={styles.body}>ทีมใน Shift[High] เอาชีตที่กรอกแล้วมาคุยกับ mentor แล้วไปต่อชุดที่ 2 พิสูจน์ว่าปัญหามีจริง</p>
        <div className={styles.actions}>
          <Link href="/shift-high#pay" className={styles.mainButton} data-rfw-cta="kit_apply">
            สมัคร Shift[High] →
          </Link>
          <Link href="/shift-high/check" className={styles.link} data-rfw-cta="kit_check">
            เช็ก project 6 ด้าน ฟรี
          </Link>
        </div>
      </section>
    </>
  );
}
