import Link from "next/link";
import { redirect } from "next/navigation";
import styles from "@/components/site/tool.module.css";
import { LINKED_ELSEWHERE } from "@/lib/auth/loginCopy";
import { DEFAULT_NEXT, loginPath } from "@/lib/auth/loginPath";
import { loginReason } from "@/lib/auth/loginReason";
import { shiftDiscordAuthError } from "@/lib/shift/discordAuth";
import { safeRedirectPath } from "@/lib/security/redirects";

type ErrorParams = { [key: string]: string | string[] | undefined };

/** The failures that need steps of their own. Any other goes back to /login with a plain reason. */
function AuthCodeErrorContent({ searchParams }: { searchParams: ErrorParams }) {
  const params = new URLSearchParams();
  for (const key of ["error", "error_code", "error_description"]) {
    const value = searchParams[key];
    if (typeof value === "string") params.set(key, value);
  }
  const next = safeRedirectPath(searchParams.next, DEFAULT_NEXT);

  switch (shiftDiscordAuthError(params)) {
    // Linking a social account that already belongs to a different user is not a
    // failure of the link: it is two accounts for one person.
    case "discord_identity_exists":
      return <IdentityAlreadyLinked next={next} />;
    // Discord only shares a verified email, and Supabase refuses a sign-in
    // without one. The student can fix this in Discord, so say how in Thai.
    case "discord_email":
      return <DiscordEmailMissing next={next} />;
    default:
      redirect(loginPath(next, { reason: loginReason(params) }));
  }
}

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
 * Supabase has no account merge, so a retry would fail the same way. The one
 * thing that works right away is signing in with that social account itself.
 */
function IdentityAlreadyLinked({ next }: { next: string }) {
  return (
    <>
      <h1 className={styles.title}>{LINKED_ELSEWHERE.title}</h1>
      <p className={styles.lead}>{LINKED_ELSEWHERE.lead}</p>

      <Link href={loginPath(next, { switch: "1" })} className="site-button mt-8 w-full">
        {LINKED_ELSEWHERE.button}
      </Link>

      <p className={`${styles.quiet} mt-6`} lang="en">
        {LINKED_ELSEWHERE.english}
      </p>
    </>
  );
}

export default async function AuthCodeErrorPage({ searchParams }: { searchParams: Promise<ErrorParams> }) {
  const searchParamsResolved = await searchParams;

  return <AuthCodeErrorContent searchParams={searchParamsResolved} />;
}
