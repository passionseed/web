import { ForgotPasswordForm } from "@/components/auth/ForgotPasswordForm";
import { SiteChrome } from "@/components/site/SiteChrome";
import styles from "@/components/site/tool.module.css";

export default function ForgotPasswordPage() {
  return (
    <SiteChrome src="forgot-password" stars>
      <main className={styles.column}>
        <ForgotPasswordForm />
      </main>
    </SiteChrome>
  );
}
