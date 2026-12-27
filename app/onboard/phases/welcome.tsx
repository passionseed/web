"use client";

import { useMemo, useState } from "react";

import styles from "@/components/site/tool.module.css";
import type { CollectedData, OnboardingStep } from "@/types/onboarding";

interface WelcomePhaseProps {
  data: CollectedData;
  oauthName: string | null;
  advance: (
    step: OnboardingStep,
    updates: Partial<CollectedData>
  ) => void | Promise<void>;
  goBack: () => void | Promise<void>;
}

const CONTENT = {
  en: {
    intro: "A short setup before we shape your direction.",
    nameLabel: "What's your first name?",
    namePlaceholder: "Your name",
    greeting: (name: string) =>
      `Hey ${name}, let’s figure out what excites you.`,
    helper: "We’ll walk through a few focused questions.",
    continue: "Continue",
  },
  th: {
    intro: "ตั้งค่าสั้น ๆ ก่อน เราจะช่วยหาทิศทางที่เหมาะกับคุณ",
    nameLabel: "ชื่อของคุณคืออะไร?",
    namePlaceholder: "ชื่อของคุณ",
    greeting: (name: string) =>
      `สวัสดี ${name} เรามาหาสิ่งที่ทำให้คุณรู้สึกอยากไปต่อกัน`,
    helper: "เราจะพาตอบทีละคำถามอย่างมีโครงสร้าง",
    continue: "ไปต่อ",
  },
} as const;

export function WelcomePhase({ data, oauthName, advance }: WelcomePhaseProps) {
  const language = (data.language ?? "th") as "en" | "th";
  const [name, setName] = useState(data.name ?? oauthName ?? "");

  const content = useMemo(() => CONTENT[language], [language]);
  const trimmedName = name.trim();
  const canContinue = trimmedName.length > 0;
  const isOauthUser = Boolean(oauthName);
  const showContinue = canContinue || isOauthUser;

  return (
    <section className="mx-auto w-full max-w-lg pt-[6svh]">
      <h1 className={styles.title}>
        {isOauthUser
          ? content.greeting(trimmedName || oauthName || "")
          : content.nameLabel}
      </h1>
      <p className={styles.lead}>{isOauthUser ? content.helper : content.intro}</p>

      {!isOauthUser ? (
        <input
          autoFocus
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder={content.namePlaceholder}
          aria-label={content.nameLabel}
          autoComplete="given-name"
          enterKeyHint="done"
          className={`${styles.input} mt-7`}
        />
      ) : null}

      {showContinue ? (
        <button
          type="button"
          disabled={!canContinue}
          onClick={() =>
            advance("interest", {
              language,
              name: trimmedName,
              mode: "wizard",
            })
          }
          className="site-button mt-8 w-full"
        >
          {content.continue}
        </button>
      ) : null}
    </section>
  );
}
