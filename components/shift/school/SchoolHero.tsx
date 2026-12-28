import { ArrowRight } from "lucide-react";

import { ShiftFacts, ShiftPhoto } from "@/components/shift/ShiftSub";
import sub from "@/components/shift/shiftSub.module.css";
import { SCHOOL_CONTACT_LINKS, SCHOOL_HERO, SCHOOL_OFFER, baht } from "@/lib/content/shift-school";

import styles from "./shiftSchool.module.css";

/** School-cohort price with the regular price struck through, read out in full. */
function SchoolPrice() {
  return (
    <p className={styles.price}>
      <span>{SCHOOL_HERO.priceLabel}</span>
      <strong>{baht(SCHOOL_OFFER.priceBaht)}</strong>
      <span>
        (จาก <s>{baht(SCHOOL_OFFER.regularPriceBaht)}</s>) {SCHOOL_HERO.priceUnit}
      </span>
    </p>
  );
}

/** What it is, what it costs and the one door, then the facts a teacher and a parent both need. */
export function SchoolHero() {
  return (
    <>
      <div className="site-first">
        <ShiftPhoto id="09" />
        <div className="site-first-copy">
          <h1 className={`site-first-title ${sub.long}`}>
            <span className="sr-only">SHIFT สำหรับโรงเรียน: </span>
            {SCHOOL_HERO.headline}
          </h1>
          <SchoolPrice />
          <div className={sub.actions}>
            <a
              href={SCHOOL_CONTACT_LINKS.igDm}
              target="_blank"
              rel="noopener noreferrer"
              className="site-button w-full sm:w-auto"
            >
              <span>{SCHOOL_HERO.primaryCta}</span>
              <ArrowRight size={18} aria-hidden="true" />
            </a>
          </div>
          <p className="mt-3 flex flex-wrap items-center gap-x-5">
            <span className={sub.quiet}>{SCHOOL_HERO.readAs.label}</span>
            <a href={SCHOOL_HERO.readAs.teacher.href} className="site-link">
              {SCHOOL_HERO.readAs.teacher.label}
            </a>
            <a href={SCHOOL_HERO.readAs.parent.href} className="site-link">
              {SCHOOL_HERO.readAs.parent.label}
            </a>
          </p>
        </div>
      </div>
      <section aria-label="สรุป SHIFT" className={sub.section}>
        <p className={`${sub.lede} !mt-0`}>{SCHOOL_HERO.promise}</p>
        <ShiftFacts facts={SCHOOL_HERO.facts} />
      </section>
    </>
  );
}
