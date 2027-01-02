"use client";

import { useState } from "react";
import Link from "next/link";
import { Loader2 } from "lucide-react";

import styles from "@/components/site/tool.module.css";
import { goTo } from "@/lib/auth/goTo";
import { PASSWORD_COPY } from "@/lib/auth/loginCopy";
import { loginPath, withNext } from "@/lib/auth/loginPath";

const COPY = PASSWORD_COPY;

/** Refusals the server names (app/api/auth/reset-password) that have a line of their own. */
type Refusal = "weak" | "same" | "busy" | "offline";
const isRefusal = (value: unknown): value is Refusal =>
  value === "weak" || value === "same" || value === "busy" || value === "offline";

export function ResetPasswordForm({ account, next }: {
  /** The account the reset link opened, checked on the server; null without a working link. */
  account: { hint: string | null } | null;
  next: string;
}) {
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState("");
  const [linkWorks, setLinkWorks] = useState(account !== null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (password.length < 6) {
      setError(COPY.short);
      return;
    }

    if (password !== confirmPassword) {
      setError(COPY.mismatch);
      return;
    }

    setLoading(true);

    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      if (res.ok) {
        setSuccess(true);
        goTo(loginPath(next));
        return;
      }
      const refusal = ((await res.json().catch(() => null)) as { error?: unknown } | null)?.error;
      if (refusal === "link") setLinkWorks(false);
      else setError(isRefusal(refusal) ? COPY[refusal] : COPY.saveFailed);
    } catch {
      setError(COPY.offline);
    }
    setLoading(false);
  };

  if (!linkWorks) {
    return (
      <>
        <h1 className={styles.title}>{COPY.deadTitle}</h1>
        <p className={styles.lead}>{COPY.dead}</p>
        <Link href={withNext("/forgot-password", next)} className="site-button mt-8 w-full">
          {COPY.askAgain}
        </Link>
      </>
    );
  }

  if (success) {
    return (
      <>
        <h1 className={styles.title}>{COPY.resetTitle}</h1>
        <p className={styles.lead} role="status">
          {COPY.saved}
        </p>
      </>
    );
  }

  return (
    <>
      <h1 className={styles.title}>{COPY.resetTitle}</h1>
      <p className={styles.lead}>{COPY.resetLead}</p>
      {account?.hint && <p className={styles.quiet}>{COPY.account(account.hint)}</p>}
      <form onSubmit={handleSubmit} className={`${styles.form} mt-8`}>
        <div>
          <label htmlFor="password" className={styles.label}>
            {COPY.newPassword}
          </label>
          <input
            id="password"
            type="password"
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            className={styles.input}
          />
        </div>
        <div>
          <label htmlFor="confirmPassword" className={styles.label}>
            {COPY.confirm}
          </label>
          <input
            id="confirmPassword"
            type="password"
            autoComplete="new-password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            required
            className={styles.input}
          />
        </div>

        {error && (
          <p className={styles.error} role="alert">
            {error}
          </p>
        )}

        <button type="submit" className="site-button w-full" disabled={loading || !password || !confirmPassword}>
          {loading && <Loader2 className="h-5 w-5 animate-spin" aria-hidden />}
          {loading ? COPY.saving : COPY.save}
        </button>
      </form>
    </>
  );
}
