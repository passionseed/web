import type { Metadata } from "next";
import { ArrowRight } from "lucide-react";

import { IntentLink } from "@/components/site/IntentLink";
import styles from "@/components/hackathon/past/past-list.module.css";
import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";
import { SiteChrome } from "@/components/site/SiteChrome";
import reading from "@/components/site/reading.module.css";
import { GALLERY_HREF } from "@/lib/content/site";
import { staticFile } from "@/lib/media/static-file";

// The nav button follows what is open today, not what was open at build time.
export const revalidate = 3600;

export const metadata: Metadata = {
  title: "Past hackathons | The Next Decade",
  description: "Every The Next Decade hackathon so far, with the problems teams took on and what they built.",
};

/**
 * Newest first. Add a hackathon here when it ends. Each one keeps its own art: a scene and its
 * logo, the same ones its page opens with.
 */
const PAST = [
  {
    href: "/hackathon/elemental",
    galleryHref: GALLERY_HREF,
    name: "Elemental Hackathon",
    line: ELEMENTAL.taglineTh.join(" "),
    look: styles.elemental,
    logo: { src: staticFile("/hackathon/elemental/press/elemental-hackathon-logo-dark-1200.webp"), width: 1200, height: 229 },
    animal: null,
  },
  {
    href: "/hackathon/past/healthcare",
    galleryHref: "/hackathon/gallery",
    name: "The Next Decade: Healthcare",
    line: "สุขภาพเชิงป้องกันและสุขภาพจิต",
    look: styles.healthcare,
    logo: { src: staticFile("/hackathon/healthcare/logo-700.webp"), width: 700, height: 360 },
    animal: staticFile("/hackathon/healthcare/moon-jelly.webp"),
  },
] as const;

export default function PastHackathonsPage() {
  return (
    <SiteChrome src="hackathon" stars>
      <div className={`${reading.page} ${reading.wide}`}>
        <h1 className={reading.title}>Hackathon ที่ผ่านมา</h1>
        <p className={reading.lede}>โจทย์จริงที่ทีมนักเรียนเคยลงมือแก้ และสิ่งที่พวกเขาสร้างออกมา</p>

        <ul className={styles.list}>
          {PAST.map((h) => (
            <li key={h.href}>
              <IntentLink href={h.href} className={`${styles.scene} ${h.look}`} aria-label={h.name}>
                {h.animal && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={h.animal} alt="" className={styles.animal} />
                )}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img {...h.logo} alt="" className={styles.logo} />
              </IntentLink>
              <h2 className={styles.name}>{h.name}</h2>
              <p className={reading.rowText}>{h.line}</p>
              <IntentLink href={h.galleryHref} className="site-link mt-2">
                ดูผลงานของทีม <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </IntentLink>
            </li>
          ))}
        </ul>
      </div>
    </SiteChrome>
  );
}
