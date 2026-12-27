"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ChevronRight, Loader2 } from "lucide-react";
import { useTheme } from "next-themes";

import { LanguagePicker } from "@/components/language-picker";
import { ToolPage, toolDialogClass } from "@/components/site/ToolPage";
import styles from "@/components/site/tool.module.css";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { createClient } from "@/utils/supabase/client";
import { useLanguage } from "@/lib/i18n/language-context";

const THEMES = [
  { id: "light", label: "Light" },
  { id: "dark", label: "Dark" },
  { id: "system", label: "System" },
];

const translations = {
  en: {
    headerTitle: "Settings",
    headerDesc: "Manage your account settings and preferences.",
    preferences: "Preferences",
    preferencesDesc: "Customize your experience.",
    language: "Language",
    languageDesc: "Select your preferred language.",
    appearance: "Appearance",
    appearanceDesc: "Switch between light and dark mode.",
    sections: {
      profile: {
        title: "Profile",
        desc: "Manage your public profile and personal details",
      },
      account: {
        title: "Account",
        desc: "Change your password and manage security settings",
      },
      notifications: {
        title: "Notifications",
        desc: "Manage your alerts (Coming Soon)",
      },
    },
    changePassword: {
      title: "Change Password",
      description: "Enter your new password below.",
      currentPassword: "Current Password",
      newPassword: "New Password",
      confirmPassword: "Confirm New Password",
      currentPlaceholder: "Enter current password",
      newPlaceholder: "Enter new password",
      confirmPlaceholder: "Confirm new password",
      submit: "Update Password",
      submitting: "Updating...",
      success: "Password updated successfully!",
      error: "Failed to update password. Please try again.",
      passwordMismatch: "Passwords do not match",
      passwordTooShort: "Password must be at least 6 characters",
      incorrectPassword: "Current password is incorrect",
    },
    deleteAccount: {
      title: "Delete Account",
      desc: "Permanently delete your account and all data",
      confirmTitle: "Delete your account?",
      confirmDesc:
        "This will permanently delete your account and all associated data, including progress, reflections, and team memberships. This action cannot be undone.",
      typeToConfirm: 'Type "DELETE" to confirm',
      cancel: "Cancel",
      confirm: "Delete Account",
      deleting: "Deleting...",
      error: "Failed to delete account. Please try again.",
    },
  },
  th: {
    headerTitle: "ตั้งค่า",
    headerDesc: "จัดการการตั้งค่าบัญชีและความชอบของคุณ",
    preferences: "ความชอบ",
    preferencesDesc: "ปรับแต่งประสบการณ์การใช้งานของคุณ",
    language: "ภาษา",
    languageDesc: "เลือกภาษาที่คุณต้องการ",
    appearance: "รูปลักษณ์",
    appearanceDesc: "เปลี่ยนระหว่างโหมดสว่างและโหมดมืด",
    sections: {
      profile: {
        title: "โปรไฟล์",
        desc: "จัดการโปรไฟล์สาธารณะและข้อมูลส่วนตัว",
      },
      account: {
        title: "บัญชี",
        desc: "เปลี่ยนรหัสผ่านและจัดการการตั้งค่าความปลอดภัย",
      },
      notifications: {
        title: "การแจ้งเตือน",
        desc: "จัดการการแจ้งเตือนของคุณ (เร็วๆ นี้)",
      },
    },
    changePassword: {
      title: "เปลี่ยนรหัสผ่าน",
      description: "กรุณากรอกรหัสผ่านใหม่ของคุณ",
      currentPassword: "รหัสผ่านปัจจุบัน",
      newPassword: "รหัสผ่านใหม่",
      confirmPassword: "ยืนยันรหัสผ่านใหม่",
      currentPlaceholder: "กรอกรหัสผ่านปัจจุบัน",
      newPlaceholder: "กรอกรหัสผ่านใหม่",
      confirmPlaceholder: "ยืนยันรหัสผ่านใหม่",
      submit: "อัปเดตรหัสผ่าน",
      submitting: "กำลังอัปเดต...",
      success: "อัปเดตรหัสผ่านสำเร็จ!",
      error: "ไม่สามารถอัปเดตรหัสผ่านได้ กรุณาลองอีกครั้ง",
      passwordMismatch: "รหัสผ่านไม่ตรงกัน",
      passwordTooShort: "รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร",
      incorrectPassword: "รหัสผ่านปัจจุบันไม่ถูกต้อง",
    },
    deleteAccount: {
      title: "ลบบัญชี",
      desc: "ลบบัญชีและข้อมูลทั้งหมดของคุณอย่างถาวร",
      confirmTitle: "ลบบัญชีของคุณ?",
      confirmDesc:
        "การดำเนินการนี้จะลบบัญชีและข้อมูลทั้งหมดของคุณอย่างถาวร รวมถึงความคืบหน้า บันทึกสะท้อนคิด และการเป็นสมาชิกทีม ไม่สามารถย้อนกลับได้",
      typeToConfirm: 'พิมพ์ "DELETE" เพื่อยืนยัน',
      cancel: "ยกเลิก",
      confirm: "ลบบัญชี",
      deleting: "กำลังลบ...",
      error: "ไม่สามารถลบบัญชีได้ กรุณาลองอีกครั้ง",
    },
  },
};

export default function SettingsPage() {
  const { theme, setTheme } = useTheme();
  const { language } = useLanguage();
  const t = translations[language] || translations["en"];
  const [mounted, setMounted] = useState(false);
  const supabase = createClient();

  // Password change state
  const [passwordDialogOpen, setPasswordDialogOpen] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordLoading, setPasswordLoading] = useState(false);
  const [passwordError, setPasswordError] = useState("");
  const [passwordSuccess, setPasswordSuccess] = useState(false);

  // Delete account state
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState("");
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  useEffect(() => {
    setMounted(true);
  }, []);

  const handleThemeChange = async (newTheme: string) => {
    setTheme(newTheme);
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (user) {
      await supabase
        .from("user_settings")
        .upsert({ user_id: user.id, theme: newTheme });
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordError("");

    if (newPassword.length < 6) {
      setPasswordError(t.changePassword.passwordTooShort);
      return;
    }

    if (newPassword !== confirmPassword) {
      setPasswordError(t.changePassword.passwordMismatch);
      return;
    }

    setPasswordLoading(true);

    try {
      // Update password directly (user is already authenticated)
      const { error } = await supabase.auth.updateUser({
        password: newPassword,
      });

      if (error) {
        setPasswordError(t.changePassword.error);
      } else {
        setPasswordSuccess(true);
        setTimeout(() => {
          setPasswordDialogOpen(false);
          setPasswordSuccess(false);
          setNewPassword("");
          setConfirmPassword("");
        }, 2000);
      }
    } catch {
      setPasswordError(t.changePassword.error);
    } finally {
      setPasswordLoading(false);
    }
  };

  const handleDeleteAccount = async () => {
    setDeleteError("");
    setDeleteLoading(true);

    try {
      const response = await fetch("/api/profile/delete-account", {
        method: "DELETE",
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        setDeleteError(data.error || t.deleteAccount.error);
        setDeleteLoading(false);
        return;
      }

      // Auth user already gone — clear local session only, then hard-nav.
      // Global signOut can hang/fail; router.push is soft and can leave stale state.
      await supabase.auth.signOut({ scope: "local" }).catch(() => {});
      window.location.href = "/";
    } catch {
      setDeleteError(t.deleteAccount.error);
      setDeleteLoading(false);
    }
  };

  return (
    <ToolPage width="narrow">
      <h1 className={styles.title}>{t.headerTitle}</h1>

      <div className={`${styles.rows} mt-4`}>
        <div className={styles.row}>
          {t.language}
          <LanguagePicker />
        </div>
        <div className={styles.row}>
          {t.appearance}
          <div className="flex gap-2">
            {THEMES.map(({ id, label }) => (
              <button
                key={id}
                type="button"
                onClick={() => handleThemeChange(id)}
                aria-pressed={mounted && theme === id}
                className="site-chip"
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <Link href="/profile" className={styles.row}>
          {t.sections.profile.title}
          <ChevronRight aria-hidden />
        </Link>

        <Dialog open={passwordDialogOpen} onOpenChange={setPasswordDialogOpen}>
          <DialogTrigger asChild>
            <button type="button" className={styles.row}>
              {t.changePassword.title}
              <ChevronRight aria-hidden />
            </button>
          </DialogTrigger>
          <DialogContent className={`${toolDialogClass} max-w-md`}>
            <DialogHeader>
              <DialogTitle className={styles.subtitle}>{t.changePassword.title}</DialogTitle>
              <DialogDescription className={styles.quiet}>{t.changePassword.description}</DialogDescription>
            </DialogHeader>
            <form onSubmit={handleChangePassword} className={styles.form}>
              <div>
                <label htmlFor="newPassword" className={styles.label}>
                  {t.changePassword.newPassword}
                </label>
                <input
                  id="newPassword"
                  type="password"
                  autoComplete="new-password"
                  placeholder={t.changePassword.newPlaceholder}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  required
                  className={styles.input}
                />
              </div>
              <div>
                <label htmlFor="confirmPassword" className={styles.label}>
                  {t.changePassword.confirmPassword}
                </label>
                <input
                  id="confirmPassword"
                  type="password"
                  autoComplete="new-password"
                  placeholder={t.changePassword.confirmPlaceholder}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                  className={styles.input}
                />
              </div>
              {passwordError && (
                <p className={styles.error} role="alert">
                  {passwordError}
                </p>
              )}
              <div className={styles.actions}>
                <button type="button" onClick={() => setPasswordDialogOpen(false)} className="site-button-ghost">
                  {t.deleteAccount.cancel}
                </button>
                <button type="submit" disabled={passwordLoading || !newPassword || !confirmPassword} className="site-button">
                  {passwordLoading && <Loader2 className="h-5 w-5 animate-spin" aria-hidden />}
                  {passwordLoading ? t.changePassword.submitting : t.changePassword.submit}
                </button>
              </div>
            </form>
          </DialogContent>
        </Dialog>

        <div className={`${styles.row} ${styles.off}`}>
          {t.sections.notifications.title}
          <span className={styles.quiet}>{t.sections.notifications.desc}</span>
        </div>
      </div>

      <section className={styles.section}>
        <h2 className={styles.subtitle}>{t.deleteAccount.title}</h2>
        <p className={`${styles.quiet} mt-1`}>{t.deleteAccount.desc}</p>
        <Dialog
          open={deleteDialogOpen}
          onOpenChange={(open) => {
            setDeleteDialogOpen(open);
            if (!open) {
              setDeleteConfirmText("");
              setDeleteError("");
            }
          }}
        >
          <DialogTrigger asChild>
            <button type="button" className={`site-button-ghost ${styles.danger} mt-4`}>
              {t.deleteAccount.confirm}
            </button>
          </DialogTrigger>
          <DialogContent className={`${toolDialogClass} max-w-md`}>
            <DialogHeader>
              <DialogTitle className={styles.subtitle}>{t.deleteAccount.confirmTitle}</DialogTitle>
              <DialogDescription className="text-base leading-relaxed text-[var(--site-secondary)]">
                {t.deleteAccount.confirmDesc}
              </DialogDescription>
            </DialogHeader>
            <div className={styles.form}>
              <div>
                <label htmlFor="deleteConfirm" className={styles.label}>
                  {t.deleteAccount.typeToConfirm}
                </label>
                <input
                  id="deleteConfirm"
                  value={deleteConfirmText}
                  onChange={(e) => setDeleteConfirmText(e.target.value)}
                  placeholder="DELETE"
                  className={styles.input}
                />
              </div>
              {deleteError && (
                <p className={styles.error} role="alert">
                  {deleteError}
                </p>
              )}
              <div className={styles.actions}>
                <button type="button" onClick={() => setDeleteDialogOpen(false)} className="site-button-ghost">
                  {t.deleteAccount.cancel}
                </button>
                <button
                  type="button"
                  disabled={deleteConfirmText !== "DELETE" || deleteLoading}
                  onClick={handleDeleteAccount}
                  className={`site-button-ghost ${styles.danger}`}
                >
                  {deleteLoading && <Loader2 className="h-5 w-5 animate-spin" aria-hidden />}
                  {deleteLoading ? t.deleteAccount.deleting : t.deleteAccount.confirm}
                </button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      </section>

      <AlertDialog open={passwordSuccess} onOpenChange={setPasswordSuccess}>
        <AlertDialogContent className={`${toolDialogClass} max-w-md`}>
          <AlertDialogHeader>
            <AlertDialogTitle className={styles.subtitle}>{t.changePassword.success}</AlertDialogTitle>
            <AlertDialogDescription className={styles.quiet}>
              Your password has been updated successfully.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogAction onClick={() => setPasswordSuccess(false)} className="site-button">
              OK
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </ToolPage>
  );
}
