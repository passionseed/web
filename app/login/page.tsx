import type { Metadata } from "next";
import { SiteChrome } from "@/components/site/SiteChrome";
import styles from "@/components/auth/login.module.css";
import { LoginSky } from "@/components/auth/LoginSky";
import { SignedInChoice } from "@/components/auth/SignedInChoice";
import { LoginForm, type LoginContext } from "@/components/login-form";
import { accountHint } from "@/lib/auth/accountHint";
import { EARLY_TAP } from "@/lib/auth/earlyTap";
import { inAppBrowser, phoneKind } from "@/lib/auth/inAppBrowser";
import { asLoginReason } from "@/lib/auth/loginReason";
import { previewByToken } from "@/lib/supabase/whiteboards";
import { isAnonymousUser } from "@/lib/supabase/auth";
import { createClient } from "@/utils/supabase/server";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { isHackathonPath } from "@/lib/hackathon/elemental/discordLink";
import { safeRedirectPath } from "@/lib/security/redirects";

export const metadata: Metadata = {
  title: "เข้าสู่ระบบ",
  description: "เข้าสู่ PassionSeed ด้วยบัญชี Google หรือ Discord แล้วกลับไปสร้างโปรเจกต์และเรียนรู้ต่อ",
};

export const dynamic = "force-dynamic";

/** Whiteboard links land here when signed out; say so, and show the board for share links. */
async function loginContext(next: string): Promise<LoginContext | undefined> {
  if (next === "/calendar" || next.startsWith("/calendar?")) {
    return {
      title: ["เข้าสู่ระบบ", "แล้วดูนัดของเพื่อน"],
    };
  }
  if (next !== "/whiteboard" && !next.startsWith("/whiteboard/")) return undefined;
  const token = next.match(/^\/whiteboard\/join\/([0-9a-f]{32})/)?.[1];
  const board = token ? await previewByToken(token).catch(() => null) : null;
  if (board) {
    return {
      title: ["เข้าสู่ระบบ", "แล้วเข้าบอร์ดเลย"],
      board,
    };
  }
  return {
    title: ["เข้าสู่ระบบ", "เพื่อเปิดไวท์บอร์ด"],
  };
}

export default async function LoginPage({
  searchParams,
}: {
  searchParams?: Promise<{ next?: string; reason?: string; switch?: string; openExternalBrowser?: string }>;
}) {
  const params = await searchParams;
  const next = safeRedirectPath(params?.next, "/me");
  const reason = asLoginReason(params?.reason);
  const switching = params?.switch === "1";
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  const signedIn = data.user && !isAnonymousUser(data.user) ? data.user : null;
  // Someone who asked to change account, or whose last try failed, sees who is
  // signed in instead of being sent on.
  const staysHere = switching || reason !== null;
  if (signedIn && !staysHere) {
    redirect(next);
  }

  const userAgent = (await headers()).get("user-agent");

  return (
    <SiteChrome src="login" underNav stars>
      <main className={styles.scene} lang="th">
        <LoginSky>
          <div className={styles.scrim} aria-hidden="true" />
          <div className={styles.inner}>
            {signedIn ? (
              <SignedInChoice next={next} hint={accountHint(signedIn.email)} reason={reason} />
            ) : (
              <>
                <LoginForm
                  next={next}
                  context={await loginContext(next)}
                  primary={isHackathonPath(next) ? "discord" : "google"}
                  reason={reason}
                  inApp={inAppBrowser(userAgent)}
                  phone={phoneKind(userAgent)}
                  triedBrowser={params?.openExternalBrowser === "1"}
                  choose={switching}
                />
                <script dangerouslySetInnerHTML={{ __html: EARLY_TAP }} />
              </>
            )}
          </div>
        </LoginSky>
      </main>
    </SiteChrome>
  );
}
