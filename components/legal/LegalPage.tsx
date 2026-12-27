import type { ReactNode } from "react";

import { SiteChrome } from "@/components/site/SiteChrome";
import styles from "./legal.module.css";

/**
 * Privacy, Terms and Cookies: one reading column on the site's night.
 * `updated` is the day the words last changed. Change it when you change them.
 * The wording is English, so the column says so for screen readers.
 */
export function LegalPage({
  src,
  title,
  updated,
  children,
}: {
  src: string;
  title: string;
  updated: string;
  children: ReactNode;
}) {
  return (
    <SiteChrome src={src}>
      <main lang="en" className={`site-wrap ${styles.page}`}>
        <h1 className="site-display">{title}</h1>
        <p className={styles.updated}>
          Last updated: <time dateTime={updated}>{longDate(updated)}</time>
        </p>
        {children}
      </main>
    </SiteChrome>
  );
}

function longDate(iso: string): string {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  });
}
