import type { ReactNode } from "react";

import { highAnuphan } from "@/components/shift/high/fonts";

import styles from "./toolkit.module.css";

/** The toolkit pages' frame: the rocket page's blue and stars, one column of cards. */
export function ToolkitShell({ children }: { children: ReactNode }) {
  return (
    <main className={`${highAnuphan.variable} ${styles.page}`}>
      <div className={styles.column}>{children}</div>
    </main>
  );
}
