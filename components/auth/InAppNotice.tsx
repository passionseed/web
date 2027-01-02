"use client";

import { useState } from "react";

import type { InAppBrowser, Phone } from "@/lib/auth/inAppBrowser";
import { IN_APP_NAMES, LOGIN_COPY } from "@/lib/auth/loginCopy";
import { loginPath } from "@/lib/auth/loginPath";
import form from "@/components/site/tool.module.css";
import styles from "@/components/auth/login.module.css";

const COPY = LOGIN_COPY.inApp;

/**
 * Inside LINE, Instagram, Facebook or Messenger: Google refuses sign-in there,
 * so show the way out instead of a button that fails. LINE opens any address
 * carrying `openExternalBrowser=1` in the phone's browser. It is a link, never
 * an automatic redirect, and once tried (`tried`) the copy button takes over,
 * so a LINE that ignores it cannot loop.
 */
export function InAppNotice({ app, phone, next, tried }: {
  app: InAppBrowser;
  /** The menu sits elsewhere, and the browser has another name, on each. */
  phone: Phone;
  next: string;
  tried: boolean;
}) {
  const [copy, setCopy] = useState<{ state: "copied" | "failed"; address: string } | null>(null);

  async function copyAddress() {
    const address = new URL(loginPath(next), window.location.origin).toString();
    try {
      await navigator.clipboard.writeText(address);
      setCopy({ state: "copied", address });
    } catch {
      // Older in-app browsers have no clipboard: show the link to copy by hand.
      setCopy({ state: "failed", address });
    }
  }

  return (
    <div className={styles.inApp}>
      <p>{COPY.googleBlocked(IN_APP_NAMES[app])}</p>
      {app === "line" && !tried ? (
        <a className="site-button w-full" href={loginPath(next, { openExternalBrowser: "1" })}>
          {COPY.open}
        </a>
      ) : (
        <>
          <p className={styles.inAppHow}>{COPY.how[phone]}</p>
          <button type="button" className="site-button w-full" onClick={() => void copyAddress()}>
            {COPY.copy}
          </button>
          <p role="status" className={copy ? styles.inAppHow : undefined}>
            {copy && (copy.state === "copied" ? COPY.copied[phone] : COPY.copyFailed)}
          </p>
          {copy?.state === "failed" && (
            <input
              readOnly
              aria-label={COPY.address}
              value={copy.address}
              onFocus={(e) => e.currentTarget.select()}
              className={form.input}
            />
          )}
        </>
      )}
    </div>
  );
}
