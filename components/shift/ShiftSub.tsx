import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";

import { DEMO_DAY_PHOTOS, demoDayPhotoUrl } from "@/components/hackathon/elemental/gallery/demo-day-photos";
import { GALLERY_PATH } from "@/lib/content/home-winners";

import styles from "./shiftSub.module.css";

/** The few parts every page under /shift is built from (shiftSub.module.css). */

export function ShiftSection({ id, title, children }: { id: string; title: ReactNode; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className={styles.section}>
      <h2 id={`${id}-title`} className="site-h2">
        {title}
      </h2>
      {children}
    </section>
  );
}

interface ShiftRow {
  title: string;
  body?: string;
  /** Quiet last line: the proof, the round, who is in the room. */
  small?: string;
  /** Stands in its own column before the title: a day, a number. */
  label?: ReactNode;
  /** Opens in a new tab. */
  href?: string;
}

function RowText({ title, body, small, href }: ShiftRow) {
  return (
    <>
      <h3>
        {title}
        {href && <ArrowUpRight size={18} aria-hidden="true" />}
      </h3>
      {body && <p>{body}</p>}
      {small && <small>{small}</small>}
    </>
  );
}

export function ShiftRows({ rows, two = false }: { rows: readonly ShiftRow[]; two?: boolean }) {
  return (
    <ul className={`${styles.rows} ${two ? styles.two : ""}`}>
      {rows.map((row) => (
        <li key={row.href ?? row.title}>
          {row.href ? (
            <a href={row.href} target="_blank" rel="noopener noreferrer" className={styles.row}>
              <RowText {...row} />
            </a>
          ) : row.label ? (
            <div className={`${styles.row} ${styles.labelled}`}>
              <div className={styles.label}>{row.label}</div>
              <div>
                <RowText {...row} />
              </div>
            </div>
          ) : (
            <div className={styles.row}>
              <RowText {...row} />
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}

export function ShiftFacts({ facts }: { facts: readonly { term: string; value: string }[] }) {
  return (
    <dl className={styles.facts} style={{ ["--cols" as string]: facts.length === 4 ? 4 : 3 }}>
      {facts.map((fact) => (
        <div key={fact.term}>
          <dt>{fact.term}</dt>
          <dd>{fact.value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** One Demo Day photo, captioned with where it was taken. Gone if the photo is taken off the gallery. */
export function ShiftPhoto({ id }: { id: string }) {
  const photo = DEMO_DAY_PHOTOS.find((p) => p.id === id);
  if (!photo) return null;
  return (
    <figure className={styles.picture}>
      {/* eslint-disable-next-line @next/next/no-img-element -- already sized WebP on our CDN */}
      <img
        src={demoDayPhotoUrl(photo.id)}
        srcSet={`${demoDayPhotoUrl(photo.id, "small")} ${Math.round(photo.width / 2)}w, ${demoDayPhotoUrl(photo.id)} ${photo.width}w`}
        sizes="(min-width: 1024px) 600px, 92vw"
        width={photo.width}
        height={photo.height}
        alt={photo.alt}
        fetchPriority="high"
      />
      <figcaption>
        <Link href={GALLERY_PATH}>Demo Day · Elemental Hackathon</Link>
      </figcaption>
    </figure>
  );
}
