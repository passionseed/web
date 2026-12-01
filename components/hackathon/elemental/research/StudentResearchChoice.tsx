"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";

import { setStudentResearchChoice } from "@/app/hackathon/join/[token]/research-actions";
import type { ResearchVoice } from "@/lib/hackathon/elemental/research";

import { ResearchVoiceNote } from "./ResearchVoiceNote";
import { ErrorText, Muted, outline, primaryClass } from "./ui";

/**
 * The student's own research yes or no, after the start questionnaire. It can
 * change any time and never affects the hand-in. Only the student's own
 * Discord session may change it (research.ts, researchVoice); any other
 * session sees the choice and how to make it.
 */
export function StudentResearchChoice({
  token,
  memberId,
  optIn: initial,
  voice = "student",
  demo,
}: {
  token: string;
  memberId: string;
  optIn: boolean | null;
  /** Who is looking: only "student" may change it. */
  voice?: ResearchVoice;
  /** Preview only: nothing is saved. */
  demo?: boolean;
}) {
  const router = useRouter();
  const [optIn, setOptIn] = useState(initial === true);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function change() {
    const next = !optIn;
    setError(null);
    if (demo) {
      setOptIn(next);
      return;
    }
    startTransition(async () => {
      const result = await setStudentResearchChoice({ token, memberId, researchOptIn: next });
      if (result.ok) {
        setOptIn(next);
        router.refresh();
      } else setError(result.error);
    });
  }

  if (voice !== "student") return <ResearchVoiceNote voice={voice} optIn={optIn} demo={demo} />;

  return (
    <section className="space-y-3">
      <p className="font-semibold">งานวิจัย: {optIn ? "ให้ใช้คำตอบได้" : "ไม่ให้ใช้"}</p>
      <Muted>เปลี่ยนได้ทุกเมื่อ ไม่มีผลกับการแข่งและการส่งผลงาน</Muted>
      <button type="button" onClick={change} disabled={pending} aria-busy={pending} className={primaryClass} style={outline}>
        {optIn ? "เปลี่ยนเป็น: ไม่ให้ใช้คำตอบ" : "เปลี่ยนเป็น: ให้ใช้คำตอบได้"}
      </button>
      {error && <ErrorText>{error}</ErrorText>}
    </section>
  );
}
