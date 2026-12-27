import Link from "next/link";
import { ArrowLeft } from "lucide-react";

import styles from "./reading.module.css";

/** The way back to the section a page belongs to. */
export function BackLink({ href, children }: { href: string; children: string }) {
  return (
    <Link href={href} className={styles.back}>
      <ArrowLeft aria-hidden="true" />
      {children}
    </Link>
  );
}
