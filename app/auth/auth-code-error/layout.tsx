import type { ReactNode } from "react";

import { SiteChrome } from "@/components/site/SiteChrome";
import styles from "@/components/site/tool.module.css";

export default function AuthCodeErrorLayout({ children }: { children: ReactNode }) {
  return (
    <SiteChrome src="auth-error" stars>
      <main className={styles.column}>{children}</main>
    </SiteChrome>
  );
}
