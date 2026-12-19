"use client";

import { useEffect, useState } from "react";

import { SHIFT_HIGH_DISCORD_SCOPES, shiftHighDiscordCallbackUrl } from "@/lib/shift-high/discordLink";
import { createClient } from "@/utils/supabase/client";

import s from "./map.module.css";

/**
 * Adds Discord to the signed-in account (linkIdentity), then Discord sends
 * them back through /auth/callback to /shift-high/discord. Never signs in
 * as another account: if linking is refused, it says so.
 */
export function LinkDiscordButton({ label }: { label: string }) {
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

  async function link() {
    setPending(true);
    setFailed(false);
    const { error } = await createClient().auth.linkIdentity({
      provider: "discord",
      options: { redirectTo: shiftHighDiscordCallbackUrl(window.location.origin), scopes: SHIFT_HIGH_DISCORD_SCOPES },
    });
    if (error) {
      console.error("[shift-high-discord] linking Discord failed:", error.message);
      setFailed(true);
      setPending(false);
    }
  }

  return (
    <div>
      <button type="button" className={s.btn} onClick={link} disabled={pending} aria-busy={pending}>
        {pending ? "กำลังเปิด Discord…" : label}
      </button>
      {failed && (
        <p className={s.error} role="alert">
          เปิด Discord ไม่สำเร็จ ลองอีกครั้ง หรือบอกพี่ทีมงานในห้อง Discord
        </p>
      )}
    </div>
  );
}
