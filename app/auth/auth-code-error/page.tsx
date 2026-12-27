import Link from "next/link";
import { Wordmark } from "@/components/brand/Wordmark";
import styles from "@/components/site/tool.module.css";
import { shiftDiscordAuthError } from "@/lib/shift/discordAuth";
import { safeRedirectPath } from "@/lib/security/redirects";

function AuthCodeErrorContent({ searchParams }: { searchParams: { [key: string]: string | string[] | undefined } }) {
  const error = searchParams?.error as string;
  const errorCode = searchParams?.error_code as string;
  const errorDescription = searchParams?.error_description as string;
  const details = searchParams?.details as string;

  // Linking a social account that already belongs to a different user is not a
  // failure of the link — it is two accounts for one person, and none of the
  // generic advice below ("your link expired", "complete your profile") applies.
  if (errorCode === "identity_already_exists") {
    return <IdentityAlreadyLinked />;
  }

  // Discord only shares a verified email, and Supabase refuses a sign-in
  // without one. The student can fix this in Discord, so say how in Thai
  // instead of showing a raw "Server Error".
  const params = new URLSearchParams();
  if (errorCode) params.set("error_code", errorCode);
  if (errorDescription) params.set("error_description", errorDescription);
  if (shiftDiscordAuthError(params) === "discord_email") {
    return <DiscordEmailMissing next={safeRedirectPath(searchParams?.next as string, "/me")} />;
  }

  const getErrorMessage = () => {
    switch (error) {
      case 'profile_creation_failed':
        if (details === 'fallback_failed') {
          return 'Both automatic and manual profile creation failed. This may be a database permissions issue.';
        }
        return 'Failed to create user profile. Our system will attempt to create it automatically on retry.';
      case 'profile_fetch_failed':
        return 'Unable to retrieve user profile information. The profile may have been created but cannot be accessed.';
      case 'server_error':
        return errorDescription || 'A server error occurred during authentication.';
      default:
        return 'An unexpected error occurred during the authentication process.';
    }
  };

  const getErrorTitle = () => {
    switch (error) {
      case 'profile_creation_failed':
      case 'profile_fetch_failed':
        return 'Profile Error';
      case 'server_error':
        return 'Server Error';
      default:
        return 'Authentication Error';
    }
  };

  return (
    <>
      <h1 className={styles.title}>{getErrorTitle()}</h1>
      <p className={styles.lead}>{getErrorMessage()}</p>

      <section className={styles.section}>
        <h2 className={styles.subtitle}>Possible causes:</h2>
        <ul className={LIST}>
          <li>Your authentication link may have expired</li>
          <li>The link may have been used already</li>
          <li>There was a database connection issue</li>
          {error === 'profile_creation_failed' && (
            <li>Database permissions may need to be updated</li>
          )}
          {details && (
            <li>Technical details: {decodeURIComponent(details)}</li>
          )}
        </ul>
      </section>

      <div className="mt-8 grid gap-3">
        <Link href="/onboard" className="site-button">
          Continue Setup
        </Link>
        <Link href="/login" className="site-button-ghost">
          Try Logging In Again
        </Link>
      </div>

      <p className={`${styles.quiet} mt-4`}>
        If this problem persists, please{" "}
        <Link href="/contact" className="site-link">
          contact support
        </Link>
      </p>
    </>
  );
}

const LIST = "mt-3 list-disc space-y-2 pl-5 leading-relaxed text-[var(--site-secondary)]";

/** Thai first: these are students signing in with Discord. */
function DiscordEmailMissing({ next }: { next: string }) {
  const retry = next === "/me" ? "/login" : `/login?next=${encodeURIComponent(next)}`;
  return (
    <>
      <h1 className={styles.title}>บัญชี Discord นี้ยังไม่ได้ยืนยันอีเมล</h1>
      <p className={styles.lead}>
        Discord ส่งอีเมลให้ระบบเฉพาะบัญชีที่ยืนยันอีเมลแล้ว ทำตามนี้แล้วลองใหม่ได้เลย
      </p>

      <ol className={`${styles.section} list-decimal space-y-2 pl-5 leading-relaxed`}>
        <li>เปิด Discord &gt; ตั้งค่าผู้ใช้ &gt; บัญชีของฉัน</li>
        <li>ตรงช่องอีเมล เพิ่มอีเมล หรือกดยืนยันอีเมลที่มีอยู่</li>
        <li>กดลิงก์ยืนยันในอีเมลที่ Discord ส่งมา</li>
        <li>กลับมากดปุ่มด้านล่าง</li>
      </ol>

      <Link href={retry} className="site-button mt-8 w-full">
        ลองเข้าสู่ระบบอีกครั้ง
      </Link>

      <p className={`${styles.quiet} mt-6`} lang="en">
        Your Discord account has no verified email. Verify it in Discord under
        User Settings &gt; My Account, then sign in again.
      </p>
    </>
  );
}

/**
 * Supabase has no account merge. If the Discord account is already an identity
 * on another user, the only two honest routes are: sign in as that user, or
 * have the identity removed from it first. Both are offered plainly rather than
 * inviting a retry that will fail the same way.
 */
function IdentityAlreadyLinked() {
  return (
    <>
      <h1 className={styles.title}>This account is already connected elsewhere</h1>
      <p className={styles.lead}>
        The social account you just tried to connect already belongs to a
        different <Wordmark /> account, usually because you signed up with it
        before, then signed in another way today.
      </p>

      <section className={styles.section}>
        <h2 className={styles.subtitle}>What to do</h2>
        <ul className={LIST}>
          <li>
            Sign out, then sign in with that social account directly. Everything
            works from there. Nothing else needs connecting.
          </li>
          <li>
            If you would rather keep the account you are in now, tell us in
            Discord. Moving a social account between two <Wordmark /> accounts has
            to be done on our side.
          </li>
        </ul>
      </section>

      <div className="mt-8 grid gap-3">
        <Link href="/login" className="site-button">
          Sign in with that account instead
        </Link>
        <Link href="/projectseed/hub" className="site-button-ghost">
          Back to the hub
        </Link>
      </div>
    </>
  );
}

export default async function AuthCodeErrorPage({ searchParams }: { searchParams: Promise<{ [key: string]: string | string[] | undefined }> }) {
  const searchParamsResolved = await searchParams;

  return <AuthCodeErrorContent searchParams={searchParamsResolved} />;
}
