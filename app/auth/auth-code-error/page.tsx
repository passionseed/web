import Link from "next/link";
import { Button } from "@/components/ui/button";
import { AlertCircle } from "lucide-react";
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
    <div className="w-full max-w-md space-y-8">
      <div className="text-center">
        <AlertCircle className="mx-auto h-12 w-12 text-destructive" />
        <h2 className="mt-6 text-3xl font-bold tracking-tight text-foreground">
          {getErrorTitle()}
        </h2>
        <p className="mt-2 text-sm text-muted-foreground">
          {getErrorMessage()}
        </p>
      </div>
      
      <div className="rounded-md bg-destructive/10 p-4">
        <div className="flex">
          <div className="flex-shrink-0">
            <AlertCircle className="h-5 w-5 text-destructive" />
          </div>
          <div className="ml-3">
            <h3 className="text-sm font-medium text-destructive">
              Possible causes:
            </h3>
            <div className="mt-2 text-sm text-destructive/80">
              <ul className="list-disc space-y-1 pl-5">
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
            </div>
          </div>
        </div>
      </div>

      <div className="space-y-4">
        <Button asChild className="w-full">
          <Link href="/onboard">
            Continue Setup
          </Link>
        </Button>

        <Button variant="outline" asChild className="w-full">
          <Link href="/login">
            Try Logging In Again
          </Link>
        </Button>
      </div>

      <div className="text-center">
        <p className="text-sm text-muted-foreground">
          If this problem persists, please{" "}
          <Link href="/contact" className="font-medium text-primary hover:underline">
            contact support
          </Link>
        </p>
      </div>
    </div>
  );
}

/** Thai first: these are students signing in with Discord. */
function DiscordEmailMissing({ next }: { next: string }) {
  const retry = next === "/me" ? "/login" : `/login?next=${encodeURIComponent(next)}`;
  return (
    <div className="w-full max-w-md space-y-8">
      <div className="text-center">
        <AlertCircle className="mx-auto h-12 w-12 text-destructive" />
        <h2 className="mt-6 text-2xl font-bold tracking-tight text-foreground">
          บัญชี Discord นี้ยังไม่ได้ยืนยันอีเมล
        </h2>
        <p className="mt-2 text-sm text-muted-foreground">
          Discord ส่งอีเมลให้ระบบเฉพาะบัญชีที่ยืนยันอีเมลแล้ว ทำตามนี้แล้วลองใหม่ได้เลย
        </p>
      </div>

      <ol className="list-decimal space-y-2 rounded-md bg-muted p-4 pl-9 text-sm text-foreground">
        <li>เปิด Discord &gt; ตั้งค่าผู้ใช้ &gt; บัญชีของฉัน</li>
        <li>ตรงช่องอีเมล เพิ่มอีเมล หรือกดยืนยันอีเมลที่มีอยู่</li>
        <li>กดลิงก์ยืนยันในอีเมลที่ Discord ส่งมา</li>
        <li>กลับมากดปุ่มด้านล่าง</li>
      </ol>

      <p className="text-center text-xs text-muted-foreground">
        Your Discord account has no verified email. Verify it in Discord under
        User Settings &gt; My Account, then sign in again.
      </p>

      <Button asChild className="w-full">
        <Link href={retry}>ลองเข้าสู่ระบบอีกครั้ง</Link>
      </Button>
    </div>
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
    <div className="w-full max-w-md space-y-8">
      <div className="text-center">
        <AlertCircle className="mx-auto h-12 w-12 text-destructive" />
        <h2 className="mt-6 text-3xl font-bold tracking-tight text-foreground">
          This account is already connected elsewhere
        </h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The social account you just tried to connect already belongs to a
          different PassionSeed account — usually because you signed up with it
          before, then signed in another way today.
        </p>
      </div>

      <div className="rounded-md bg-muted p-4 text-sm text-muted-foreground">
        <p className="font-medium text-foreground">What to do</p>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          <li>
            Sign out, then sign in with that social account directly. Everything
            works from there — nothing else needs connecting.
          </li>
          <li>
            If you would rather keep the account you are in now, tell us in
            Discord. Moving a social account between two PassionSeed accounts has
            to be done on our side.
          </li>
        </ul>
      </div>

      <div className="space-y-4">
        <Button asChild className="w-full">
          <Link href="/login">Sign in with that account instead</Link>
        </Button>

        <Button variant="outline" asChild className="w-full">
          <Link href="/projectseed/hub">Back to the hub</Link>
        </Button>
      </div>
    </div>
  );
}

export default async function AuthCodeErrorPage({ searchParams }: { searchParams: Promise<{ [key: string]: string | string[] | undefined }> }) {
  const searchParamsResolved = await searchParams;
  
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background px-4 py-12 sm:px-6 lg:px-8">
      <AuthCodeErrorContent searchParams={searchParamsResolved} />
    </div>
  );
}