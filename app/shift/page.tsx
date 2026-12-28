import type { Metadata } from "next";
import { ArrowDown, ArrowRight } from "lucide-react";

import { IntentLink } from "@/components/site/IntentLink";
import { ShiftOpenRound, ShiftPastRound } from "@/components/shift/ShiftCohortCard";
import { ShiftGalleryMotion } from "@/components/shift/ShiftGalleryMotion";
import { MetaPixel } from "@/components/shift/MetaPixel";
import { ShiftPageView } from "@/components/shift/ShiftPageView";
import { ShiftReel } from "@/components/shift/ShiftReel";
import { ShiftJourneyLink } from "@/components/shift/next/ShiftGlobeScene";
import { SiteAnswers } from "@/components/site/SiteAnswers";
import { SiteChrome } from "@/components/site/SiteChrome";
import { HOME_SHIFT_NEXT } from "@/lib/content/home";
import { SHIFT_COHORTS, bangkokToday, cohortDayCount, cohortPath, cohortStatus } from "@/lib/content/shift-cohort";
import { SHIFT_GETS, shortShiftFaqs } from "@/lib/content/shift-pitch";
import { NEXT_ROUND_NAME } from "@/lib/content/shift-next";

import gallery from "@/components/shift/shiftGallery.module.css";
import styles from "@/components/shift/shiftPage.module.css";

/**
 * /shift: Demo Day on film, then one button, then every round. Each round
 * links to its own page (/shift/1, /shift/2) where the full pitch and apply
 * form live. Open rounds come first, then newest first.
 */

/** The newest round sets how long SHIFT runs: 7 days up to SHIFT[3], 4 days since SHIFT[4]. */
const NEWEST = SHIFT_COHORTS.reduce((a, b) => (b.round > a.round ? b : a));
const DAYS = cohortDayCount(NEWEST);

export const metadata: Metadata = {
  title: `SHIFT | ${DAYS} วัน ปั้น 1 โปรเจกต์จริง · ทุกรุ่น`,
  description:
    `SHIFT ทุกรุ่นจาก PassionSeed: ${DAYS} วัน สร้างโปรเจกต์จริงที่คนนอกได้ลองใช้ พร้อมพอร์ต 1 หน้าสำหรับ TCAS 1 เลือกรุ่นที่ว่างแล้วสมัครได้เลย`,
  alternates: { canonical: "/shift" },
  openGraph: {
    title: `SHIFT | ${DAYS} วัน ปั้น 1 โปรเจกต์จริง`,
    description: `เลือกรุ่น SHIFT ที่ใช่ สร้างโปรเจกต์จริงที่คนนอกได้ลองใช้ใน ${DAYS} วัน`,
    url: "https://www.passionseed.org/shift",
    type: "website",
  },
};

/** Status flips on Bangkok dates, so re-render at least hourly. */
export const revalidate = 3600;

const SITE_URL = "https://www.passionseed.org";

/**
 * Course + FAQ structured data for the page that stays up between rounds, so
 * search engines and AI answer engines can describe SHIFT even when no round
 * is open. Prices live on each round page, since they change by round.
 */
function buildGalleryJsonLd(faqs: ReturnType<typeof shortShiftFaqs>) {
  const url = `${SITE_URL}/shift`;
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Course",
        "@id": `${url}#course`,
        name: `SHIFT: ${DAYS} วัน ปั้น 1 โปรเจกต์จริง`,
        description:
          `A ${DAYS}-day online program where Thai high school students (M.4 to M.6) build one real project, test it with outside users, record what broke and what they changed, and turn it into a 1-page case study for their TCAS round 1 portfolio.`,
        url,
        inLanguage: "th",
        educationalLevel: "High School (M.4 to M.6)",
        provider: { "@type": "Organization", name: "PassionSeed", url: SITE_URL },
        hasCourseInstance: SHIFT_COHORTS.map((cohort) => ({
          "@type": "CourseInstance",
          name: cohort.name,
          courseMode: "online",
          startDate: cohort.startDate,
          endDate: cohort.endDate,
          url: `${SITE_URL}${cohortPath(cohort)}`,
        })),
      },
      {
        "@type": "FAQPage",
        "@id": `${url}#faq`,
        mainEntity: faqs.map((faq) => ({
          "@type": "Question",
          name: faq.q,
          acceptedAnswer: { "@type": "Answer", text: faq.a },
        })),
      },
    ],
  };
}

export default function ShiftGalleryPage() {
  const today = bangkokToday();
  const cohorts = [...SHIFT_COHORTS].sort((a, b) => b.round - a.round);
  const open = cohorts.filter((cohort) => cohortStatus(cohort, today) === "open");
  const past = cohorts.filter((cohort) => cohortStatus(cohort, today) !== "open");
  // The FAQ's tester answer quotes a round's target; the newest round's is current.
  const faqs = shortShiftFaqs(NEWEST);
  const jsonLd = buildGalleryJsonLd(faqs);

  const signUp = (
    <>
      {open.length > 0 ? (
        <a href="#rounds" className="site-button w-full sm:w-auto">
          <span>เลือกรุ่นที่เปิดรับสมัคร</span>
          <ArrowDown size={18} aria-hidden="true" />
        </a>
      ) : (
        <>
          <ShiftJourneyLink className="site-button w-full sm:w-auto">
            <span>ลงชื่อ {NEXT_ROUND_NAME}</span>
            <ArrowRight size={18} aria-hidden="true" />
          </ShiftJourneyLink>
          <p className="site-first-line text-center sm:text-left">
            {HOME_SHIFT_NEXT.status} · {HOME_SHIFT_NEXT.free}
          </p>
        </>
      )}
    </>
  );

  return (
    <SiteChrome src="shift" underNav stars>
      <div className={gallery.siteGallery} lang="th">
        <ShiftPageView pagePath="/shift" />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }}
        />
        <MetaPixel pagePath="/shift" />
        <ShiftGalleryMotion />

        <section className={styles.first}>
          <div className="site-first site-wrap">
            <ShiftReel />
            <div className={`site-first-copy ${styles.copy}`}>
              <h1 className="site-first-title">
                <span className="sr-only">SHIFT: </span>{DAYS} วัน
                <br />
                <span className="whitespace-nowrap">ปั้น 1 โปรเจกต์จริง</span>
              </h1>
              <div className="mt-5">{signUp}</div>
            </div>
          </div>
        </section>

        <div className="site-wrap relative">
          {open.length > 0 && (
            <section id="rounds" aria-labelledby="open-rounds" className={styles.section}>
              <h2 id="open-rounds" className="site-h2">รอบต่อไป เริ่มที่นี่</h2>
              <div className={gallery.featuredList}>
                {open.map((cohort) => (
                  <ShiftOpenRound key={cohort.round} cohort={cohort} />
                ))}
              </div>
            </section>
          )}

          <section aria-labelledby="what-you-get" className={styles.section}>
            <h2 id="what-you-get" className="site-h2">จบ {DAYS} วัน ได้อะไรกลับไป</h2>
            <ol className={styles.gets}>
              {SHIFT_GETS.map((item, i) => (
                <li key={item}>
                  <span aria-hidden="true">{i + 1}</span>
                  {item}
                </li>
              ))}
            </ol>
          </section>

          {past.length > 0 && (
            <section aria-labelledby="past-rounds" className={styles.section}>
              <h2 id="past-rounds" className="site-h2">รุ่นก่อนหน้า</h2>
              <div className={styles.past}>
                {past.map((cohort) => (
                  <ShiftPastRound key={cohort.round} cohort={cohort} status={cohortStatus(cohort, today)} />
                ))}
              </div>
            </section>
          )}

          <section aria-labelledby="faq" className={styles.section}>
            <h2 id="faq" className="site-h2">คำถามที่เจอบ่อย</h2>
            <SiteAnswers rows={faqs} />
          </section>

          <section className={`${styles.section} flex flex-col items-start`}>
            {signUp}
            <p className="mt-6 flex flex-wrap gap-x-6">
              <IntentLink href="/shift/alumni" className="site-link">ดูตาราง session ศิษย์เก่า</IntentLink>
              <IntentLink href="/port" className="site-link">อ่านคู่มือทำพอร์ต</IntentLink>
            </p>
          </section>
        </div>
      </div>
    </SiteChrome>
  );
}
