import type { FeaturedRadar } from "@/lib/radar/featured";

import s from "./me.module.css";
import { Go, Links, MainButton, Section } from "./parts";

/** One career to start with: the first in the list, which puts playable ones first (lib/radar/featured.ts). */
export function StartRadar({ radar }: { radar: FeaturedRadar }) {
  return (
    <section className={s.main} aria-labelledby="me-heading">
      <p className={s.label}>ลองเริ่มจากอาชีพนี้</p>
      <div className={s.start}>
        <span className={s.bigEmoji} aria-hidden="true">
          {radar.emoji ?? "🧭"}
        </span>
        <h1 id="me-heading" className={s.title}>
          {radar.nameTh}
        </h1>
      </div>
      {radar.taglineTh && <p className={s.lead}>{radar.taglineTh}</p>}
      <p className={s.text}>{radar.playable ? "มีด่านให้เล่น ลองทำงานจริงของอาชีพนี้ได้เลย" : "ดูว่างานจริงในแต่ละวันหน้าตาเป็นยังไง"}</p>
      <div className={s.actions}>
        <MainButton link={{ href: radar.href, label: radar.playable ? "เล่นด่านแรก" : "เปิดดู" }} />
      </div>
    </section>
  );
}

/** A few more careers. Renders nothing when there are none. */
export function FeaturedRadars({ title, radars }: { title: string; radars: FeaturedRadar[] }) {
  if (radars.length === 0) return null;
  return (
    <Section title={title}>
      <ul className={s.kept}>
        {radars.map((radar) => (
          <li key={radar.slug} className={s.row}>
            <Go link={{ href: radar.href, label: radar.nameTh }} className={s.board}>
              <span className={s.emoji} aria-hidden="true">
                {radar.emoji ?? "🧭"}
              </span>
              <span>
                <span className={s.rowName}>{radar.nameTh}</span>
                {radar.taglineTh && <span className={`${s.text} block`}>{radar.taglineTh}</span>}
              </span>
            </Go>
          </li>
        ))}
      </ul>
      <Links links={[{ href: "/radar", label: "ดูทุกอาชีพ" }]} />
    </Section>
  );
}
