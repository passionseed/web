"use client";

import { useState, type CSSProperties } from "react";

import { createClient } from "@/utils/supabase/client";

/**
 * Signed in with the wrong account (often Google, when the student's seat and
 * team access sit on the account they made with Discord): sign this browser
 * out, then sign in with Discord and come back to `next`.
 *
 * Discord always asks to authorize (prompt=consent), so a student on a shared
 * device sees which Discord account is about to be used.
 */
export function SwitchToDiscordButton({
  next,
  label = "ออกจากบัญชีนี้ แล้วเข้าด้วย Discord",
  scopes,
  className,
  style,
}: {
  next: string;
  label?: string;
  scopes?: string;
  className?: string;
  style?: CSSProperties;
}) {
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);

  async function go() {
    setPending(true);
    setFailed(false);
    const supabase = createClient();
    await supabase.auth.signOut({ scope: "local" }).catch(() => undefined);
    const url = new URL("/auth/callback", window.location.origin);
    url.searchParams.set("next", next);
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "discord",
      options: { redirectTo: url.toString(), queryParams: { prompt: "consent" }, ...(scopes ? { scopes } : {}) },
    });
    if (error) {
      console.error("[switch-to-discord] Discord sign-in failed:", error.message);
      setFailed(true);
      setPending(false);
    }
  }

  return (
    <div className="space-y-2">
      <button type="button" onClick={go} disabled={pending} aria-busy={pending} className={className} style={style}>
        {pending ? "กำลังเปิด Discord…" : label}
      </button>
      {failed && (
        <p className="text-sm" role="alert">
          เปิด Discord ไม่สำเร็จ ลองอีกครั้ง
        </p>
      )}
    </div>
  );
}
