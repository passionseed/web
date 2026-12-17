"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { EL_FONT } from "@/components/hackathon/poster/elemental/brand";
import { mentorTimeLabel } from "@/lib/elemental/core/mentor";
import { DOOR_COPY } from "@/lib/hackathon/elemental/mentor-door";

import { Body, SecondaryButton, v } from "../share/ui";

/**
 * Under one of the team's coming talks: cancel it for the whole team. Asks
 * once before doing it, since any member can press it and the mentor is told.
 * The server decides whether it is this team's talk and still cancellable.
 */
export function TeamTalkCancel({ bookingId, mentorName, slot }: { bookingId: string; mentorName: string; slot: string }) {
  const router = useRouter();
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // A talk that has started can't be cancelled; the server refuses it too.
  const [started] = useState(() => new Date(slot).getTime() <= Date.now());
  if (started) return null;

  async function cancel() {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/hackathon/elemental/mentors/cancel", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bookingId }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) setError(data.error ?? DOOR_COPY.cancelFailed);
      setAsking(false);
      // Cancelled, or already gone: the list and the open times are redrawn either way.
      router.refresh();
    } catch {
      setError(DOOR_COPY.cancelFailed);
    } finally {
      setBusy(false);
    }
  }

  if (!asking) {
    return (
      <>
        <button
          type="button"
          onClick={() => {
            setError(null);
            setAsking(true);
          }}
          className="inline-flex min-h-11 items-center underline underline-offset-4"
          style={{ fontFamily: EL_FONT.body, fontSize: 15, lineHeight: "24px", color: v.secondary }}
        >
          {DOOR_COPY.cancel}
        </button>
        {error ? (
          <p role="alert" style={{ fontFamily: EL_FONT.body, fontSize: 14, lineHeight: "22px", color: v.error }}>
            {error}
          </p>
        ) : null}
      </>
    );
  }

  return (
    <div className="mt-2" role="group" aria-label={DOOR_COPY.cancel}>
      <Body>{DOOR_COPY.cancelAsk(mentorTimeLabel(slot), mentorName)}</Body>
      <div className="mt-3 flex flex-wrap gap-2">
        <SecondaryButton onClick={cancel} disabled={busy}>
          {busy ? DOOR_COPY.cancelling : DOOR_COPY.cancelYes}
        </SecondaryButton>
        <SecondaryButton onClick={() => setAsking(false)} disabled={busy}>
          {DOOR_COPY.cancelNo}
        </SecondaryButton>
      </div>
    </div>
  );
}
