import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";

import { JsonLd, PortShell, PortShiftCta } from "@/components/port/PortParts";
import styles from "@/components/site/reading.module.css";
import { PORT_GUIDES, portGuidePath } from "@/lib/content/port-guides";

/**
 * /port: every portfolio guide, in the order a student moves through them.
 * The written versions of the Instagram Tips PDFs, so search engines and AI
 * answer engines can read and quote them.
 */

// The nav button follows what is open today, not what was open at build time.
export const revalidate = 3600;

const SITE_URL = "https://www.passionseed.org";
const TITLE = "ทำพอร์ต TCAS รอบ 1 เริ่มยังไง: คู่มือทีละขั้น";
const DESCRIPTION =
  "คู่มือทำพอร์ต TCAS รอบ 1 จาก PassionSeed ตั้งแต่ยังไม่รู้จะเข้าคณะไหน ลองทำโปรเจกต์ 7 วันเพื่อเช็กว่าชอบจริงไหม จนถึงวางแผนพอร์ตและโปรเจกต์ที่ใช้งานจริง";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/port" },
  openGraph: {
    type: "website",
    url: `${SITE_URL}/port`,
    siteName: "PassionSeed",
    title: TITLE,
    description: DESCRIPTION,
  },
};

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "CollectionPage",
  "@id": `${SITE_URL}/port`,
  name: TITLE,
  description: DESCRIPTION,
  inLanguage: "th",
  publisher: { "@type": "Organization", name: "PassionSeed", url: SITE_URL },
  mainEntity: {
    "@type": "ItemList",
    itemListElement: PORT_GUIDES.map((guide, i) => ({
      "@type": "ListItem",
      position: i + 1,
      url: `${SITE_URL}${portGuidePath(guide)}`,
      name: guide.title,
    })),
  },
};

export default function PortIndexPage() {
  return (
    <PortShell>
      <JsonLd data={jsonLd} />
      <h1 className={`${styles.title} ${styles.titleLong}`}>{TITLE}</h1>
      <p className={styles.lede}>
        พอร์ตที่ดีคือหลักฐานว่าเราทำเรื่องนั้นได้จริง เริ่มจากขั้นที่ตรงกับเราตอนนี้ แล้วค่อยไปขั้นถัดไป
      </p>

      <ol className={styles.rows}>
        {PORT_GUIDES.map((guide, i) => (
          <li key={guide.slug}>
            <Link href={portGuidePath(guide)} className={`${styles.row} ${styles.rowTop}`}>
              <span className={`${styles.rowTitle} w-6 flex-none text-[var(--site-accent)]`}>{i + 1}</span>
              <span className={styles.rowBody}>
                <span className={styles.rowTitle}>{guide.title}</span>
                <span className={styles.rowMeta}>{guide.stage}</span>
                <span className={styles.rowText}>{guide.description}</span>
              </span>
              <ArrowRight className={styles.arrow} aria-hidden="true" />
            </Link>
          </li>
        ))}
      </ol>

      <PortShiftCta />
    </PortShell>
  );
}
