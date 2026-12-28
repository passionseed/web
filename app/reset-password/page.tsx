import { ResetPasswordForm } from "@/components/auth/ResetPasswordForm";
import { SiteChrome } from "@/components/site/SiteChrome";
import styles from "@/components/site/tool.module.css";

export default function ResetPasswordPage() {
  return (
    <SiteChrome src="reset-password" stars>
      <main className={styles.column}>
        <ResetPasswordForm />
      </main>
    </SiteChrome>
  );
}
