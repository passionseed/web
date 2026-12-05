"use client";

import { useState } from "react";

import { EL_GROUND } from "@/components/hackathon/poster/elemental/brand";
import { createClient } from "@/utils/supabase/client";

/**
 * For a signed-in account with no Discord linked: signs out, then opens the
 * sign-in page so the person can come back with Discord.
 */
export function SignOutToDiscord({ next, label }: { next: string; label: string }) {
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        await createClient()
          .auth.signOut()
          .catch(() => null);
        window.location.assign(next);
      }}
      className="mt-5 flex min-h-[56px] w-full items-center justify-center px-4 text-[18px] disabled:opacity-60"
      style={{ background: EL_GROUND.action, color: EL_GROUND.actionInk, fontWeight: 500 }}
    >
      {label}
    </button>
  );
}
