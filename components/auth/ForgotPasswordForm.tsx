"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Loader2 } from "lucide-react";

import styles from "@/components/site/tool.module.css";
import { PASSWORD_COPY } from "@/lib/auth/loginCopy";
import { loginPath } from "@/lib/auth/loginPath";

const COPY = PASSWORD_COPY;

export function ForgotPasswordForm({ next }: { next: string }) {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");

    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, next }),
      });

      if (res.ok) {
        setSuccess(true);
      } else {
        setError(res.status === 429 ? COPY.busy : COPY.sendFailed);
      }
    } catch {
      setError(COPY.offline);
    } finally {
      setLoading(false);
    }
  };

  if (success) {
    return (
      <>
        <h1 className={styles.title}>{COPY.forgotTitle}</h1>
        <p className={styles.lead} role="status">
          {COPY.sent}
        </p>
        <Link href={loginPath(next)} className="site-button mt-8 w-full">
          {COPY.back}
        </Link>
      </>
    );
  }

  return (
    <>
      <h1 className={styles.title}>{COPY.forgotTitle}</h1>
      <p className={styles.lead}>{COPY.forgotLead}</p>
      <form onSubmit={handleSubmit} className={`${styles.form} mt-8`}>
        <div>
          <label htmlFor="email" className={styles.label}>
            {COPY.email}
          </label>
          <input
            id="email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            className={styles.input}
          />
        </div>

        {error && (
          <p className={styles.error} role="alert">
            {error}
          </p>
        )}

        <button type="submit" className="site-button w-full" disabled={loading || !email}>
          {loading && <Loader2 className="h-5 w-5 animate-spin" aria-hidden />}
          {loading ? COPY.sending : COPY.send}
        </button>
      </form>
      <Link href={loginPath(next)} className="site-link mt-4">
        <ArrowLeft className="h-4 w-4" aria-hidden />
        {COPY.back}
      </Link>
    </>
  );
}
