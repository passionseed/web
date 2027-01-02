import { ForgotPasswordForm } from "@/components/auth/ForgotPasswordForm";
import { SiteChrome } from "@/components/site/SiteChrome";
import styles from "@/components/site/tool.module.css";
import { DEFAULT_NEXT } from "@/lib/auth/loginPath";
import { safeRedirectPath } from "@/lib/security/redirects";

export default async function ForgotPasswordPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const next = safeRedirectPath((await searchParams).next, DEFAULT_NEXT);
  return (
    <SiteChrome src="forgot-password" stars>
      <main className={styles.column}>
        <ForgotPasswordForm next={next} />
      </main>
    </SiteChrome>
  );
}
