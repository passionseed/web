import Link from "next/link";

import type { FeaturedRadar } from "@/lib/radar/featured";

import s from "./me.module.css";

export const FEATURED_RADARS_COPY = {
  title: "ลองส่องอาชีพ",
  body: "Career Radar พาไปดูว่างานจริงของแต่ละอาชีพหน้าตาเป็นยังไง",
  playable: "มีด่านให้เล่น",
  all: "ดูทุกอาชีพ",
} as const;

/** A few Radar careers to open from /me. Renders nothing when Radar can't be read. */
export function FeaturedRadars({ radars }: { radars: FeaturedRadar[] }) {
  if (radars.length === 0) return null;

  return (
    <section aria-labelledby="me-radars-heading" className={s.section}>
      <h2 id="me-radars-heading" className={s.heading}>
        {FEATURED_RADARS_COPY.title}
      </h2>
      <p className={s.rowText}>{FEATURED_RADARS_COPY.body}</p>
      <ul className={s.rows}>
        {radars.map((radar) => (
          <li key={radar.slug} className={s.radarRow}>
            <Link href={radar.href} className={s.radar}>
              <span aria-hidden="true">{radar.emoji ?? "🧭"}</span>
              <span>
                <span className={s.rowName}>{radar.nameTh}</span>
                {radar.playable ? <span className={s.rowText}> · {FEATURED_RADARS_COPY.playable}</span> : null}
                {radar.taglineTh ? <span className={`${s.rowText} block`}>{radar.taglineTh}</span> : null}
              </span>
            </Link>
          </li>
        ))}
      </ul>
      <Link href="/radar" className={s.link}>
        {FEATURED_RADARS_COPY.all}
      </Link>
    </section>
  );
}
