"use client";

import { useEffect, useState } from "react";

import { EL } from "@/components/hackathon/poster/elemental/brand";
import { ELEMENTAL_DISCORD_SCOPES, elementalDiscordCallbackUrl } from "@/lib/hackathon/elemental/discordLink";
import { createClient } from "@/utils/supabase/client";

/**
 * Signs in with Discord and comes back to this sign-up page through
 * /auth/callback, which links the account and adds them to the server.
 * Discord sign-in reuses the PassionSeed account that already owns the
 * identity, and Supabase links matching verified emails on its own.
 *
 * link: the sign-up already has an account (made with the email code). When
 * this browser is signed in, Discord is added to that account
 * (linkIdentity), so it stays one account. If the project doesn't allow
 * manual linking, it falls back to a plain Discord sign-in, and the callback
 * attaches the Discord to the sign-up without moving it.
 */
/**
 * The connect button's label. An email to students quotes it word for word,
 * so every "connect Discord" button uses exactly this.
 */
export const CONNECT_DISCORD_LABEL = "เข้า Discord ด้วยบัญชีของเรา";

export function ConnectDiscord({
  token,
  className,
  style,
  label = CONNECT_DISCORD_LABEL,
  link,
  demo,
}: {
  token: string;
  className: string;
  style: React.CSSProperties;
  label?: string;
  link?: boolean;
  demo?: boolean;
}) {
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);

  // Coming back with the browser's back button restores a pressed button.
  useEffect(() => {
    const onShow = (event: PageTransitionEvent) => {
      if (event.persisted) setPending(false);
    };
    window.addEventListener("pageshow", onShow);
    return () => window.removeEventListener("pageshow", onShow);
  }, []);

  async function connect() {
    if (demo) return;
    setPending(true);
    setFailed(false);
    const supabase = createClient();
    const credentials = {
      provider: "discord" as const,
      options: {
        redirectTo: elementalDiscordCallbackUrl(token, window.location.origin),
        scopes: ELEMENTAL_DISCORD_SCOPES,
        queryParams: { prompt: "consent" },
      },
    };
    if (link) {
      const { data } = await supabase.auth.getUser();
      if (data.user) {
        const linked = await supabase.auth.linkIdentity(credentials);
        if (!linked.error) return;
        console.warn("[elemental-discord] linking Discord to this account failed, signing in instead:", linked.error.message);
      }
    }
    const { error } = await supabase.auth.signInWithOAuth(credentials);
    if (error) {
      console.error("[elemental-discord] Discord sign-in failed:", error.message);
      setFailed(true);
      setPending(false);
    }
  }

  return (
    <div className="space-y-2">
      <button type="button" onClick={connect} disabled={pending} aria-busy={pending} className={className} style={style}>
        {pending ? "กำลังเปิด Discord…" : label}
      </button>
      {failed && (
        <p className="text-sm" style={{ color: EL.flame }} role="alert">
          เปิด Discord ไม่สำเร็จ ลองอีกครั้ง หรือทักไลน์ทีมงาน
        </p>
      )}
    </div>
  );
}
