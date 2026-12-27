"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Loader2 } from "lucide-react";

import styles from "@/components/site/tool.module.css";
import { useLanguage } from "@/lib/i18n/language-context";

const translations = {
  en: {
    title: "Forgot Password",
    description: "Enter your email address and we'll send you a link to reset your password.",
    email: "Email",
    emailPlaceholder: "you@example.com",
    sendLink: "Send Reset Link",
    sending: "Sending...",
    backToLogin: "Back to Login",
    success: "Check your email for a password reset link!",
    error: "Failed to send reset email. Please try again.",
  },
  th: {
    title: "ลืมรหัสผ่าน",
    description: "กรุณากรอกอีเมลของคุณ เราจะส่งลิงก์สำหรับรีเซ็ตรหัสผ่านให้คุณ",
    email: "อีเมล",
    emailPlaceholder: "you@example.com",
    sendLink: "ส่งลิงก์รีเซ็ต",
    sending: "กำลังส่ง...",
    backToLogin: "กลับไปหน้าเข้าสู่ระบบ",
    success: "กรุณาตรวจสอบอีเมลของคุณเพื่อรับลิงก์รีเซ็ตรหัสผ่าน",
    error: "ไม่สามารถส่งอีเมลได้ กรุณาลองอีกครั้ง",
  },
};

export function ForgotPasswordForm() {
  const { language } = useLanguage();
  const t = translations[language] || translations["en"];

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
        body: JSON.stringify({ email }),
      });

      const data = await res.json();

      if (res.ok) {
        setSuccess(true);
      } else {
        setError(data.error || t.error);
      }
    } catch {
      setError(t.error);
    } finally {
      setLoading(false);
    }
  };

  if (success) {
    return (
      <>
        <h1 className={styles.title}>{t.title}</h1>
        <p className={styles.lead} role="status">
          {t.success}
        </p>
        <Link href="/login" className="site-button mt-8 w-full">
          {t.backToLogin}
        </Link>
      </>
    );
  }

  return (
    <>
      <h1 className={styles.title}>{t.title}</h1>
      <p className={styles.lead}>{t.description}</p>
      <form onSubmit={handleSubmit} className={`${styles.form} mt-8`}>
        <div>
          <label htmlFor="email" className={styles.label}>
            {t.email}
          </label>
          <input
            id="email"
            type="email"
            autoComplete="email"
            placeholder={t.emailPlaceholder}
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
          {loading ? t.sending : t.sendLink}
        </button>
      </form>
      <Link href="/login" className="site-link mt-4">
        <ArrowLeft className="h-4 w-4" aria-hidden />
        {t.backToLogin}
      </Link>
    </>
  );
}
