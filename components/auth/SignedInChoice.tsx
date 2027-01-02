"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";

import { createClient } from "@/utils/supabase/client";
import { goTo } from "@/lib/auth/goTo";
import { LOGIN_COPY, LOGIN_REASON_COPY } from "@/lib/auth/loginCopy";
import { loginPath } from "@/lib/auth/loginPath";
import type { LoginReason } from "@/lib/auth/loginReason";
import styles from "@/components/auth/login.module.css";

const COPY = LOGIN_COPY.switchAccount;

/**
 * /login for a browser that is already signed in: carry on, or sign out of
 * this browser only and choose again. Signing out takes a press, so opening a
 * link can never do it.
 */
export function SignedInChoice({ next, hint, reason }: {
  next: string;
  /** The first letters of the account's email (accountHint), never the whole address. */
  hint: string | null;
  reason: LoginReason | null;
}) {
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);

  async function switchAccount() {
    setPending(true);
    setFailed(false);
    const { auth } = createClient();
    // The session leaves this browser first, then Supabase is told. Offline,
    // the second part fails but the person is signed out here all the same.
    await auth.signOut({ scope: "local" }).catch(() => undefined);
    const stillIn = await auth.getSession().then(({ data }) => data.session !== null, () => true);
    if (stillIn) {
      setFailed(true);
      setPending(false);
      return;
    }
    goTo(loginPath(next, { switch: "1" }));
  }

  return (
    <section className={styles.copy} aria-labelledby="login-title">
      <h1 id="login-title" className={styles.title}>
        {COPY.title[0]}
        <br />
        {COPY.title[1]}
      </h1>
      <p className={styles.description}>{hint ? COPY.who(hint) : COPY.whoUnknown}</p>
      {reason && <p className={styles.error} role="alert">{LOGIN_REASON_COPY[reason]}</p>}
      <div className={styles.providers} aria-busy={pending}>
        <a className="site-button w-full" href={loginPath(next)}>{COPY.stay}</a>
        <button type="button" className="site-button-ghost w-full" onClick={() => void switchAccount()} disabled={pending}>
          {pending && <Loader2 className="animate-spin" aria-hidden="true" />}
          {pending ? COPY.pending : COPY.other}
        </button>
      </div>
      {failed && <p className={styles.error} role="alert">{COPY.failed}</p>}
    </section>
  );
}
