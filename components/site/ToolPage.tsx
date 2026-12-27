import "./site.css";

import type { ReactNode } from "react";

import { highAnuphan } from "@/components/shift/high/fonts";

import styles from "./tool.module.css";

/**
 * A signed-in tool in the site look: the same night, type and buttons as the
 * public pages (SiteChrome), under the app header with the account menu
 * (components/layout.tsx) and without the marketing footer.
 */
export function ToolPage({ children, width = "wide" }: { children: ReactNode; width?: "wide" | "narrow" }) {
  return (
    <div className={`site-shell ${highAnuphan.variable} ${styles.page} antialiased`}>
      <div className={styles.inner} data-width={width}>
        {children}
      </div>
    </div>
  );
}

/** For DialogContent: dialogs render outside the page, so they carry the look themselves. */
export const toolDialogClass = `${highAnuphan.variable} ${styles.dialog}`;
