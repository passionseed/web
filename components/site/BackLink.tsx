import { ArrowLeft } from "lucide-react";

import { IntentLink } from "@/components/site/IntentLink";
import styles from "./reading.module.css";

/** The way back to the section a page belongs to. */
export function BackLink({ href, children }: { href: string; children: string }) {
  return (
    <IntentLink href={href} className={styles.back}>
      <ArrowLeft aria-hidden="true" />
      {children}
    </IntentLink>
  );
}
