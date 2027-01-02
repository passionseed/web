import type { Metadata } from "next";
import { SiteChrome } from "@/components/site/SiteChrome";
import { ShiftNextHero } from "@/components/shift/next/ShiftNextHero";
import styles from "@/components/auth/login.module.css";
import { SignedInChoice } from "@/components/auth/SignedInChoice";
import { LoginForm, type LoginContext } from "@/components/login-form";
import { accountHint } from "@/lib/auth/accountHint";
import { inAppBrowser } from "@/lib/auth/inAppBrowser";
import { asLoginReason } from "@/lib/auth/loginReason";
import { previewByToken } from "@/lib/supabase/whiteboards";
import { isAnonymousUser } from "@/lib/supabase/auth";
import { createClient } from "@/utils/supabase/server";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import {
  isProfileComplete,
  PROFILE_COMPLETION_SELECT,
} from "@/lib/profile-completion";
import { skipsOnboarding } from "@/lib/onboarding/skipsOnboarding";
import { isHackathonPath } from "@/lib/hackathon/elemental/discordLink";
import { hasHackathonRegistration } from "@/lib/hackathon/elemental/onboardExempt";
import { safeRedirectPath } from "@/lib/security/redirects";

export const metadata: Metadata = {
  title: "เข้าสู่ระบบ",
  description: "เข้าสู่ PassionSeed ด้วยบัญชี Google หรือ Discord แล้วกลับไปสร้างโปรเจกต์และเรียนรู้ต่อ",
};

export const dynamic = "force-dynamic";

/**
 * The live site's sign-in planet (Big preferred it, 2026-12-18), in the site's
 * night: it turns slowly to Thailand, close enough to find Bangkok, far
 * enough to stay a planet.
 */
const LOGIN_GLOBE = {
  zoom: 1.35,
  seconds: 7,
  tint: 0.55,
  // Still, so the canvas can stop drawing once Bangkok's rings have faded.
  drift: 0,
  settle: true,
  // The page has its own stars, and fewer pixels to draw on dense screens.
  stars: false,
  maxDpr: 1.25,
  // Quiet rings that stop soon after arriving, so the beacon marks Bangkok
  // without pulling the eye off the sign-in buttons.
  rings: 0.4,
  ringSeconds: 11,
  // Phones: Bangkok up in the sky, above the copy and the thumb-height buttons.
  phoneLift: 0.29,
  phoneZoom: 0.5,
  blink: false,
};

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
    // A page that is open before onboarding: straight there.
    if (skipsOnboarding(next)) redirect(next);
    // Check if profile is complete before redirecting
    const { data: profileData, error: profileError } = await supabase
      .rpc("get_my_profile")
      .select(`${PROFILE_COMPLETION_SELECT}, is_onboarded`)
      .single();
    const { data: guardianConsent } = await supabase
      .from("profile_guardian_consents")
      .select("guardian_phone, guardian_relationship, consent_confirmed_at")
      .eq("user_id", signedIn.id)
      .maybeSingle();

    if (
      (profileError ||
        !isProfileComplete(profileData, guardianConsent) ||
        !profileData.is_onboarded) &&
      !(await hasHackathonRegistration(supabase))
    ) {
      redirect(
        next === "/me" ? "/onboard" : `/onboard?next=${encodeURIComponent(next)}`
      );
    }

    redirect(next);
  }

  return (
    <SiteChrome src="login" underNav stars>
      <main className={styles.scene} lang="th">
        <ShiftNextHero focusThailand animateFocus shade={false} destination={null} look={LOGIN_GLOBE}>
          <div className={styles.scrim} aria-hidden="true" />
          <div className={styles.inner}>
            {signedIn ? (
              <SignedInChoice next={next} hint={accountHint(signedIn.email)} reason={reason} />
            ) : (
              <LoginForm
                next={next}
                context={await loginContext(next)}
                primary={isHackathonPath(next) ? "discord" : "google"}
                reason={reason}
                inApp={inAppBrowser((await headers()).get("user-agent"))}
                triedBrowser={params?.openExternalBrowser === "1"}
                choose={switching}
              />
            )}
          </div>
        </ShiftNextHero>
      </main>
    </SiteChrome>
  );
}
