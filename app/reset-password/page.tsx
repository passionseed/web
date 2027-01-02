import { cookies } from "next/headers";

import { ResetPasswordForm } from "@/components/auth/ResetPasswordForm";
import { SiteChrome } from "@/components/site/SiteChrome";
import styles from "@/components/site/tool.module.css";
import { DEFAULT_NEXT } from "@/lib/auth/loginPath";
import { recoveringAccount, RESET_NEXT_COOKIE } from "@/lib/auth/recoveryProof";
import { safeRedirectPath } from "@/lib/security/redirects";
import { createClient } from "@/utils/supabase/server";

type Params = { next?: string; link?: string; error?: string; error_code?: string };

/** Where a reset link ends up, by way of proxy.ts and /auth/recovery. Without a fresh one, it only offers to send another. */
export default async function ResetPasswordPage({ searchParams }: { searchParams: Promise<Params> }) {
  const params = await searchParams;
  const next = safeRedirectPath(params.next ?? (await cookies()).get(RESET_NEXT_COOKIE)?.value, DEFAULT_NEXT);
  // A dead link never falls back to a reset someone else left open here.
  const dead = Boolean(params.link || params.error || params.error_code);
  const account = dead ? null : await recoveringAccount(await createClient());

  return (
    <SiteChrome src="reset-password" stars>
      <main className={styles.column}>
        <ResetPasswordForm account={account} next={next} />
      </main>
    </SiteChrome>
  );
}
