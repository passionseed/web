"use client";

import { useState } from "react";

import { ELEMENTAL_DISCORD_SCOPES } from "@/lib/hackathon/elemental/discordLink";
import { RESEARCH_VOICE_LATER_TH, RESEARCH_VOICE_TH, type ResearchVoice } from "@/lib/hackathon/elemental/research";
import { createClient } from "@/utils/supabase/client";

import { ErrorText, Muted, outline, primaryClass } from "./ui";

/**
 * In place of the research choice, for a session that can't make it
 * (research.ts, researchVoice): the choice is the student's, from their own
 * Discord. Signed in another way, they can sign in with Discord here and come
 * back to this page; under an unsent questionnaire (`later`) they send it first.
 */
export function ResearchVoiceNote({
  voice,
  optIn,
  later,
  demo,
}: {
  voice: Exclude<ResearchVoice, "student">;
  optIn: boolean;
  /** Under a questionnaire not sent yet: no button, so the answers aren't lost. */
  later?: boolean;
  demo?: boolean;
}) {
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);

  async function signInWithDiscord() {
    if (demo) return;
    setPending(true);
    setFailed(false);
    const url = new URL("/auth/callback", window.location.origin);
    url.searchParams.set("next", `${window.location.pathname}${window.location.search}`);
    const { error } = await createClient().auth.signInWithOAuth({
      provider: "discord",
      options: { redirectTo: url.toString(), scopes: ELEMENTAL_DISCORD_SCOPES },
    });
    if (error) {
      setFailed(true);
      setPending(false);
    }
  }

  return (
    <section className="space-y-3">
      <p className="font-semibold">งานวิจัย: {optIn ? "ให้ใช้คำตอบได้" : "ไม่ให้ใช้"}</p>
      <Muted>{voice === "other_session" && later ? RESEARCH_VOICE_LATER_TH : RESEARCH_VOICE_TH[voice]}</Muted>
      {voice === "other_session" && !later && (
        <button
          type="button"
          onClick={signInWithDiscord}
          disabled={pending}
          aria-busy={pending}
          className={primaryClass}
          style={outline}
        >
          {pending ? "กำลังเปิด Discord…" : "เข้าด้วย Discord"}
        </button>
      )}
      {failed && <ErrorText>เปิด Discord ไม่สำเร็จ ลองอีกครั้ง</ErrorText>}
    </section>
  );
}
