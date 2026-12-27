import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";

import { BackLink } from "@/components/site/BackLink";
import { SiteChrome } from "@/components/site/SiteChrome";
import styles from "@/components/site/reading.module.css";

// The nav button follows what is open today, not what was open at build time.
export const revalidate = 3600;

export const metadata: Metadata = {
  title: "Past hackathons | The Next Decade",
  description: "Every The Next Decade hackathon so far, with the problems teams took on and what they built.",
};

/** Newest first. Add a hackathon here when it ends. */
const PAST = [
  {
    href: "/hackathon/past/healthcare",
    galleryHref: "/hackathon/gallery",
    year: "2026",
    name: "Healthcare",
    th: "สุขภาพเชิงป้องกันและสุขภาพจิต",
    blurb: "Preventive & Predictive Healthcare and Mental Health",
  },
] as const;

export default function PastHackathonsPage() {
  return (
    <SiteChrome src="hackathon" stars>
      <div className={styles.page}>
        <BackLink href="/hackathon">Hackathon ล่าสุด</BackLink>
        <h1 className={styles.title}>Hackathon ที่ผ่านมา</h1>
        <p className={styles.lede}>โจทย์จริงที่ทีมนักเรียนเคยลงมือแก้ และสิ่งที่พวกเขาสร้างออกมา</p>

        <ul className={styles.rows}>
          {PAST.map((h) => (
            <li key={h.href} className="py-7">
              <h2 className={styles.h2}>{h.name}</h2>
              <p className={styles.rowMeta}>The Next Decade · {h.year}</p>
              <p className={styles.rowText}>{h.th}</p>
              <p className={styles.rowText}>{h.blurb}</p>
              <div className={styles.actions}>
                <Link href={h.href} className="site-button">
                  ดูหน้า Hackathon <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <Link href={h.galleryHref} className="site-button-ghost">
                  ดูผลงานของทีม
                </Link>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </SiteChrome>
  );
}
