import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, FileText } from "lucide-react";

import { JsonLd, PortShell, PortShiftCta } from "@/components/port/PortParts";
import styles from "@/components/site/reading.module.css";
import { PORT_GUIDES, getPortGuide, portGuidePath } from "@/lib/content/port-guides";
import { formatThaiDate } from "@/lib/content/shift-cohort";

const SITE_URL = "https://www.passionseed.org";

type PageProps = { params: Promise<{ slug: string }> };

// The nav button follows what is open today, not what was open at build time.
export const revalidate = 3600;

export const dynamicParams = false;

export function generateStaticParams() {
  return PORT_GUIDES.map((guide) => ({ slug: guide.slug }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const guide = getPortGuide((await params).slug);
  if (!guide) return { title: "PassionSeed" };

  const url = `${SITE_URL}${portGuidePath(guide)}`;
  return {
    title: guide.title,
    description: guide.description,
    alternates: { canonical: portGuidePath(guide) },
    openGraph: {
      type: "article",
      url,
      siteName: "PassionSeed",
      title: guide.title,
      description: guide.description,
      modifiedTime: guide.updated,
    },
    twitter: { card: "summary_large_image", title: guide.title, description: guide.description },
  };
}

export default async function PortGuidePage({ params }: PageProps) {
  const guide = getPortGuide((await params).slug);
  if (!guide) notFound();

  const url = `${SITE_URL}${portGuidePath(guide)}`;
  const step = PORT_GUIDES.indexOf(guide) + 1;
  const next = guide.next ? getPortGuide(guide.next) : undefined;
  const year = Number(guide.updated.slice(0, 4)) + 543;

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Article",
        "@id": `${url}#article`,
        headline: guide.title,
        description: guide.description,
        inLanguage: "th",
        dateModified: guide.updated,
        mainEntityOfPage: url,
        author: { "@type": "Organization", name: "PassionSeed", url: SITE_URL },
        publisher: { "@type": "Organization", name: "PassionSeed", url: SITE_URL },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "คู่มือทำพอร์ต", item: `${SITE_URL}/port` },
          { "@type": "ListItem", position: 2, name: guide.title, item: url },
        ],
      },
    ],
  };

  return (
    <PortShell back={{ href: "/port", label: "คู่มือทำพอร์ต" }}>
      <JsonLd data={jsonLd} />
      <article>
        <h1 className={`${styles.title} ${styles.titleLong}`}>{guide.title}</h1>
        <p className={styles.lede}>{guide.description}</p>
        <p className={styles.meta}>
          ขั้นที่ {step} จาก {PORT_GUIDES.length} · {guide.stage} · อัปเดต {formatThaiDate(guide.updated, false)} {year}
        </p>

        {guide.sections.map((section) => (
          <section key={section.heading} className="mt-11">
            <h2 className={styles.h2}>{section.heading}</h2>
            {section.list && (
              <ul className="ml-5 list-disc marker:text-[var(--site-accent)]">
                {section.list.map((item) => (
                  <li key={item} className={styles.text}>
                    {item}
                  </li>
                ))}
              </ul>
            )}
            {section.paragraphs?.map((p) => (
              <p key={p} className={styles.text}>
                {p}
              </p>
            ))}
          </section>
        ))}

        <section className="mt-11 border-t border-[var(--site-hair)] pt-7">
          <h2 className={styles.h2}>เป้าหมายของขั้นนี้</h2>
          <p className={`${styles.text} !text-[var(--site-paper)]`}>{guide.goal}</p>
        </section>

        <div className={styles.actions}>
          {next && (
            <Link href={portGuidePath(next)} className="site-button-ghost">
              ขั้นต่อไป: {next.stage}
              <ArrowRight size={16} aria-hidden="true" />
            </Link>
          )}
          <Link href={`/tips/${guide.tipsSlug}`} className="site-link">
            <FileText size={16} aria-hidden="true" />
            ดูฉบับรูปภาพ (PDF)
          </Link>
        </div>
      </article>

      <PortShiftCta />
    </PortShell>
  );
}
