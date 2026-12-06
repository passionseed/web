"use client";

import { useEffect, useState } from "react";

import { prepareElementalDiscordLink } from "@/app/hackathon/join/[token]/discord-actions";
import { EL } from "@/components/hackathon/poster/elemental/brand";
import { armDiscordSignInRetry, disarmDiscordSignInRetry, takeDiscordSignInRetry } from "@/lib/hackathon/elemental/discord-signin-retry";
import {
  ELEMENTAL_DISCORD_BUTTON_TH,
  ELEMENTAL_DISCORD_SCOPES,
  elementalDiscordCallbackUrl,
  type ElementalDiscordReturn,
} from "@/lib/hackathon/elemental/discordLink";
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
 *
 * Before leaving for Discord, the server checks who may connect: anyone with
 * the pay link while the sign-up has no account, else only that account,
 * which gets a one-time state the callback spends (discord-actions.ts).
 *
 * retryAfterLink: the page is back from a link Supabase refused because the
 * Discord belongs to another account (?discord=identity_taken). If this
 * browser's own press started that link, sign in with Discord once, on its
 * own; otherwise it's a plain button (discord-signin-retry.ts).
 */
/**
 * The connect button's label. An email to students quotes it word for word,
 * so every "connect Discord" button uses exactly this.
 */
export const CONNECT_DISCORD_LABEL = ELEMENTAL_DISCORD_BUTTON_TH;

/** The sign-up has an account, and this browser isn't signed into it. Reviewed by Gemini and Codex. */
export const OWNER_SESSION_COPY =
  "การสมัครนี้ผูกกับบัญชีไว้แล้ว ไปที่หน้าหลักของงาน เข้าสู่ระบบด้วยบัญชีนั้น แล้วค่อยกดเชื่อม Discord";

export function ConnectDiscord({
  token,
  className,
  style,
  label = CONNECT_DISCORD_LABEL,
  link,
  retryAfterLink,
  returnTo = "join",
  demo,
}: {
  token: string;
  className: string;
  style: React.CSSProperties;
  label?: string;
  link?: boolean;
  retryAfterLink?: boolean;
  /** "discord": come back to the permanent link (/hackathon/discord) instead of the sign-up page. */
  returnTo?: ElementalDiscordReturn;
  demo?: boolean;
}) {
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);
  const [ownerOnly, setOwnerOnly] = useState(false);

  // Coming back with the browser's back button restores a pressed button.
  useEffect(() => {
    const onShow = (event: PageTransitionEvent) => {
      if (event.persisted) setPending(false);
    };
    window.addEventListener("pageshow", onShow);
    return () => window.removeEventListener("pageshow", onShow);
  }, []);

  // Once per press: the mark is spent here, and the retry (no link) never leaves a new one.
  useEffect(() => {
    if (!retryAfterLink || demo || !takeDiscordSignInRetry(token)) return;
    queueMicrotask(() => void connect());
    // Mount only: a re-render must never start a second trip to Discord.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function connect() {
    if (demo) return;
    setPending(true);
    setFailed(false);
    setOwnerOnly(false);
    const prepared = await prepareElementalDiscordLink(token).catch(() => ({ ok: false as const, reason: "error" as const }));
    if (!prepared.ok) {
      if (prepared.reason === "owner_session") setOwnerOnly(true);
      else setFailed(true);
      setPending(false);
      return;
    }
    const supabase = createClient();
    const credentials = {
      provider: "discord" as const,
      options: {
        redirectTo: elementalDiscordCallbackUrl(token, window.location.origin, returnTo),
        scopes: ELEMENTAL_DISCORD_SCOPES,
        queryParams: { prompt: "consent" },
      },
    };
    if (link) {
      const { data } = await supabase.auth.getUser();
      // An account that already has a Discord can't link one again (Supabase 422
      // "Identity is already linked"): signing in with Discord reaches the same account.
      if (data.user && !data.user.identities?.some((i) => i.provider === "discord")) {
        armDiscordSignInRetry(token);
        const linked = await supabase.auth.linkIdentity(credentials);
        if (!linked.error) return;
        disarmDiscordSignInRetry();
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
      {ownerOnly && (
        <p className="text-sm" style={{ color: EL.flame }} role="alert">
          {OWNER_SESSION_COPY}
        </p>
      )}
    </div>
  );
}
