"use client";

import { useState } from "react";

import { EL } from "@/components/hackathon/poster/elemental/brand";
import { ELEMENTAL_DISCORD_SCOPES, isElementalDiscordPage } from "@/lib/hackathon/elemental/discordLink";
import { createClient } from "@/utils/supabase/client";

import { EmailCode, HOME_PATH } from "../EmailCodeStep";

const button = "inline-flex w-full items-center justify-center rounded-full px-6 py-3.5 text-base font-semibold";
const filled = { backgroundColor: EL.flame, color: EL.flameWhite };

/** Discord sign-in that comes back to the home (or to `next`). The permanent link reuses it to put a linked Discord back in the server. */
export function DiscordSignIn({
  demo,
  next = HOME_PATH,
  label = "เข้าด้วย Discord",
  consent,
}: {
  demo?: boolean;
  next?: string;
  label?: string;
  /** Show Discord's account screen even when already authorised, so a shared device can't go through on someone else's Discord. */
  consent?: boolean;
}) {
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);
  async function go() {
    if (demo) return;
    setPending(true);
    setFailed(false);
    const url = new URL("/auth/callback", window.location.origin);
    url.searchParams.set("next", next);
    const { error } = await createClient().auth.signInWithOAuth({
      provider: "discord",
      options: { redirectTo: url.toString(), scopes: ELEMENTAL_DISCORD_SCOPES, ...(consent ? { queryParams: { prompt: "consent" } } : {}) },
    });
    if (error) {
      setFailed(true);
      setPending(false);
    }
  }
  // DRAFT copy
  return (
    <div className="space-y-2">
      <button type="button" onClick={go} disabled={pending} aria-busy={pending} className={button} style={filled}>
        {pending ? "กำลังเปิด Discord…" : label}
      </button>
      {failed && (
        <p className="text-sm" style={{ color: EL.flame }} role="alert">
          เปิด Discord ไม่สำเร็จ ลองอีกครั้ง
        </p>
      )}
    </div>
  );
}

// DRAFT copy
const LINKED_DISCORD = "การสมัครนี้เข้าด้วย Discord ไว้แล้ว กดปุ่มข้างล่าง แล้วใช้ Discord บัญชีเดิม";

/**
 * "Use the email you paid with": type it, then the 6-digit code. Same answer whether or not it has paid.
 * `offerDiscord`: the Discord button isn't on screen already (email-only), so show one when the
 * sign-up turns out to be linked to a Discord account.
 */
function EmailSignIn({ demo, startOpen, offerDiscord, next = HOME_PATH }: { demo?: boolean; startOpen?: boolean; offerDiscord?: boolean; next?: string }) {
  const [open, setOpen] = useState(Boolean(startOpen));
  const [email, setEmail] = useState("");
  const [sentTo, setSentTo] = useState<string | null>(null);
  // The right code, but the sign-up is linked to a Discord account with another
  // email, in practice one made on the pay page.
  const [linkedDiscord, setLinkedDiscord] = useState(false);

  // DRAFT copy
  if (sentTo) {
    return (
      <div className="space-y-2">
        <EmailCode
          sendUrl="/api/hackathon/elemental/account/code"
          verifyUrl="/api/hackathon/elemental/account/verify"
          body={{ email: sentTo }}
          sentLine={
            <>
              ถ้า <span className="font-semibold">{sentTo}</span> ตรงกับอีเมลที่ใช้สมัคร ระบบจะส่งรหัส 6 หลักไปให้ ใส่รหัสตรงนี้
            </>
          }
          doneHref={demo ? `${HOME_PATH}/demo` : next}
          errorCopy={offerDiscord ? { linked_discord: LINKED_DISCORD } : undefined}
          onError={(code) => setLinkedDiscord(code === "linked_discord")}
          demo={demo}
        />
        {offerDiscord && linkedDiscord && <DiscordSignIn demo={demo} next={next} />}
        <button
          type="button"
          onClick={() => {
            setSentTo(null);
            setLinkedDiscord(false);
          }}
          className="text-sm underline underline-offset-4"
          style={{ color: EL.inkSoft }}
        >
          ใช้อีเมลอื่น
        </button>
      </div>
    );
  }
  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="block w-full text-center text-sm underline underline-offset-4" style={{ color: EL.inkSoft }}>
        ไม่มี Discord? ใช้อีเมลที่ใช้สมัคร
      </button>
    );
  }
  return (
    <form
      className="space-y-2"
      onSubmit={(e) => {
        e.preventDefault();
        const value = email.trim().toLowerCase();
        if (value.includes("@")) setSentTo(value);
      }}
    >
      <label htmlFor="signin-email" className="block text-sm">
        อีเมลที่ใช้สมัคร
      </label>
      <div className="flex gap-2">
        <input
          id="signin-email"
          type="email"
          autoComplete="email"
          inputMode="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="min-w-0 flex-1 rounded-lg px-4 py-3 outline-none"
          style={{ backgroundColor: "white", boxShadow: `inset 0 0 0 1px ${EL.ink}` }}
        />
        <button type="submit" className="rounded-full px-4 text-sm font-semibold" style={{ boxShadow: `inset 0 0 0 1px ${EL.ink}` }}>
          ส่งรหัส
        </button>
      </div>
    </form>
  );
}

/** The home's sign-in: Discord one-tap first, the email code as the backup. `next`: where to land after (default the home). */
export function HomeSignIn({ demo, emailOnly, next }: { demo?: boolean; emailOnly?: boolean; next?: string }) {
  return (
    <div className="space-y-4">
      {/* The permanent link can claim a sign-up by email: show Discord's account screen, so a shared browser can't sign in as whoever used it last. */}
      {!emailOnly && <DiscordSignIn demo={demo} next={next} consent={next ? isElementalDiscordPage(next) : false} />}
      <EmailSignIn demo={demo} startOpen={emailOnly} offerDiscord={emailOnly} next={next} />
    </div>
  );
}
