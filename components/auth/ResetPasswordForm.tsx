"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Loader2 } from "lucide-react";

import styles from "@/components/site/tool.module.css";
import { createClient } from "@/utils/supabase/client";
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
    backToLogin: "Back to Login",
    success: "Password reset successfully! Redirecting to login...",
    error: "Failed to reset password. Please try again.",
    invalidLink: "This password reset link is invalid or has expired.",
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
    backToLogin: "กลับไปหน้าเข้าสู่ระบบ",
    success: "รีเซ็ตรหัสผ่านสำเร็จ! กำลังนำคุณไปหน้าเข้าสู่ระบบ...",
    error: "ไม่สามารถรีเซ็ตรหัสผ่านได้ กรุณาลองอีกครั้ง",
    invalidLink: "ลิงก์รีเซ็ตรหัสผ่านไม่ถูกต้องหรือหมดอายุแล้ว",
    passwordMismatch: "รหัสผ่านไม่ตรงกัน",
    passwordTooShort: "รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร",
  },
};

export function ResetPasswordForm() {
  const router = useRouter();
  const { language } = useLanguage();
  const t = translations[language] || translations["en"];

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState("");
  const [isValidSession, setIsValidSession] = useState<boolean | null>(null);

  const supabase = createClient();

  useEffect(() => {
    // Check if we have a valid session from the password reset link
    const checkSession = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (session) {
        setIsValidSession(true);
      } else {
        // Try to get session from URL hash (Supabase puts tokens in URL hash)
        const hashParams = new URLSearchParams(window.location.hash.substring(1));
        const accessToken = hashParams.get("access_token");
        const refreshToken = hashParams.get("refresh_token");
        const type = hashParams.get("type");

        if (accessToken && type === "recovery") {
          const { error } = await supabase.auth.setSession({
            access_token: accessToken,
            refresh_token: refreshToken || "",
          });
          if (!error) {
            setIsValidSession(true);
          } else {
            setIsValidSession(false);
          }
        } else {
          setIsValidSession(false);
        }
      }
    };

    checkSession();
  }, [supabase.auth]);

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
      const { error: updateError } = await supabase.auth.updateUser({
        password: password,
      });

      if (updateError) {
        setError(t.error);
      } else {
        setSuccess(true);
        // Sign out and redirect to login after 2 seconds
        setTimeout(async () => {
          await supabase.auth.signOut();
          router.push("/login");
        }, 2000);
      }
    } catch {
      setError(t.error);
    } finally {
      setLoading(false);
    }
  };

  if (isValidSession === null) {
    return <Loader2 className="mx-auto h-7 w-7 animate-spin" aria-hidden />;
  }

  if (!isValidSession) {
    return (
      <>
        <h1 className={styles.title}>{t.title}</h1>
        <p className={styles.lead}>{t.invalidLink}</p>
        <Link href="/forgot-password" className="site-button mt-8 w-full">
          {t.backToLogin}
        </Link>
      </>
    );
  }

  if (success) {
    return (
      <>
        <h1 className={styles.title}>{t.title}</h1>
        <p className={styles.lead} role="status">
          {t.success}
        </p>
      </>
    );
  }

  return (
    <>
      <h1 className={styles.title}>{t.title}</h1>
      <p className={styles.lead}>{t.description}</p>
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
