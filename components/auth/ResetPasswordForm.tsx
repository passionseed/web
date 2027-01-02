"use client";

import { useState } from "react";
import Link from "next/link";
import { Loader2 } from "lucide-react";

import styles from "@/components/site/tool.module.css";
import { goTo } from "@/lib/auth/goTo";
import { PASSWORD_COPY } from "@/lib/auth/loginCopy";
import { loginPath, withNext } from "@/lib/auth/loginPath";
import { useLanguage } from "@/lib/i18n/language-context";

const translations = {
  en: {
    title: "Reset Password",
    description: "Enter your new password below.",
    newPassword: "New Password",
    confirmPassword: "Confirm Password",
    passwordPlaceholder: "Enter new password",
    confirmPlaceholder: "Confirm new password",
    resetButton: "Reset Password",
    resetting: "Resetting...",
    error: "Failed to reset password. Please try again.",
    passwordMismatch: "Passwords do not match",
    passwordTooShort: "Password must be at least 6 characters",
  },
  th: {
    title: "รีเซ็ตรหัสผ่าน",
    description: "กรุณากรอกรหัสผ่านใหม่ของคุณ",
    newPassword: "รหัสผ่านใหม่",
    confirmPassword: "ยืนยันรหัสผ่าน",
    passwordPlaceholder: "กรอกรหัสผ่านใหม่",
    confirmPlaceholder: "ยืนยันรหัสผ่านใหม่",
    resetButton: "รีเซ็ตรหัสผ่าน",
    resetting: "กำลังรีเซ็ต...",
    error: "ไม่สามารถรีเซ็ตรหัสผ่านได้ กรุณาลองอีกครั้ง",
    passwordMismatch: "รหัสผ่านไม่ตรงกัน",
    passwordTooShort: "รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร",
  },
};

/** Refusals the server names (app/api/auth/reset-password) that have a line of their own. */
type Refusal = "weak" | "same" | "busy" | "offline";
const isRefusal = (value: unknown): value is Refusal =>
  value === "weak" || value === "same" || value === "busy" || value === "offline";

export function ResetPasswordForm({ account, next }: {
  /** The account the reset link opened, checked on the server; null without a working link. */
  account: { hint: string | null } | null;
  next: string;
}) {
  const { language } = useLanguage();
  const t = translations[language] || translations["en"];
  const words = PASSWORD_COPY[language] ?? PASSWORD_COPY.en;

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
      setError(t.passwordTooShort);
      return;
    }

    if (password !== confirmPassword) {
      setError(t.passwordMismatch);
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
      else setError(isRefusal(refusal) ? words[refusal] : t.error);
    } catch {
      setError(words.offline);
    }
    setLoading(false);
  };

  if (!linkWorks) {
    return (
      <>
        <h1 className={styles.title}>{words.deadTitle}</h1>
        <p className={styles.lead}>{words.dead}</p>
        <Link href={withNext("/forgot-password", next)} className="site-button mt-8 w-full">
          {words.askAgain}
        </Link>
      </>
    );
  }

  if (success) {
    return (
      <>
        <h1 className={styles.title}>{t.title}</h1>
        <p className={styles.lead} role="status">
          {words.saved}
        </p>
      </>
    );
  }

  return (
    <>
      <h1 className={styles.title}>{t.title}</h1>
      <p className={styles.lead}>{t.description}</p>
      {account?.hint && <p className={styles.quiet}>{words.account(account.hint)}</p>}
      <form onSubmit={handleSubmit} className={`${styles.form} mt-8`}>
        <div>
          <label htmlFor="password" className={styles.label}>
            {t.newPassword}
          </label>
          <input
            id="password"
            type="password"
            autoComplete="new-password"
            placeholder={t.passwordPlaceholder}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            className={styles.input}
          />
        </div>
        <div>
          <label htmlFor="confirmPassword" className={styles.label}>
            {t.confirmPassword}
          </label>
          <input
            id="confirmPassword"
            type="password"
            autoComplete="new-password"
            placeholder={t.confirmPlaceholder}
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
          {loading ? t.resetting : t.resetButton}
        </button>
      </form>
    </>
  );
}
